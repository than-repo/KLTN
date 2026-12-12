package com.springservice.payment.repository;

import java.math.BigDecimal;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class CheckoutCourseRepository {

    private final JdbcClient jdbc;

    public CheckoutCourseRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<CoursePriceRow> findPublishedPrice(String courseId) {
        return jdbc.sql("""
                SELECT c.id, c.price, (
                    SELECT p.discount_percent
                    FROM promotion_campaign_courses pc
                    JOIN promotion_campaigns p ON p.id = pc.campaign_id
                    WHERE pc.course_id = c.id AND p.cancelled_at IS NULL
                      AND p.starts_at <= UTC_TIMESTAMP(3) AND p.ends_at > UTC_TIMESTAMP(3)
                    ORDER BY p.starts_at DESC, p.id DESC
                    LIMIT 1
                ) AS discount_percent
                FROM courses c
                WHERE c.id = :courseId AND c.status = 'PUBLISHED' AND c.isActive = TRUE AND c.deletedAt IS NULL
                """)
                .param("courseId", courseId)
                .query((rs, row) -> new CoursePriceRow(rs.getString("id"), rs.getBigDecimal("price"),
                        rs.getObject("discount_percent", Integer.class)))
                .optional();
    }

    public record CoursePriceRow(String id, BigDecimal price, Integer discountPercent) {}
}
