package com.springservice.learning;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.springservice.SpringServiceApplication;

@EnabledIfEnvironmentVariable(named = "LEARNING_TEST_JDBC_URL", matches = "jdbc:mysql:.+")
@SpringBootTest(classes = SpringServiceApplication.class, properties = {
        "app.learning.legacy-enabled=true",
        "spring.datasource.url=${LEARNING_TEST_JDBC_URL}",
        "spring.datasource.username=${LEARNING_TEST_DB_USER}",
        "spring.datasource.password=${LEARNING_TEST_DB_PASSWORD}",
        "spring.jpa.hibernate.ddl-auto=none",
        "spring.flyway.enabled=false",
        "JWT_SECRET=learning-mysql-integration-test-secret",
        "jwt.issuer=learning-test",
        "jwt.audience=learning-test",
        "sepay.merchant-id=test",
        "sepay.merchant-secret-key=test",
        "sepay.ipn-secret-key=test",
        "sepay.success-url=http://localhost",
        "sepay.error-url=http://localhost",
        "sepay.cancel-url=http://localhost",
        "sepay.ipn-url=http://localhost"
})
@AutoConfigureMockMvc
class LearningMySqlTest {
    private static final String API = "/api/learning/courses";
    private static final String VIDEO_VERSION = "2026-12-01T00:00:00Z";

    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;

    private final String course = UUID.randomUUID().toString();
    private final String learner = UUID.randomUUID().toString();
    private final String otherLearner = UUID.randomUUID().toString();
    private final String enrollment = UUID.randomUUID().toString();
    private final String section = UUID.randomUUID().toString();
    private final String video = UUID.randomUUID().toString();

    @BeforeEach
    void seed() {
        for (String user : new String[] {learner, otherLearner}) {
            jdbc.sql("INSERT INTO users (id, fullName, email, updatedAt) VALUES (?, 'Test learner', ?, UTC_TIMESTAMP(3))")
                    .params(user, user + "@example.test").update();
        }
        jdbc.sql("""
                INSERT INTO courses (id, slug, title, shortDescription, level, status, updatedAt)
                VALUES (?, ?, 'Learning test', 'Test course', 'BEGINNER', 'PUBLISHED', UTC_TIMESTAMP(3))
                """).params(course, course).update();
        jdbc.sql("INSERT INTO enrollments (id, userId, courseId, updatedAt) VALUES (?, ?, ?, UTC_TIMESTAMP(3))")
                .params(enrollment, learner, course).update();
        jdbc.sql("INSERT INTO course_sections (id, courseId, title, sectionIndex, updatedAt) VALUES (?, ?, 'Section', 1, UTC_TIMESTAMP(3))")
                .params(section, course).update();
        for (int n = 1; n <= 4; n++) {
            jdbc.sql("INSERT INTO lessons (id, sectionId, title, lessonIndex, updatedAt) VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3))")
                    .params(lessonId(n), section, "Lesson " + n, n).update();
        }
        jdbc.sql("""
                INSERT INTO file_media (id, lessonId, url, type, updatedAt)
                VALUES (?, ?, 'https://media.example.test/lesson.mp4', 'VIDEO', '2026-12-01 00:00:00')
                """).params(video, lessonId(2)).update();
    }

    @AfterEach
    void cleanUp() {
        jdbc.sql("DELETE FROM enrollments WHERE id = ?").param(enrollment).update();
        jdbc.sql("DELETE FROM courses WHERE id = ?").param(course).update();
        jdbc.sql("DELETE FROM users WHERE id IN (?, ?)").params(learner, otherLearner).update();
    }

