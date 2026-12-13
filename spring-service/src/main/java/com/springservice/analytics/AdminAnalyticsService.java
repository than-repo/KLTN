package com.springservice.analytics;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.springservice.analytics.AdminAnalyticsModels.CourseSort;
import com.springservice.analytics.AdminAnalyticsModels.Granularity;
import com.springservice.analytics.AdminAnalyticsModels.Metrics;
import com.springservice.analytics.AdminAnalyticsModels.Overview;
import com.springservice.analytics.AdminAnalyticsModels.Period;
import com.springservice.analytics.AdminAnalyticsModels.TopCourses;
import com.springservice.analytics.AdminAnalyticsModels.TrendPoint;
import com.springservice.analytics.AdminAnalyticsModels.Trends;

@Service
@Transactional(readOnly = true)
class AdminAnalyticsService {
    static final ZoneId REPORT_ZONE = ZoneId.of("Asia/Bangkok");
    private static final int MAX_RANGE_DAYS = 366;
    private static final LocalDate EARLIEST_DATE = LocalDate.of(2000, 1, 1);
    private static final LocalDate LATEST_DATE = LocalDate.of(2099, 12, 31);

    private final AdminAnalyticsRepository repository;

    AdminAnalyticsService(AdminAnalyticsRepository repository) {
        this.repository = repository;
    }

    Overview overview(LocalDate from, LocalDate to) {
        long days = validatePeriod(from, to);
        Period current = new Period(from, to);
        Period previous = new Period(from.minusDays(days), from.minusDays(1));
        return new Overview(current, previous, REPORT_ZONE.getId(), "VND",
                repository.totals(current), repository.totals(previous));
    }

    Trends trends(LocalDate from, LocalDate to, Granularity granularity) {
        validatePeriod(from, to);
        var totals = repository.trends(new Period(from, to), granularity);
        boolean monthly = granularity == Granularity.MONTH;
        var points = new ArrayList<TrendPoint>();
        for (LocalDate start = monthly ? from.withDayOfMonth(1) : from;
                !start.isAfter(to); start = monthly ? start.plusMonths(1) : start.plusDays(1)) {
            points.add(new TrendPoint(start, totals.getOrDefault(start, Metrics.ZERO)));
        }
        return new Trends(granularity, points);
    }

    TopCourses courses(LocalDate from, LocalDate to, CourseSort sort, int page, int size) {
        validatePeriod(from, to);
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Page must be non-negative and size must be 1 to 100.");
        }
        var rows = repository.courses(new Period(from, to), sort, size + 1, (long) page * size);
        return new TopCourses(rows.stream().limit(size).toList(), page, size, rows.size() > size);
    }

    private static long validatePeriod(LocalDate from, LocalDate to) {
        long days = ChronoUnit.DAYS.between(from, to) + 1;
        if (from.isBefore(EARLIEST_DATE) || to.isAfter(LATEST_DATE) || days < 1 || days > MAX_RANGE_DAYS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Choose a date range of 1 to 366 days between 2000 and 2099.");
        }
        return days;
    }
}
