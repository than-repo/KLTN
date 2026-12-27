package com.springservice.directory;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

@EnabledIfEnvironmentVariable(named = "DIRECTORY_TEST_JDBC_URL", matches = "jdbc:mysql:.+")
@SpringBootTest(properties = {
        "app.learning.legacy-enabled=false",
        "spring.datasource.url=${DIRECTORY_TEST_JDBC_URL}",
        "spring.datasource.username=${DIRECTORY_TEST_DB_USER}",
        "spring.datasource.password=${DIRECTORY_TEST_DB_PASSWORD}",
        "spring.jpa.hibernate.ddl-auto=none", "spring.flyway.enabled=false", "app.mail.enabled=false",
        "JWT_SECRET=directory-mysql-integration-test-secret", "jwt.issuer=test", "jwt.audience=test",
        "sepay.merchant-id=test", "sepay.merchant-secret-key=test", "sepay.ipn-secret-key=test",
        "sepay.success-url=http://localhost", "sepay.error-url=http://localhost",
        "sepay.cancel-url=http://localhost", "sepay.ipn-url=http://localhost"
})
@AutoConfigureMockMvc
@Transactional
class CourseDirectoryMySqlTest {
    private static final String ADMIN = "/api/admin/courses";
    private static final String COURSES = "/api/instructor/courses";
    private static final String STUDENTS = COURSES + "/free/students";

    @Autowired MockMvc mvc;
    @Autowired JdbcClient jdbc;

    @Test
    void legacyProgressCanBeDisabledIndependently() throws Exception {
        mvc.perform(get("/api/learning/courses/free/progress").with(jwt().jwt(token -> token.subject("ada"))
                        .authorities(new SimpleGrantedAuthority("ROLE_LEARNER"))))
                .andExpect(status().isNotFound());
    }

    @Test
    void exposesOnlyMinimalHealthProbes() throws Exception {
        for (String path : new String[]{"/health", "/health/liveness", "/health/readiness"}) {
            mvc.perform(get("/actuator" + path)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("UP")).andExpect(jsonPath("$.components").doesNotExist());
        }
        mvc.perform(get("/actuator/env").with(jwt())).andExpect(status().isForbidden());
    }

    @BeforeEach
    void seed() {
        jdbc.sql("""
                INSERT INTO users (id, fullName, email, role, updatedAt) VALUES
                ('teacher', 'Directory Teacher', 'teacher@example.test', 'INSTRUCTOR', NOW()),
                ('ada', 'Ada', 'ada@example.test', 'LEARNER', NOW()),
                ('grace', 'Grace', 'grace@example.test', 'LEARNER', NOW()),
                ('sam', 'Sam', 'sam@example.test', 'LEARNER', NOW())
                """).update();
        jdbc.sql("""
                INSERT INTO courses (id, slug, title, shortDescription, level, status, price, updatedAt) VALUES
                ('free','free','Directory Java','Learn Java','BEGINNER','PUBLISHED',0,NOW()),
                ('draft','draft','Directory Kotlin','Learn Kotlin','BEGINNER','DRAFT',100,NOW())
                """).update();
        jdbc.sql("""
                INSERT INTO course_instructors (id, instructorId, courseId, updatedAt)
                VALUES ('a','teacher','free',NOW()), ('b','teacher','draft',NOW())
                """).update();
        jdbc.sql("INSERT INTO categories (id,name,slug,updatedAt) VALUES ('cat','Programming','programming',NOW())").update();
        jdbc.sql("INSERT INTO course_categories (courseId, categoryId) VALUES ('free','cat')").update();
        jdbc.sql("""
                INSERT INTO enrollments (id,userId,courseId,status,enrolledAt,updatedAt) VALUES
                ('one','ada','free','ACTIVE','2026-01-01 08:00:00',NOW()),
                ('two','grace','free','COMPLETED',NULL,NOW()),
                ('three','sam','free','CANCELLED',NOW(),NOW())
                """).update();
    }

    private ResultActions request(String path, String role, String subject) throws Exception {
        return mvc.perform(get(path).with(jwt().jwt(j -> j.subject(subject))
                .authorities(new SimpleGrantedAuthority("ROLE_" + role))));
    }

    private ResultActions admin(String path) throws Exception {
        return request(ADMIN + path, "ADMIN", "admin");
    }

    private ResultActions teacher(String path) throws Exception {
        return request(path, "INSTRUCTOR", "teacher");
    }

