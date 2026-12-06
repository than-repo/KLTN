package com.springservice.learning;

import static com.springservice.learning.LearningModels.*;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class LearningRepository {
    private static final String VISIBLE_COURSE = "c.isActive = TRUE AND c.deletedAt IS NULL AND c.status = 'PUBLISHED'";
    private static final String VISIBLE_SECTION = "s.courseId = :courseId AND s.isActive = TRUE AND s.deletedAt IS NULL";
    private static final String VISIBLE_LESSON = VISIBLE_SECTION + " AND l.isActive = TRUE AND l.deletedAt IS NULL";
    private static final String LESSONS = " FROM lessons l JOIN course_sections s ON s.id = l.sectionId ";
    private static final String WITH_PROGRESS = " LEFT JOIN lesson_progress p ON p.lesson_id = l.id AND p.enrollment_id = :enrollmentId ";
    private static final String PROGRESS_KEY = " WHERE enrollment_id = :enrollmentId AND lesson_id = :lessonId";

    private final JdbcClient jdbc;

    LearningRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    boolean courseExists(String courseId) {
        return jdbc.sql("SELECT c.id FROM courses c WHERE " + VISIBLE_COURSE + " AND c.id = :courseId")
                .param("courseId", courseId).query(String.class).optional().isPresent();
    }

    boolean activeLearner(String userId) {
        return jdbc.sql("SELECT id FROM users WHERE id = :id AND isActive = TRUE AND role = 'LEARNER'")
                .param("id", userId).query(String.class).optional().isPresent();
    }

    Optional<String> enrollment(String userId, String courseId, boolean lock) {
        return jdbc.sql("""
                SELECT id FROM enrollments WHERE userId = :userId AND courseId = :courseId
                  AND isActive = TRUE AND deletedAt IS NULL AND status IN ('ACTIVE', 'COMPLETED')
                """ + (lock ? " FOR UPDATE" : ""))
                .param("userId", userId).param("courseId", courseId).query(String.class).optional();
    }

    boolean lessonExists(String courseId, String lessonId) {
        return jdbc.sql("SELECT l.id" + LESSONS + " WHERE " + VISIBLE_LESSON + " AND l.id = :lessonId")
                .param("courseId", courseId).param("lessonId", lessonId).query(String.class).optional().isPresent();
    }

    Optional<Instant> videoVersion(String lessonId, String mediaId, boolean lock) {
        return jdbc.sql("""
                SELECT updatedAt FROM file_media
                WHERE id = :mediaId AND lessonId = :lessonId AND deletedAt IS NULL AND type = 'VIDEO'
                """ + (lock ? " FOR UPDATE" : ""))
                .param("lessonId", lessonId).param("mediaId", mediaId)
                .query((rs, row) -> instant(rs, "updatedAt")).optional();
    }

    List<String> completedLessonIds(String courseId, String enrollmentId) {
        return jdbc.sql("SELECT l.id" + LESSONS + WITH_PROGRESS + " WHERE " + VISIBLE_LESSON
                        + " AND p.completed_at IS NOT NULL ORDER BY s.sectionIndex, l.lessonIndex, l.id")
                .param("courseId", courseId).param("enrollmentId", enrollmentId).query(String.class).list();
    }

    Counts counts(String courseId, String enrollmentId) {
        return jdbc.sql("SELECT COUNT(p.completed_at) AS completedLessons, COUNT(*) AS totalLessons"
                        + LESSONS + WITH_PROGRESS + " WHERE " + VISIBLE_LESSON)
                .param("courseId", courseId).param("enrollmentId", enrollmentId).query(Counts.class).single();
    }

    String resumeLesson(String courseId, String enrollmentId) {
        return jdbc.sql("SELECT l.id" + LESSONS + WITH_PROGRESS + " WHERE " + VISIBLE_LESSON + """
                 ORDER BY (p.last_opened_at IS NULL), p.last_opened_at DESC,
                   (p.completed_at IS NOT NULL), s.sectionIndex, l.lessonIndex, l.id LIMIT 1
                """).param("courseId", courseId).param("enrollmentId", enrollmentId).query(String.class).optional().orElse(null);
    }

    Optional<Progress> progress(String enrollmentId, String lessonId) {
        return key("""
                SELECT completed_at, playback_media_id, playback_media_version, playback_position_seconds, playback_revision
                FROM lesson_progress
                """ + PROGRESS_KEY, enrollmentId, lessonId).query((rs, row) -> new Progress(instant(rs, "completed_at"),
                rs.getString("playback_media_id"), instant(rs, "playback_media_version"),
                rs.getObject("playback_position_seconds", Integer.class), rs.getLong("playback_revision"))).optional();
    }

    void visit(String enrollmentId, String lessonId) {
        key("""
                INSERT INTO lesson_progress (enrollment_id, lesson_id, last_opened_at)
                VALUES (:enrollmentId, :lessonId, UTC_TIMESTAMP(3))
                ON DUPLICATE KEY UPDATE last_opened_at = UTC_TIMESTAMP(3)
                """, enrollmentId, lessonId).update();
    }

    void complete(String enrollmentId, String lessonId) {
        key("""
                INSERT INTO lesson_progress (enrollment_id, lesson_id, completed_at)
                VALUES (:enrollmentId, :lessonId, UTC_TIMESTAMP(3))
                ON DUPLICATE KEY UPDATE completed_at = COALESCE(completed_at, UTC_TIMESTAMP(3))
                """, enrollmentId, lessonId).update();
    }

    void clearCompletion(String enrollmentId, String lessonId) {
        key("UPDATE lesson_progress SET completed_at = NULL" + PROGRESS_KEY, enrollmentId, lessonId).update();
    }

    void updatePercentage(String enrollmentId, double percentage) {
        jdbc.sql("UPDATE enrollments SET progressPercentage = :percentage WHERE id = :enrollmentId")
                .param("enrollmentId", enrollmentId).param("percentage", percentage).update();
    }

    void savePlayback(String enrollmentId, String lessonId, Playback playback) {
        key("""
                INSERT INTO lesson_progress (enrollment_id, lesson_id, playback_media_id, playback_media_version,
                  playback_position_seconds, playback_revision)
                VALUES (:enrollmentId, :lessonId, :mediaId, :mediaVersion, :position, :revision)
                ON DUPLICATE KEY UPDATE playback_media_id = :mediaId, playback_media_version = :mediaVersion,
                  playback_position_seconds = :position, playback_revision = :revision
                """, enrollmentId, lessonId).param("mediaId", playback.mediaId())
                .param("mediaVersion", LocalDateTime.ofInstant(playback.mediaVersion(), ZoneOffset.UTC))
                .param("position", playback.positionSeconds()).param("revision", playback.revision()).update();
    }

    private JdbcClient.StatementSpec key(String sql, String enrollmentId, String lessonId) {
        return jdbc.sql(sql).param("enrollmentId", enrollmentId).param("lessonId", lessonId);
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        LocalDateTime time = rs.getObject(column, LocalDateTime.class);
        return time == null ? null : time.toInstant(ZoneOffset.UTC);
    }
}
