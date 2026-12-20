package com.springservice.directory;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.springservice.directory.DirectoryQuery.*;
import tools.jackson.databind.json.JsonMapper;

@Repository
class AdminCourseRepository {
    enum Status { DRAFT, IN_REVIEW, CHANGES_REQUESTED, PUBLISHED, ARCHIVED }
    enum Direction { ASC, DESC }
    enum Sort {
        CREATED("c.createdAt"), PRICE("c.price"), STUDENTS("students");
        final String column;
        Sort(String column) {
            this.column = column;
        }
    }

    record Course(String id, String title, String thumbnailUrl, String status, boolean active,
            BigDecimal price, Instant createdAt, String instructors, String categories,
            List<String> categoryNames, long students) {}
    record Details(Course course, String slug, String shortDescription, String description, String level,
            String language, Integer durationInMinutes, Instant publishedAt, String lastDecision, Instant reviewedAt) {}

    private static final String COLUMNS = """
            SELECT c.id, c.title, c.thumbnailUrl, c.status, c.isActive AS active, c.price, c.createdAt,
                (SELECT GROUP_CONCAT(u.fullName ORDER BY ci.isPrimary DESC, ci.`order`, u.id SEPARATOR ', ')
                 FROM course_instructors ci JOIN users u ON u.id = ci.instructorId
                 WHERE ci.courseId = c.id AND ci.isActive AND ci.deletedAt IS NULL) AS instructors,
                (SELECT JSON_ARRAYAGG(cat.name)
                 FROM course_categories cc JOIN categories cat ON cat.id = cc.categoryId
                 WHERE cc.courseId = c.id AND cat.deletedAt IS NULL) AS categories,
                (SELECT COUNT(*) FROM enrollments e
                 WHERE e.courseId = c.id AND e.isActive AND e.deletedAt IS NULL
                   AND e.status IN ('ACTIVE', 'COMPLETED')) AS students
            """;
    private static final String FILTER = """
            FROM courses c WHERE c.deletedAt IS NULL
              AND (:status = '' OR c.status = :status)
              AND (:category = '' OR EXISTS (SELECT 1 FROM course_categories cc
                  WHERE cc.courseId = c.id AND cc.categoryId = :category))
              AND (:search = '' OR LOCATE(:search, c.title) > 0 OR EXISTS (
                  SELECT 1 FROM course_instructors ci JOIN users u ON u.id = ci.instructorId
                  WHERE ci.courseId = c.id AND ci.isActive AND ci.deletedAt IS NULL
                    AND LOCATE(:search, u.fullName) > 0))
            """;

    private final JdbcClient jdbc;

    private final JsonMapper json;

    AdminCourseRepository(JdbcClient jdbc, JsonMapper json) {
        this.json = json;
        this.jdbc = jdbc;
    }

    Page<Course> list(DirectoryQuery query, Status status, String categoryId, Sort sort, Direction direction) {
        var filters = Map.of("search", query.search(), "status", status == null ? "" : status.name(),
                "category", categoryId == null ? "" : categoryId);
        long total = jdbc.sql("SELECT COUNT(*) " + FILTER).params(filters).query(Long.class).single();
        String order = " ORDER BY " + sort.column + " " + direction.name() + ", c.id LIMIT :size OFFSET :offset";
        var items = jdbc.sql(COLUMNS + FILTER + order).params(filters)
                .param("size", query.size()).param("offset", query.offset()).query(this::course).list();
        return new Page<>(items, total, query.page(), query.size());
    }

    List<Option> categories() {
        return jdbc.sql("SELECT id, name FROM categories WHERE deletedAt IS NULL ORDER BY name, id")
                .query(Option.class).list();
    }

    Optional<Details> details(String id) {
        return jdbc.sql(COLUMNS + """
                , c.slug, c.shortDescription, c.description, c.level, c.language, c.durationInMinutes,
                  c.publishedAt, r.status AS lastDecision, r.reviewedAt
                FROM courses c LEFT JOIN course_reviews r ON r.id = (
                    SELECT cr.id FROM course_reviews cr WHERE cr.courseId = c.id AND cr.reviewedAt IS NOT NULL
                    ORDER BY cr.reviewedAt DESC, cr.id DESC LIMIT 1)
                WHERE c.id = ? AND c.deletedAt IS NULL
                """).param(id).query((rs, row) -> new Details(
                        course(rs, row),
                        rs.getString("slug"), rs.getString("shortDescription"), rs.getString("description"),
                        rs.getString("level"), rs.getString("language"), rs.getObject("durationInMinutes", Integer.class),
                        DirectoryQuery.utc(rs, "publishedAt"), rs.getString("lastDecision"),
                        DirectoryQuery.utc(rs, "reviewedAt"))).optional();
    }

    private Course course(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        String categories = rs.getString("categories");
        List<String> names = categories == null ? List.of()
                : Arrays.stream(json.readValue(categories, String[].class)).sorted(String.CASE_INSENSITIVE_ORDER).toList();
        return new Course(rs.getString("id"), rs.getString("title"), rs.getString("thumbnailUrl"),
                rs.getString("status"), rs.getBoolean("active"), rs.getBigDecimal("price"),
                DirectoryQuery.utc(rs, "createdAt"), rs.getString("instructors"),
                names.isEmpty() ? null : String.join(", ", names), names, rs.getLong("students"));
    }
}