    @Test
    void completionIsIdempotentAndUpdatesTheSharedPercentage() throws Exception {
        overview().andExpect(jsonPath("$.progressPercentage").value(0))
                .andExpect(jsonPath("$.resumeLessonId").value(lessonId(1)));
        complete(1);
        Instant completedAt = timestamp(1);
        complete(1);
        assertEquals(completedAt, timestamp(1));
        overview().andExpect(jsonPath("$.completedLessons").value(1))
                .andExpect(jsonPath("$.progressPercentage").value(25))
                .andExpect(jsonPath("$.resumeLessonId").value(lessonId(2)));
        assertEquals(25.0, jdbc.sql("SELECT progressPercentage FROM enrollments WHERE id = ?")
                .param(enrollment).query(Double.class).single());
        overview().andExpect(jsonPath("$.completedLessonIds[0]").value(lessonId(1)));
        mvc.perform(get(lessonUrl(1) + "/progress").with(learner(learner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.completedAt").isNotEmpty())
                .andExpect(jsonPath("$.files").doesNotExist()).andExpect(jsonPath("$.title").doesNotExist());
        mvc.perform(get(API + "/" + course + "/sections").with(learner(learner))).andExpect(status().isNotFound());
    }

    @Test
    void canUndoAndCompleteAgainWithoutLosingTheResumePosition() throws Exception {
        mvc.perform(post(lessonUrl(2) + "/visits").with(learner(learner))).andExpect(status().isNoContent());
        mvc.perform(playback(90, 0)).andExpect(status().isOk());
        complete(2);
        overview().andExpect(jsonPath("$.progressPercentage").value(25));

        mvc.perform(delete(lessonUrl(2) + "/completion").with(learner(otherLearner)))
                .andExpect(status().isForbidden());
        for (int attempt = 0; attempt < 2; attempt++) {
            mvc.perform(delete(lessonUrl(2) + "/completion").with(learner(learner)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.completedAt").isEmpty())
                    .andExpect(jsonPath("$.progressPercentage").value(0));
        }
        assertEquals(0.0, jdbc.sql("SELECT progressPercentage FROM enrollments WHERE id = ?")
                .param(enrollment).query(Double.class).single());
        overview().andExpect(jsonPath("$.completedLessonIds").isEmpty())
                .andExpect(jsonPath("$.resumeLessonId").value(lessonId(2)));
        mvc.perform(get(lessonUrl(2) + "/progress").param("mediaId", video).with(learner(learner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedAt").isEmpty())
                .andExpect(jsonPath("$.playback.positionSeconds").value(90))
                .andExpect(jsonPath("$.playbackRevision").value(1));

        complete(2);
        overview().andExpect(jsonPath("$.completedLessonIds[0]").value(lessonId(2)))
                .andExpect(jsonPath("$.progressPercentage").value(25));
    }

    @Test
    void concurrentCompletionsKeepTheProjectionConsistent() throws Exception {
        var start = new CountDownLatch(1);
        try (var workers = Executors.newFixedThreadPool(2)) {
            var first = workers.submit(() -> { start.await(); complete(1); return null; });
            var second = workers.submit(() -> { start.await(); complete(2); return null; });
            start.countDown();
            first.get(10, TimeUnit.SECONDS);
            second.get(10, TimeUnit.SECONDS);
        }
        overview().andExpect(jsonPath("$.progressPercentage").value(50));
        assertEquals(50.0, jdbc.sql("SELECT progressPercentage FROM enrollments WHERE id = ?")
                .param(enrollment).query(Double.class).single());
    }

    @Test
    void resumesTheLastOpenedLessonAndRejectsStaleVideoWrites() throws Exception {
        mvc.perform(post(lessonUrl(2) + "/visits").with(learner(learner))).andExpect(status().isNoContent());
        mvc.perform(playback(90, 0)).andExpect(status().isOk()).andExpect(jsonPath("$.revision").value(1));
        overview().andExpect(jsonPath("$.resumeLessonId").value(lessonId(2)));
        mvc.perform(get(lessonUrl(2) + "/progress").param("mediaId", video).with(learner(learner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.playback.positionSeconds").value(90));
        mvc.perform(playback(20, 0)).andExpect(status().isConflict());
        mvc.perform(playback(40, 1)).andExpect(status().isOk()).andExpect(jsonPath("$.positionSeconds").value(40));
        jdbc.sql("UPDATE file_media SET updatedAt = '2026-12-02 00:00:00' WHERE id = ?").param(video).update();
        mvc.perform(playback(30, 2)).andExpect(status().isConflict());
        mvc.perform(get(lessonUrl(2) + "/progress").param("mediaId", video).with(learner(learner)))
                .andExpect(jsonPath("$.playback").isEmpty());
        mvc.perform(get(lessonUrl(2) + "/progress").with(learner(otherLearner))).andExpect(status().isForbidden());
        mvc.perform(get(lessonUrl(2) + "/progress")).andExpect(status().isUnauthorized());
        jdbc.sql("UPDATE lessons SET isActive = FALSE WHERE id = ?").param(lessonId(2)).update();
        overview().andExpect(jsonPath("$.resumeLessonId").value(lessonId(1)))
                .andExpect(jsonPath("$.totalLessons").value(3));
        mvc.perform(put(lessonUrl(2) + "/completion").with(learner(learner))).andExpect(status().isNotFound());
        assertEquals(0, jdbc.sql("""
                SELECT COUNT(*) FROM lesson_progress
                WHERE enrollment_id = ? AND lesson_id = ? AND completed_at IS NOT NULL
                """).params(enrollment, lessonId(2)).query(Integer.class).single());
    }

    private ResultActions overview() throws Exception {
        return mvc.perform(get(API + "/" + course + "/progress").with(learner(learner))).andExpect(status().isOk());
    }

    private void complete(int number) throws Exception {
        mvc.perform(put(lessonUrl(number) + "/completion").with(learner(learner))).andExpect(status().isOk());
    }

    private Instant timestamp(int number) {
        return jdbc.sql("SELECT completed_at FROM lesson_progress WHERE enrollment_id = ? AND lesson_id = ?")
                .params(enrollment, lessonId(number))
                .query((rs, row) -> rs.getTimestamp(1) == null ? null : rs.getTimestamp(1).toInstant()).single();
    }

    private MockHttpServletRequestBuilder playback(int position, int revision) {
        return put(lessonUrl(2) + "/playback").with(learner(learner)).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"mediaId":"%s","mediaVersion":"%s","positionSeconds":%d,"expectedRevision":%d}
                        """.formatted(video, VIDEO_VERSION, position, revision));
    }

    private String lessonId(int number) {
        return course + "-lesson-" + number;
    }

    private String lessonUrl(int number) {
        return API + "/" + course + "/lessons/" + lessonId(number);
    }

    private static RequestPostProcessor learner(String userId) {
        return jwt().jwt(token -> token.subject(userId).claim("role", "LEARNER"))
                .authorities(new SimpleGrantedAuthority("ROLE_LEARNER"));
    }
}