    @Test
    void enforcesRolesAndOwnership() throws Exception {
        mvc.perform(get(ADMIN)).andExpect(status().isUnauthorized());
        request(ADMIN, "INSTRUCTOR", "teacher").andExpect(status().isForbidden());
        request(ADMIN + "/free", "REVIEWER", "teacher").andExpect(status().isForbidden());
        request(STUDENTS, "ADMIN", "teacher").andExpect(status().isForbidden());
        request(COURSES + "/published", "LEARNER", "ada").andExpect(status().isForbidden());
        for (String suffix : new String[]{"", "/summary"}) {
            request(STUDENTS + suffix, "INSTRUCTOR", "other").andExpect(status().isNotFound());
            teacher(COURSES + "/draft/students" + suffix).andExpect(status().isNotFound());
        }
        jdbc.sql("UPDATE course_instructors SET isActive = FALSE WHERE id = 'a'").update();
        teacher(STUDENTS).andExpect(status().isNotFound());
        teacher(COURSES + "/published").andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void listsAndFiltersAcrossCourseStates() throws Exception {
        admin("?search=Teacher&size=1&sort=STUDENTS").andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(2)).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].students").value(2))
                .andExpect(jsonPath("$.items[0].categories").value("Programming"));
        admin("?search=Directory&sort=PRICE&direction=ASC&page=1&size=1")
                .andExpect(jsonPath("$.items[0].id").value("draft"));
        admin("?status=DRAFT&search=kotlin").andExpect(jsonPath("$.total").value(1));
        admin("?categoryId=cat").andExpect(jsonPath("$.total").value(1));
        admin("/categories").andExpect(jsonPath("$[0].name").value("Programming"));
        admin("/draft").andExpect(jsonPath("$.course.status").value("DRAFT"));
        jdbc.sql("UPDATE courses SET deletedAt = NOW() WHERE id = 'draft'").update();
        admin("/draft").andExpect(status().isNotFound());
        admin("?search=Directory").andExpect(jsonPath("$.total").value(1));
    }

    @Test
    void listsOnlyValidEnrollmentsAndLimitsPersonalData() throws Exception {
        teacher(COURSES + "/published").andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value("free"));
        teacher(STUDENTS + "/summary").andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.active").value(1)).andExpect(jsonPath("$.completed").value(1));
        teacher(STUDENTS + "?size=1").andExpect(jsonPath("$.items[0].fullName").value("Ada"))
                .andExpect(jsonPath("$.items[0].id").value("one"))
                .andExpect(jsonPath("$.items[0].userId").value("ada"))
                .andExpect(jsonPath("$.items[0].profileAvailable").value(true))
                .andExpect(jsonPath("$.items[0].email").doesNotExist())
                .andExpect(jsonPath("$.items[0].enrolledAt").value("2026-01-01T08:00:00Z"));
        teacher(STUDENTS + "?status=COMPLETED&search=grace").andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].fullName").value("Grace"));
        jdbc.sql("UPDATE enrollments SET deletedAt = NOW() WHERE id = 'one'").update();
        jdbc.sql("UPDATE enrollments SET isActive = FALSE WHERE id = 'two'").update();
        teacher(STUDENTS + "/summary").andExpect(jsonPath("$.total").value(0));
        teacher(STUDENTS).andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void returnsLatestDecisionAndKeepsCountsStableAcrossCategories() throws Exception {
        jdbc.sql("INSERT INTO categories (id,name,slug,updatedAt) VALUES ('extra','Web','web',NOW())").update();
        jdbc.sql("INSERT INTO course_categories (courseId,categoryId) VALUES ('free','extra')").update();
        jdbc.sql("""
                INSERT INTO course_reviews (id,courseId,reviewerId,status,reviewedAt,updatedAt) VALUES
                ('first','free','teacher','CHANGES_REQUESTED','2026-01-02',NOW()),
                ('last','free','teacher','APPROVED','2026-01-03',NOW())
                """).update();
        admin("/free").andExpect(jsonPath("$.course.categories").value("Programming, Web"))
                .andExpect(jsonPath("$.course.students").value(2))
                .andExpect(jsonPath("$.lastDecision").value("APPROVED"))
                .andExpect(jsonPath("$.reviewedAt").value("2026-01-03T00:00:00Z"));
        jdbc.sql("UPDATE categories SET name = 'Web, Mobile' WHERE id = 'extra'").update();
        admin("/free").andExpect(jsonPath("$.course.categoryNames.length()").value(2))
                .andExpect(jsonPath("$.course.categoryNames[1]").value("Web, Mobile"));
        admin("?categoryId=extra&page=2").andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void rejectsInactiveAccountsAndUnpublishedCourses() throws Exception {
        jdbc.sql("UPDATE courses SET isActive = FALSE WHERE id = 'free'").update();
        teacher(STUDENTS).andExpect(status().isNotFound());
        jdbc.sql("UPDATE courses SET isActive = TRUE WHERE id = 'free'").update();
        jdbc.sql("UPDATE users SET isActive = FALSE WHERE id = 'teacher'").update();
        teacher(STUDENTS + "/summary").andExpect(status().isNotFound());
    }

    @Test
    void preservesEnrollmentButDisablesLinksForInactiveAccounts() throws Exception {
        jdbc.sql("UPDATE users SET isActive = FALSE WHERE id = 'ada'").update();
        teacher(STUDENTS + "?search=Ada").andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].userId").value("ada"))
                .andExpect(jsonPath("$.items[0].profileAvailable").value(false));
    }

    @Test
    void rejectsInvalidQueries() throws Exception {
        admin("?sort=invalid").andExpect(status().isBadRequest());
        admin("?page=-1").andExpect(status().isBadRequest());
        teacher(STUDENTS + "?size=101").andExpect(status().isBadRequest());
        teacher(STUDENTS + "?status=CANCELLED").andExpect(status().isBadRequest());
    }
}
