package com.springservice.promotion;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.springservice.promotion.CoursePromotionDtos.CourseOption;

@Repository
class CoursePromotionRepository {
    private static final String CAMPAIGNS = """
            SELECT id, name, discount_percent, starts_at, ends_at, cancelled_at, created_at, updated_at
            FROM promotion_campaigns WHERE created_by_id = :instructorId
            """;

    private static final String MANAGED_COURSES = """
            SELECT c.id, c.title, c.price
            FROM courses c
            WHERE c.status = 'PUBLISHED' AND c.isActive = TRUE AND c.deletedAt IS NULL
              AND c.price >= 2 AND c.price = FLOOR(c.price)
              AND EXISTS (
                  SELECT 1 FROM course_instructors ci JOIN users u ON u.id = ci.instructorId
                  WHERE ci.courseId = c.id AND ci.instructorId = :instructorId
                    AND ci.isActive = TRUE AND ci.deletedAt IS NULL
                    AND u.isActive = TRUE AND u.role = 'INSTRUCTOR'
              )
            """;

    private final JdbcClient jdbc;

    CoursePromotionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<CourseOption> eligibleCourses(String instructorId) {
        return jdbc.sql(MANAGED_COURSES + " ORDER BY c.title, c.id").param("instructorId", instructorId)
                .query(CourseOption.class).list();
    }

    Optional<CourseOption> lockEligibleCourse(String instructorId, String courseId) {
        return jdbc.sql(MANAGED_COURSES + " AND c.id = :courseId FOR UPDATE")
                .param("instructorId", instructorId).param("courseId", courseId).query(CourseOption.class).optional();
    }

    LocalDateTime currentUtcTime() {
        return jdbc.sql("SELECT UTC_TIMESTAMP(3)").query((rs, row) -> rs.getObject(1, LocalDateTime.class)).single();
    }

    Optional<Campaign> find(String instructorId, String campaignId, boolean lock) {
        return jdbc.sql(CAMPAIGNS + " AND id = :campaignId" + (lock ? " FOR UPDATE" : ""))
                .param("instructorId", instructorId).param("campaignId", campaignId).query(Campaign.class).optional();
    }

    List<Campaign> list(String instructorId, int limit, long offset) {
        return jdbc.sql(CAMPAIGNS + " ORDER BY created_at DESC, id DESC LIMIT :limit OFFSET :offset")
                .param("instructorId", instructorId).param("limit", limit).param("offset", offset)
                .query(Campaign.class).list();
    }

    Map<String, List<CourseOption>> coursesByCampaign(List<String> campaignIds) {
        if (campaignIds.isEmpty()) return Map.of();
        return jdbc.sql("""
                SELECT pc.campaign_id, c.id, c.title, c.price
                FROM promotion_campaign_courses pc JOIN courses c ON c.id = pc.course_id
                WHERE pc.campaign_id IN (:campaignIds)
                ORDER BY c.title, c.id
                """).param("campaignIds", campaignIds)
                .query((rs, row) -> new CampaignCourse(rs.getString("campaign_id"),
                        new CourseOption(rs.getString("id"), rs.getString("title"), rs.getBigDecimal("price"))))
                .list().stream().collect(Collectors.groupingBy(CampaignCourse::campaignId,
                        Collectors.mapping(CampaignCourse::course, Collectors.toList())));
    }

    List<String> overlappingCourseIds(List<String> courseIds, String campaignId, LocalDateTime startsAt,
            LocalDateTime endsAt) {
        return jdbc.sql("""
                SELECT DISTINCT pc.course_id
                FROM promotion_campaign_courses pc JOIN promotion_campaigns p ON p.id = pc.campaign_id
                WHERE pc.course_id IN (:courseIds) AND p.id <> :campaignId AND p.cancelled_at IS NULL
                  AND p.starts_at < :endsAt AND p.ends_at > :startsAt
                """).param("courseIds", courseIds).param("campaignId", campaignId)
                .param("startsAt", startsAt).param("endsAt", endsAt).query(String.class).list();
    }

    void insert(String campaignId, String instructorId, String name, int discountPercent, LocalDateTime startsAt,
            LocalDateTime endsAt, LocalDateTime now) {
        jdbc.sql("""
                INSERT INTO promotion_campaigns
                    (id, created_by_id, name, discount_percent, starts_at, ends_at, created_at, updated_at)
                VALUES (:campaignId, :instructorId, :name, :discountPercent, :startsAt, :endsAt, :now, :now)
                """).param("campaignId", campaignId).param("instructorId", instructorId).param("name", name)
                .param("discountPercent", discountPercent).param("startsAt", startsAt).param("endsAt", endsAt)
                .param("now", now).update();
    }

    void update(String campaignId, String name, int discountPercent, LocalDateTime startsAt,
            LocalDateTime endsAt, LocalDateTime now) {
        jdbc.sql("""
                UPDATE promotion_campaigns
                SET name = :name, discount_percent = :discountPercent, starts_at = :startsAt,
                    ends_at = :endsAt, updated_at = :now
                WHERE id = :campaignId
                """).param("campaignId", campaignId).param("name", name).param("discountPercent", discountPercent)
                .param("startsAt", startsAt).param("endsAt", endsAt).param("now", now).update();
    }

    void replaceCourses(String campaignId, List<CourseOption> courses) {
        jdbc.sql("DELETE FROM promotion_campaign_courses WHERE campaign_id = :campaignId")
                .param("campaignId", campaignId).update();
        for (CourseOption course : courses) {
            jdbc.sql("INSERT INTO promotion_campaign_courses (campaign_id, course_id) VALUES (:campaignId, :courseId)")
                    .param("campaignId", campaignId).param("courseId", course.id()).update();
        }
    }

    void cancel(String campaignId, LocalDateTime now) {
        jdbc.sql("UPDATE promotion_campaigns SET cancelled_at = :now, updated_at = :now WHERE id = :campaignId")
                .param("campaignId", campaignId).param("now", now).update();
    }

    private record CampaignCourse(String campaignId, CourseOption course) {}
    record Campaign(String id, String name, int discountPercent, LocalDateTime startsAt, LocalDateTime endsAt,
                    LocalDateTime cancelledAt, LocalDateTime createdAt, LocalDateTime updatedAt) {}
}
