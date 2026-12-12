package com.springservice.promotion;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.springservice.promotion.CoursePromotionDtos.CourseOption;
import com.springservice.promotion.CoursePromotionDtos.PromotionPage;
import com.springservice.promotion.CoursePromotionDtos.PromotionResponse;
import com.springservice.promotion.CoursePromotionDtos.SaveRequest;
import com.springservice.promotion.CoursePromotionDtos.Status;
import com.springservice.promotion.CoursePromotionRepository.Campaign;

@Service
@Transactional(readOnly = true)
class CoursePromotionService {
    private static final int MAX_PAGE_SIZE = 100;
    private static final int MAX_COURSES = 100;
    private static final Instant MAX_DATABASE_TIME = Instant.parse("9999-12-31T23:59:59.999Z");

    private final CoursePromotionRepository repository;

    CoursePromotionService(CoursePromotionRepository repository) {
        this.repository = repository;
    }

    public PromotionPage list(String instructorId, int page, int size) {
        if (page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
            throw badRequest("Page must be non-negative. Size must be between 1 and 100.");
        }
        var now = repository.currentUtcTime();
        var campaigns = repository.list(instructorId, size + 1, (long) page * size);
        var visible = campaigns.stream().limit(size).toList();
        var courses = repository.coursesByCampaign(visible.stream().map(Campaign::id).toList());
        var items = visible.stream().map(campaign ->
                response(campaign, courses.getOrDefault(campaign.id(), List.of()), now)).toList();
        return new PromotionPage(items, page, size, campaigns.size() > size);
    }

    public List<CourseOption> eligibleCourses(String instructorId) {
        return repository.eligibleCourses(instructorId);
    }

