package com.springservice.payment.repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class CheckoutCourseRepository {

    private static final String PUBLISHED_PRICES = """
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
            WHERE c.status = 'PUBLISHED' AND c.isActive = TRUE AND c.deletedAt IS NULL
            """;

    private final JdbcClient jdbc;

    public CheckoutCourseRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<CoursePriceRow> findPublishedPrice(String courseId) {
        return jdbc.sql(PUBLISHED_PRICES + " AND c.id = :courseId")
                .param("courseId", courseId)
                .query((rs, row) -> mapPrice(rs))
                .optional();
    }

    public List<CoursePriceRow> findPublishedPrices(List<String> courseIds) {
        return jdbc.sql(PUBLISHED_PRICES + " AND c.id IN (:courseIds)")
                .param("courseIds", courseIds).query((rs, row) -> mapPrice(rs)).list();
    }

    public List<CoursePriceRow> findActiveOffers(int limit, int offset) {
        return jdbc.sql(PUBLISHED_PRICES + """
                 AND c.price >= 2 AND c.price = FLOOR(c.price)
                HAVING discount_percent IS NOT NULL
                ORDER BY discount_percent DESC, c.publishedAt DESC, c.id
                LIMIT :limit OFFSET :offset
                """).param("limit", limit).param("offset", offset)
                .query((rs, row) -> mapPrice(rs)).list();
    }

    private static CoursePriceRow mapPrice(ResultSet rs) throws SQLException {
        return new CoursePriceRow(rs.getString("id"), rs.getBigDecimal("price"),
                rs.getObject("discount_percent", Integer.class));
    }

    public record CoursePriceRow(String id, BigDecimal price, Integer discountPercent) {}
}
