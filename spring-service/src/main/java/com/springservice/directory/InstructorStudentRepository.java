package com.springservice.directory;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.springservice.directory.DirectoryQuery.*;

@Repository
class InstructorStudentRepository {
    enum Status { ACTIVE, COMPLETED }
    record Student(String id, String userId, boolean profileAvailable, String fullName,
            String avatarUrl, Instant enrolledAt, String status) {}
    record Summary(long total, long active, long completed) {}

    private static final String OWNED = """
            FROM course_instructors ci
            JOIN users i ON i.id = ci.instructorId
            JOIN courses c ON c.id = ci.courseId
            WHERE ci.instructorId = :instructor AND ci.isActive AND ci.deletedAt IS NULL
              AND i.isActive AND i.role = 'INSTRUCTOR'
              AND c.status = 'PUBLISHED' AND c.isActive AND c.deletedAt IS NULL
            """;
    private static final String ENROLLMENTS = """
            FROM enrollments e JOIN users u ON u.id = e.userId
            WHERE e.courseId = :course AND e.isActive AND e.deletedAt IS NULL
              AND e.status IN ('ACTIVE', 'COMPLETED')
            """;
    private static final String FILTER = ENROLLMENTS + """
              AND (:status = '' OR e.status = :status)
              AND (:search = '' OR LOCATE(:search, u.fullName) > 0)
            """;

    private final JdbcClient jdbc;

    InstructorStudentRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<Option> published(String instructorId) {
        return jdbc.sql("SELECT c.id, c.title AS name " + OWNED + " ORDER BY c.title, c.id")
                .param("instructor", instructorId).query(Option.class).list();
    }

    boolean canAccess(String instructorId, String courseId) {
        return jdbc.sql("SELECT 1 " + OWNED + " AND c.id = :course")
                .param("instructor", instructorId).param("course", courseId).query(Integer.class).optional().isPresent();
    }

    Summary summary(String courseId) {
        return jdbc.sql("""
                SELECT COUNT(*) AS total, COUNT(IF(e.status = 'ACTIVE', 1, NULL)) AS active,
                       COUNT(IF(e.status = 'COMPLETED', 1, NULL)) AS completed
                """ + ENROLLMENTS).param("course", courseId).query(Summary.class).single();
    }

    Page<Student> students(String courseId, DirectoryQuery query, Status status) {
        var filters = Map.of("course", courseId, "search", query.search(), "status", status == null ? "" : status.name());
        long total = jdbc.sql("SELECT COUNT(*) " + FILTER).params(filters).query(Long.class).single();
        var items = jdbc.sql("""
                SELECT e.id, e.userId, u.isActive AS profileAvailable, u.fullName, u.avatarUrl, e.enrolledAt, e.status
                """ + FILTER + " ORDER BY e.enrolledAt DESC, e.id LIMIT :size OFFSET :offset")
                .params(filters).param("size", query.size()).param("offset", query.offset()).query((rs, row) ->
                        new Student(rs.getString("id"), rs.getString("userId"), rs.getBoolean("profileAvailable"),
                                rs.getString("fullName"), rs.getString("avatarUrl"),
                                DirectoryQuery.utc(rs, "enrolledAt"), rs.getString("status"))).list();
        return new Page<>(items, total, query.page(), query.size());
    }
}