    public PromotionResponse get(String instructorId, String campaignId) {
        return readResponse(instructorId, campaignId, repository.currentUtcTime());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PromotionResponse create(String instructorId, SaveRequest request) {
        String name = name(request);
        var courses = lockCourses(instructorId, request.courseIds());
        var now = repository.currentUtcTime();
        var schedule = schedule(request, now, now);
        String campaignId = UUID.randomUUID().toString();
        requireNoOverlap(courses, campaignId, schedule);
        repository.insert(campaignId, instructorId, name, schedule.discountPercent(), schedule.startsAt(),
                schedule.endsAt(), now);
        repository.replaceCourses(campaignId, courses);
        return readResponse(instructorId, campaignId, now);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PromotionResponse update(String instructorId, String campaignId, SaveRequest request) {
        var campaign = requireCampaign(instructorId, campaignId, true);
        String name = name(request);
        var courses = lockCourses(instructorId, request.courseIds());
        var now = repository.currentUtcTime();
        if (status(campaign, now) != Status.SCHEDULED) {
            throw conflict("Only scheduled promotions can be edited.");
        }
        var schedule = schedule(request, now, campaign.startsAt());
        requireNoOverlap(courses, campaign.id(), schedule);
        repository.update(campaign.id(), name, schedule.discountPercent(), schedule.startsAt(), schedule.endsAt(), now);
        repository.replaceCourses(campaign.id(), courses);
        return readResponse(instructorId, campaign.id(), now);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void cancel(String instructorId, String campaignId) {
        var campaign = requireCampaign(instructorId, campaignId, true);
        var now = repository.currentUtcTime();
        var status = status(campaign, now);
        if (status == Status.ENDED) {
            throw conflict("An ended promotion cannot be cancelled.");
        }
        if (status != Status.CANCELLED) {
            repository.cancel(campaign.id(), now);
        }
    }

    private static String name(SaveRequest request) {
        String name = request.name() == null ? "" : request.name().strip();
        if (name.isEmpty() || name.length() > 120 || name.chars().anyMatch(Character::isISOControl)) {
            throw badRequest("Enter a promotion name from 1 to 120 characters.");
        }
        return name;
    }

    private List<CourseOption> lockCourses(String instructorId, List<String> courseIds) {
        if (courseIds == null || courseIds.isEmpty() || courseIds.size() > MAX_COURSES
                || courseIds.stream().anyMatch(id -> id == null || id.isBlank() || id.length() > 191)
                || new HashSet<>(courseIds).size() != courseIds.size()) {
            throw badRequest("Select between 1 and 100 distinct courses.");
        }
        // Use the same course order for all requests sharing any selected course.
        return courseIds.stream().sorted().map(courseId -> repository.lockEligibleCourse(instructorId, courseId)
                .filter(course -> course.id().equals(courseId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Select only active, published paid courses you manage."))).toList();
    }

    private Campaign requireCampaign(String instructorId, String campaignId, boolean lock) {
        return repository.find(instructorId, campaignId, lock).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Promotion not found."));
    }

    private PromotionResponse readResponse(String instructorId, String campaignId, LocalDateTime now) {
        var campaign = requireCampaign(instructorId, campaignId, false);
        var courses = repository.coursesByCampaign(List.of(campaign.id()));
        return response(campaign, courses.getOrDefault(campaign.id(), List.of()), now);
    }

    private void requireNoOverlap(List<CourseOption> courses, String campaignId, Schedule schedule) {
        var overlapping = new HashSet<>(repository.overlappingCourseIds(courses.stream().map(CourseOption::id).toList(),
                campaignId, schedule.startsAt(), schedule.endsAt()));
        if (!overlapping.isEmpty()) {
            String names = courses.stream().filter(course -> overlapping.contains(course.id())).map(CourseOption::title)
                    .sorted().collect(Collectors.joining(", "));
            throw conflict("The schedule overlaps an existing promotion for: " + names + ".");
        }
    }

    private static Schedule schedule(SaveRequest request, LocalDateTime now, LocalDateTime defaultStart) {
        BigDecimal percent = request.discountPercent();
        if (percent == null || percent.stripTrailingZeros().scale() > 0
                || percent.compareTo(BigDecimal.ONE) < 0 || percent.compareTo(BigDecimal.valueOf(99)) > 0) {
            throw badRequest("Discount percent must be a whole number from 1 to 99.");
        }
        LocalDateTime startsAt = request.startsAt() == null ? defaultStart : futureTime(request.startsAt(), now);
        if (request.endsAt() == null) {
            throw badRequest("An end time is required.");
        }
        LocalDateTime endsAt = futureTime(request.endsAt(), now);
        if (!endsAt.isAfter(startsAt)) {
            throw badRequest("The end time must be after the start time.");
        }
        return new Schedule(percent.intValueExact(), startsAt, endsAt);
    }

    private static LocalDateTime futureTime(Instant time, LocalDateTime now) {
        Instant rounded = time.truncatedTo(ChronoUnit.MILLIS);
        if (rounded.isBefore(now.toInstant(ZoneOffset.UTC)) || rounded.isAfter(MAX_DATABASE_TIME)) {
            throw badRequest("Promotion times must be current or future UTC timestamps within the supported range.");
        }
        return LocalDateTime.ofInstant(rounded, ZoneOffset.UTC);
    }

    private static PromotionResponse response(Campaign campaign, List<CourseOption> courses, LocalDateTime now) {
        return new PromotionResponse(campaign.id(), campaign.name(), courses, campaign.discountPercent(),
                instant(campaign.startsAt()), instant(campaign.endsAt()), instant(campaign.cancelledAt()),
                instant(campaign.createdAt()), instant(campaign.updatedAt()), status(campaign, now));
    }

    private static Instant instant(LocalDateTime time) {
        return time == null ? null : time.toInstant(ZoneOffset.UTC);
    }

    private static Status status(Campaign campaign, LocalDateTime now) {
        if (campaign.cancelledAt() != null) return Status.CANCELLED;
        if (now.isBefore(campaign.startsAt())) return Status.SCHEDULED;
        return now.isBefore(campaign.endsAt()) ? Status.ACTIVE : Status.ENDED;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private record Schedule(int discountPercent, LocalDateTime startsAt, LocalDateTime endsAt) {}
}
