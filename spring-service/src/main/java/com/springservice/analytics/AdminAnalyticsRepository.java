package com.springservice.analytics;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.springservice.analytics.AdminAnalyticsModels.CourseMetrics;
import com.springservice.analytics.AdminAnalyticsModels.CourseSort;
import com.springservice.analytics.AdminAnalyticsModels.Granularity;
import com.springservice.analytics.AdminAnalyticsModels.Metrics;
import com.springservice.analytics.AdminAnalyticsModels.Period;
import com.springservice.analytics.AdminAnalyticsModels.TrendPoint;

@Repository
class AdminAnalyticsRepository {
    private static final String PAID = """
            FROM payments
            WHERE status = 'PAID' AND paymentMethod <> 'SIMULATION' AND currency = 'VND'
              AND paidAt >= :start AND paidAt < :end
            """;
    private static final String LEARNERS = """
            FROM users
            WHERE role = 'LEARNER' AND createdAt >= :start AND createdAt < :end
            """;
    private static final String ENROLLMENTS = """
            FROM enrollments
            WHERE deletedAt IS NULL AND enrolledAt >= :start AND enrolledAt < :end
            """;

    private final JdbcClient jdbc;

    AdminAnalyticsRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Metrics totals(Period period) {
        String sql = """
                SELECT SUM(revenue) AS revenue, SUM(paid_transactions) AS paid_transactions,
                       SUM(new_learners) AS new_learners, SUM(enrollments) AS enrollments
                FROM (
                    SELECT COALESCE(SUM(amount), 0) revenue, COUNT(*) paid_transactions, 0 new_learners, 0 enrollments
                    %s
                    UNION ALL SELECT 0, 0, COUNT(*), 0 %s
                    UNION ALL SELECT 0, 0, 0, COUNT(*) %s
                ) totals
                """.formatted(PAID, LEARNERS, ENROLLMENTS);
        return query(sql, period).query((rs, row) -> metrics(rs)).single();
    }

    Map<LocalDate, Metrics> trends(Period period, Granularity granularity) {
        String sql = """
                SELECT period_start, SUM(revenue) AS revenue, SUM(paid_transactions) AS paid_transactions,
                       SUM(new_learners) AS new_learners, SUM(enrollments) AS enrollments
                FROM (
                    SELECT %s AS period_start, SUM(amount) revenue, COUNT(*) paid_transactions, 0 new_learners, 0 enrollments
                    %s GROUP BY period_start
                    UNION ALL SELECT %s AS period_start, 0, 0, COUNT(*), 0 %s GROUP BY period_start
                    UNION ALL SELECT %s AS period_start, 0, 0, 0, COUNT(*) %s GROUP BY period_start
                ) daily
                GROUP BY period_start
                """.formatted(bucket("paidAt", granularity), PAID, bucket("createdAt", granularity), LEARNERS,
                bucket("enrolledAt", granularity), ENROLLMENTS);
        return query(sql, period)
                .query((rs, row) -> new TrendPoint(rs.getObject("period_start", LocalDate.class), metrics(rs)))
                .list().stream().collect(Collectors.toMap(TrendPoint::periodStart, TrendPoint::metrics));
    }

    List<CourseMetrics> courses(Period period, CourseSort sort, int limit, long offset) {
        String ordering = sort == CourseSort.REVENUE ? "revenue DESC, enrollments DESC" : "enrollments DESC, revenue DESC";
        String sql = """
                WITH course_totals AS (
                    SELECT courseId, SUM(revenue) AS revenue, SUM(enrollments) AS enrollments,
                           SUM(full_progress) AS full_progress
                    FROM (
                        SELECT courseId, SUM(amount) AS revenue, 0 AS enrollments, 0 AS full_progress
                        %s GROUP BY courseId
                        UNION ALL
                        SELECT courseId, 0, COUNT(*), SUM(CASE WHEN progressPercentage >= 100 THEN 1 ELSE 0 END)
                        %s GROUP BY courseId
                    ) activity
                    GROUP BY courseId
                )
                SELECT c.id, c.title, totals.revenue, totals.enrollments, totals.full_progress
                FROM course_totals totals JOIN courses c ON c.id = totals.courseId
                ORDER BY %s, c.id
                LIMIT :limit OFFSET :offset
                """.formatted(PAID, ENROLLMENTS, ordering);
        return query(sql, period).param("limit", limit).param("offset", offset)
                .query((rs, row) -> new CourseMetrics(rs.getString("id"), rs.getString("title"),
                        rs.getLong("revenue"), rs.getLong("enrollments"), rs.getLong("full_progress"))).list();
    }

    private JdbcClient.StatementSpec query(String sql, Period period) {
        return jdbc.sql(sql).param("start", utcStart(period.from())).param("end", utcStart(period.to().plusDays(1)));
    }

    private static LocalDateTime utcStart(LocalDate date) {
        return date.atStartOfDay(AdminAnalyticsService.REPORT_ZONE)
                .withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
    }

    private static String bucket(String column, Granularity granularity) {
        // Bangkok is UTC+07:00 over the supported reporting range.
        String day = "DATE(" + column + " + INTERVAL 7 HOUR)";
        return granularity == Granularity.MONTH
                ? "(" + day + " - INTERVAL (DAYOFMONTH(" + day + ") - 1) DAY)"
                : day;
    }

    private static Metrics metrics(ResultSet rs) throws SQLException {
        return new Metrics(rs.getLong("revenue"), rs.getLong("paid_transactions"), rs.getLong("new_learners"),
                rs.getLong("enrollments"));
    }
}
