package com.springservice.payment;

import static org.hamcrest.Matchers.endsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import java.net.URI;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Properties;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.springservice.SpringServiceApplication;
import com.springservice.notification.EmailOutboxRepository;
import com.springservice.notification.EmailOutboxWorker;
import com.springservice.payment.service.CourseService;

@EnabledIfEnvironmentVariable(named = "CHECKOUT_TEST_JDBC_URL", matches = "jdbc:mysql:.+")
@SpringBootTest(classes = SpringServiceApplication.class, properties = {
        "spring.datasource.url=${CHECKOUT_TEST_JDBC_URL}",
        "spring.datasource.username=${CHECKOUT_TEST_DB_USER}",
        "spring.datasource.password=${CHECKOUT_TEST_DB_PASSWORD}",
        "spring.jpa.hibernate.ddl-auto=none",
        "spring.flyway.enabled=false",
        "app.mail.enabled=false", // Only the mock mail worker may claim test receipts.
        "JWT_SECRET=checkout-mysql-integration-test-secret",
        "jwt.issuer=checkout-test",
        "jwt.audience=checkout-test",
        "sepay.merchant-id=test",
        "sepay.merchant-secret-key=test",
        "sepay.ipn-secret-key=test",
        "sepay.success-url=http://localhost",
        "sepay.error-url=http://localhost",
        "sepay.cancel-url=http://localhost",
        "sepay.ipn-url=http://localhost"
})
@AutoConfigureMockMvc
class CheckoutMySqlTest {

    private static final String SIMULATION = "/api/payments/simulation";
    private static final String ANALYTICS = "/api/admin/analytics";
    private static final String OFFERS = "/api/public/course-offers";
    private static final int BASE_PRICE = 350_000;

    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;
    @Autowired private CourseService courseService;
    @Autowired private EmailOutboxRepository outbox;
    @Autowired private com.springservice.payment.invoice.InvoiceRepository invoices;

    private final String learnerId = UUID.randomUUID().toString();
    private final String courseId = UUID.randomUUID().toString();
    private final String secondCourseId = UUID.randomUUID().toString();
    private final String instructorId = UUID.randomUUID().toString();
    private final String otherInstructorId = UUID.randomUUID().toString();

    @BeforeEach
    void insertFixtures() {
        jdbc.sql("INSERT INTO users (id, fullName, email, updatedAt) VALUES (?, 'Checkout learner', ?, UTC_TIMESTAMP(3))")
                .params(learnerId, learnerId + "@example.test").update();
        for (String userId : new String[]{instructorId, otherInstructorId}) {
            jdbc.sql("""
                    INSERT INTO users (id, fullName, email, role, updatedAt)
                    VALUES (?, 'Checkout instructor', ?, 'INSTRUCTOR', UTC_TIMESTAMP(3))
                    """).params(userId, userId + "@example.test").update();
        }
        insertCourse(courseId, "Checkout test", BASE_PRICE);
        insertCourse(secondCourseId, "Second course", 200_000);
    }

    private void insertCourse(String id, String title, int price) {
        jdbc.sql("""
                INSERT INTO courses (id, slug, title, shortDescription, level, status, price, updatedAt)
                VALUES (?, ?, ?, 'Test course', 'BEGINNER', 'PUBLISHED', ?, UTC_TIMESTAMP(3))
                """).params(id, id, title, price).update();
        jdbc.sql("""
                INSERT INTO course_instructors (id, courseId, instructorId, updatedAt)
                VALUES (?, ?, ?, UTC_TIMESTAMP(3))
                """).params(UUID.randomUUID().toString(), id, instructorId).update();
    }

    @AfterEach
    void deleteFixtures() {
        jdbc.sql("DELETE FROM checkout_idempotency WHERE learner_id = ?").param(learnerId).update();
        jdbc.sql("DELETE FROM email_outbox WHERE recipient_id = ?").param(learnerId).update();
        jdbc.sql("DELETE FROM enrollments WHERE userId = ?").param(learnerId).update();
        jdbc.sql("DELETE FROM payments WHERE userId = ?").param(learnerId).update();
        jdbc.sql("DELETE FROM promotion_campaigns WHERE created_by_id IN (?, ?)").params(instructorId, otherInstructorId).update();
        jdbc.sql("DELETE FROM courses WHERE id IN (?, ?)").params(courseId, secondCourseId).update();
        jdbc.sql("DELETE FROM users WHERE id IN (?, ?, ?)").params(learnerId, instructorId, otherInstructorId).update();
    }

    private String pendingSepayPayment() {
        String id = UUID.randomUUID().toString();
        jdbc.sql("""
                INSERT INTO payments (id,userId,courseId,amount,paymentMethod,provider,txnRef,updatedAt)
                VALUES (?,?,?,?,'SEPAY','SEPAY',?,UTC_TIMESTAMP(3))
                """).params(id, learnerId, courseId, BASE_PRICE, id).update();
        return id;
    }

    private ResultActions notifyPayment(String id, int amount) throws Exception {
        return mvc.perform(post("/api/payments/sepay/ipn").header("X-Secret-Key", "test")
                .contentType(MediaType.APPLICATION_JSON).content("""
                {"notification_type":"ORDER_PAID",
                 "order":{"order_invoice_number":"%s","order_status":"CAPTURED","order_amount":%d,"order_currency":"VND"},
                 "transaction":{"transaction_id":"%s","transaction_status":"APPROVED","transaction_type":"PAYMENT",
                 "transaction_amount":%d,"transaction_currency":"VND","payment_method":"BANK_TRANSFER"}}
                """.formatted(id, amount, id, amount)));
    }

    @Test
    void concurrentCallbacksGrantOneEnrollmentAndQueueOneReceipt() throws Exception {
        String id = pendingSepayPayment();
        var start = new java.util.concurrent.CyclicBarrier(8);
        try (var pool = Executors.newFixedThreadPool(8)) {
            var requests = new java.util.ArrayList<java.util.concurrent.Future<String>>();
            for (int i = 0; i < 8; i++) {
                requests.add(pool.submit(() -> {
                    start.await(10, TimeUnit.SECONDS);
                    return notifyPayment(id, BASE_PRICE).andExpect(status().isOk())
                            .andExpect(jsonPath("$.success").value(true))
                            .andReturn().getResponse().getContentAsString();
                }));
            }
            int first = 0;
            for (var request : requests) {
                String body = request.get(20, TimeUnit.SECONDS);
                if (body.contains("\"SUCCESS\"")) first++;
                else assertTrue(body.contains("\"ALREADY_PROCESSED\""), body);
            }
            assertEquals(1, first);
        }
        assertEquals(1, jdbc.sql("SELECT COUNT(*) FROM enrollments WHERE paymentId=? AND status='ACTIVE'")
                .param(id).query(Integer.class).single());
        assertEquals(1, jdbc.sql("SELECT COUNT(*) FROM email_outbox WHERE source_id=? AND type='PAYMENT_RECEIPT'")
                .param(id).query(Integer.class).single());
        assertTrue(invoices.findPaid(id, learnerId).isPresent());
    }

    @Test
    void historicalSepayOrderAndCachedSimulationUseUtc() throws Exception {
        String id = pendingSepayPayment();
        long epoch = Instant.parse("2026-12-14T07:58:59Z").toEpochMilli();
        jdbc.sql("""
                UPDATE payments SET txnRef=?, status='PAID', createdAt='2026-12-14 14:58:59.249',
                updatedAt='2026-12-14 14:58:59.249', paidAt='2026-12-14 07:59:17.431' WHERE id=?
                """).params("PAY" + epoch + "ABCD1234", id).update();
        mvc.perform(get("/api/payments/me").with(learner()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].createdAt").value("2026-12-14T07:58:59.249Z"))
                .andExpect(jsonPath("$.data[0].paidAt").value("2026-12-14T07:59:17.431Z"));

        String snapshot = """
                {"status":"success","payment":{"txnRef":"SIM_%d_%s","createdAt":"2026-12-14T14:58:59",
                "updatedAt":"2026-12-14T14:58:59","paidAt":"2026-12-14T07:59:17.431Z"}}
                """.formatted(epoch, UUID.randomUUID());
        jdbc.sql("""
                INSERT INTO checkout_idempotency (learner_id, operation, idempotency_key, request_target, response_json)
                VALUES (?, 'simulation-confirm', 'old-request', 'old-payment', ?)
                """).params(learnerId, snapshot).update();
        mvc.perform(post(SIMULATION + "/old-payment/confirm").header("Idempotency-Key", "old-request").with(learner()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.payment.createdAt").value("2026-12-14T07:58:59Z"))
                .andExpect(jsonPath("$.payment.paidAt").value("2026-12-14T07:59:17.431Z"));
    }

    @Test
    void wrongIpnAmountDoesNotGrantAccessOrQueueReceipt() throws Exception {
        String id = pendingSepayPayment();
        notifyPayment(id, BASE_PRICE - 1).andExpect(jsonPath("$.code").value("AMOUNT_MISMATCH"));
        assertEquals("PENDING", jdbc.sql("SELECT status FROM payments WHERE id=?").param(id).query(String.class).single());
        assertEquals(0, jdbc.sql("SELECT COUNT(*) FROM enrollments WHERE userId=?").param(learnerId).query(Integer.class).single());
        assertEquals(0, jdbc.sql("SELECT COUNT(*) FROM email_outbox WHERE source_id=?").param(id).query(Integer.class).single());
        assertTrue(invoices.findPaid(id, learnerId).isEmpty());
    }

    @Test
    void reportsAdminAnalyticsByBangkokDateAndExcludesSimulatedRevenue() throws Exception {
        jdbc.sql("UPDATE users SET createdAt = '2048-01-31 17:00:00' WHERE id IN (?, ?)")
                .params(learnerId, instructorId).update();
        analyticsPayment(courseId, 120, "PAID", "VNPAY", "2048-01-31 16:59:59.999");
        analyticsPayment(courseId, 1000, "PAID", "VNPAY", "2048-01-31 17:00:00");
        analyticsPayment(secondCourseId, 250, "PAID", "VNPAY", "2048-02-03 16:59:59.999");
        analyticsPayment(secondCourseId, 4000, "PAID", "VNPAY", "2048-02-03 17:00:00");
        analyticsPayment(courseId, 7000, "PAID", "SIMULATION", "2048-02-02 00:00:00");
        analyticsPayment(secondCourseId, 2000, "FAILED", "VNPAY", "2048-02-02 00:00:00");
        jdbc.sql("""
                INSERT INTO enrollments (id, userId, courseId, progressPercentage, enrolledAt, updatedAt)
                VALUES (UUID(), ?, ?, 100, '2048-02-02 17:00:00', UTC_TIMESTAMP(3))
                """).params(learnerId, secondCourseId).update();

        var admin = jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
        String period = "?from=2048-02-01&to=2048-02-03";
        for (String endpoint : new String[]{"/overview", "/trends", "/courses"}) {
            mvc.perform(get(ANALYTICS + endpoint + period)).andExpect(status().isUnauthorized());
            mvc.perform(get(ANALYTICS + endpoint + period).with(instructor(instructorId))).andExpect(status().isForbidden());
        }
        mvc.perform(get(ANALYTICS + "/overview" + period).with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.timeZone").value("Asia/Bangkok"))
                .andExpect(jsonPath("$.current.revenue").value(1250))
                .andExpect(jsonPath("$.current.paidTransactions").value(2))
                .andExpect(jsonPath("$.current.newLearners").value(1))
                .andExpect(jsonPath("$.current.enrollments").value(1))
                .andExpect(jsonPath("$.previousPeriod.to").value("2048-01-31"))
                .andExpect(jsonPath("$.previous.revenue").value(120));
        mvc.perform(get(ANALYTICS + "/trends" + period).with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(3))
                .andExpect(jsonPath("$.items[0].periodStart").value("2048-02-01"))
                .andExpect(jsonPath("$.items[0].metrics.revenue").value(1000))
                .andExpect(jsonPath("$.items[1].metrics.revenue").value(0))
                .andExpect(jsonPath("$.items[2].metrics.enrollments").value(1));
        mvc.perform(get(ANALYTICS + "/trends?from=2048-01-31&to=2048-02-03&granularity=MONTH").with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].periodStart").value("2048-01-01"))
                .andExpect(jsonPath("$.items[0].metrics.revenue").value(120))
                .andExpect(jsonPath("$.items[1].metrics.revenue").value(1250));
        mvc.perform(get(ANALYTICS + "/courses" + period + "&size=1").with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].courseId").value(courseId))
                .andExpect(jsonPath("$.hasNext").value(true));
        mvc.perform(get(ANALYTICS + "/courses" + period + "&size=1&page=1").with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].courseId").value(secondCourseId))
                .andExpect(jsonPath("$.hasNext").value(false));
        mvc.perform(get(ANALYTICS + "/courses" + period + "&sort=ENROLLMENTS").with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].courseId").value(secondCourseId))
                .andExpect(jsonPath("$.items[0].fullProgressEnrollments").value(1));
        mvc.perform(get(ANALYTICS + "/overview?from=2048-02-03&to=2048-02-01").with(admin))
                .andExpect(status().isBadRequest());
    }

    private void analyticsPayment(String course, int amount, String status, String method, String paidAt) {
        jdbc.sql("""
                INSERT INTO payments (id, userId, courseId, amount, status, paymentMethod, paidAt, updatedAt)
                VALUES (UUID(), ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))
                """).params(learnerId, course, amount, status, method, paidAt).update();
    }

    @Test
    void chargesTheMysqlBasePriceAndKeepsItWhenConfirmingAnExistingPayment() throws Exception {
        Instant before = Instant.now().minusSeconds(1);
        createPayment(courseId).andExpect(status().isOk())
                .andExpect(jsonPath("$.payment.amount").value(BASE_PRICE))
                .andExpect(jsonPath("$.payment.currency").value("VND"))
                .andExpect(jsonPath("$.payment.status").value("PENDING"));
        String paymentId = jdbc.sql("SELECT id FROM payments WHERE userId = ?")
                .param(learnerId).query(String.class).single();

        jdbc.sql("UPDATE courses SET price = 400000.00 WHERE id = ?").param(courseId).update();
        mvc.perform(post(SIMULATION + "/{paymentId}/confirm", paymentId).with(learner()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.payment.createdAt").value(endsWith("Z")))
                .andExpect(jsonPath("$.payment.updatedAt").value(endsWith("Z")))
                .andExpect(jsonPath("$.payment.paidAt").value(endsWith("Z")))
                .andExpect(jsonPath("$.payment.amount").value(BASE_PRICE))
                .andExpect(jsonPath("$.payment.status").value("PAID"));
        var timestamps = jdbc.sql("SELECT createdAt, paidAt FROM payments WHERE id = ?")
                .param(paymentId).query((rs, i) -> new Instant[] {
                        rs.getObject("createdAt", LocalDateTime.class).toInstant(ZoneOffset.UTC),
                        rs.getObject("paidAt", LocalDateTime.class).toInstant(ZoneOffset.UTC)
                }).single();
        assertTrue(!timestamps[0].isBefore(before) && !timestamps[0].isAfter(timestamps[1]));
        assertTrue(timestamps[1].isBefore(Instant.now().plusSeconds(1)));
        mvc.perform(get("/api/payments/me").with(learner()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].createdAt").value(timestamps[0].toString()))
                .andExpect(jsonPath("$.data[0].paidAt").value(timestamps[1].toString()));
        assertEquals(BASE_PRICE, jdbc.sql("SELECT amount FROM payments WHERE id = ?")
                .param(paymentId).query(Integer.class).single());
        assertEquals("ACTIVE", jdbc.sql("SELECT status FROM enrollments WHERE paymentId = ?")
                .param(paymentId).query(String.class).single());
        mvc.perform(post(SIMULATION + "/{paymentId}/confirm", paymentId).with(learner())).andExpect(status().isOk());

        JavaMailSender sender = mimeSender();
        EmailOutboxWorker worker = mailWorker(sender);
        worker.deliver();
        worker.deliver();
        ArgumentCaptor<MimeMessage> receipt = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender).send(receipt.capture());
        assertEquals("Payment receipt preview", receipt.getValue().getSubject());
        assertEquals(learnerId + "@example.test", receipt.getValue().getAllRecipients()[0].toString());
        receipt.getValue().saveChanges();
        Multipart parts = (Multipart) receipt.getValue().getContent();
        Part attachment = parts.getBodyPart(parts.getCount()-1);
        assertTrue(attachment.isMimeType("application/pdf"));
        assertEquals(invoices.findPaid(paymentId, learnerId).orElseThrow().filename(), attachment.getFileName());
        try (var pdf = Loader.loadPDF(attachment.getInputStream().readAllBytes())) {
            assertTrue(new PDFTextStripper().getText(pdf).contains("No funds were transferred."));
        }
        assertTrue(mimeText(receipt.getValue(), "text/plain").contains("Amount: 350,000 VND"));
        String receiptHtml = mimeText(receipt.getValue(), "text/html");
        assertTrue(receiptHtml.contains("No funds were transferred."));
        assertTrue(receiptHtml.contains("350,000 VND"));
        assertTrue(receiptHtml.contains("https://learning.example.test/my-payments"));
        assertEquals("SENT", mailStatus("PAYMENT_RECEIPT", paymentId));
    }

    @Test
    void doesNotOfferCheckoutForMissingDraftInactiveOrDeletedCourses() throws Exception {
        createPayment(UUID.randomUUID().toString()).andExpect(status().isNotFound());
        jdbc.sql("UPDATE courses SET status = 'DRAFT' WHERE id = ?").param(courseId).update();
        createPayment(courseId).andExpect(status().isNotFound());
        jdbc.sql("UPDATE courses SET status = 'PUBLISHED', isActive = FALSE WHERE id = ?").param(courseId).update();
        createPayment(courseId).andExpect(status().isNotFound());
        jdbc.sql("UPDATE courses SET isActive = TRUE, deletedAt = UTC_TIMESTAMP(3) WHERE id = ?")
                .param(courseId).update();
        createPayment(courseId).andExpect(status().isNotFound());
        assertNoPayments();
    }

    @Test
    void rejectsFreeCoursesAndAmountsThatAreNotWholeVnd() throws Exception {
        jdbc.sql("UPDATE courses SET price = 0 WHERE id = ?").param(courseId).update();
        createPayment(courseId).andExpect(status().isConflict());
        jdbc.sql("UPDATE courses SET price = 350000.50 WHERE id = ?").param(courseId).update();
        createPayment(courseId).andExpect(status().isBadRequest());
        assertNoPayments();
    }

    @Test
    void invoiceRequiresPaidOrderAndMatchingLearner() throws Exception {
        String id = pendingSepayPayment();
        String path = "/api/payments/" + id + "/invoice";
        mvc.perform(get(path).with(learner())).andExpect(status().isNotFound());
        notifyPayment(id, BASE_PRICE).andExpect(jsonPath("$.code").value("SUCCESS"));
        String number = invoices.findPaid(id,learnerId).orElseThrow().id();
        notifyPayment(id, BASE_PRICE).andExpect(jsonPath("$.code").value("ALREADY_PROCESSED"));
        assertEquals(number, invoices.findPaid(id,learnerId).orElseThrow().id());
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).with(instructor(instructorId))).andExpect(status().isForbidden());
        mvc.perform(get(path).with(jwt().jwt(token -> token.subject("other"))
                .authorities(new SimpleGrantedAuthority("ROLE_LEARNER")))).andExpect(status().isNotFound());
        var response = mvc.perform(get(path).with(learner())).andExpect(status().isOk()).andReturn().getResponse();
        assertEquals("no-store",response.getHeader("Cache-Control"));
        assertEquals("application/pdf",response.getContentType());
        assertTrue(response.getHeader("Content-Disposition").contains(number));
        try (var pdf = Loader.loadPDF(response.getContentAsByteArray())) {
            String text = new PDFTextStripper().getText(pdf);
            assertTrue(text.contains(number) && text.contains("350,000 VND") && text.contains("SePay"));
            assertTrue(text.contains("Total paid") && !text.contains("PREVIEW") && !text.contains("TEST ONLY"));
            assertTrue(!text.contains("Discount"));
        }
        jdbc.sql("UPDATE payments SET deletedAt=NOW() WHERE id=?").param(id).update();
        mvc.perform(get(path).with(learner())).andExpect(status().isNotFound());
    }

    @Test
    void paymentRetryUsesSameInvoiceAfterMailFailure() throws Exception {
        String id = pendingSepayPayment();
        notifyPayment(id, BASE_PRICE).andExpect(jsonPath("$.code").value("SUCCESS"));
        var bill = invoices.findPaid(id, learnerId).orElseThrow();
        LocalDateTime stored = jdbc.sql("SELECT paidAt FROM payments WHERE id=?").param(id)
                .query((rs, row) -> rs.getObject(1, LocalDateTime.class)).single();
        assertTrue(java.time.Duration.between(stored,bill.issuedAt()).abs().toMillis() < 2);
        JavaMailSender failing = mimeSender();
        doThrow(new MailSendException("Simulated SMTP outage")).when(failing).send(any(MimeMessage.class));
        mailWorker(failing).deliver();
        assertEquals("PENDING", mailStatus("PAYMENT_RECEIPT", id));
        jdbc.sql("UPDATE email_outbox SET available_at=UTC_TIMESTAMP(3) WHERE source_id=?").param(id).update();
        var sender = mimeSender();
        var worker = mailWorker(sender);
        worker.deliver();
        worker.deliver();
        var sent = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender).send(sent.capture());
        Multipart body = (Multipart) sent.getValue().getContent();
        assertEquals(bill.filename(), body.getBodyPart(body.getCount()-1).getFileName());
        assertEquals("SENT", mailStatus("PAYMENT_RECEIPT", id));
    }

    @Test
    void pdfKeepsOriginalVietnameseTitleAndDiscountAfterCatalogChanges() throws Exception {
        String title = "Lập trình ứng dụng với Spring Boot";
        jdbc.sql("UPDATE courses SET title=? WHERE id=?").params(title,courseId).update();
        jdbc.sql("UPDATE users SET fullName='Nguyễn Thị Ánh' WHERE id=?").param(learnerId).update();
        createPromotion(25,null,Instant.now().plusSeconds(3600),courseId).andExpect(status().isCreated());
        createPayment(courseId).andExpect(status().isOk());
        String id = jdbc.sql("SELECT id FROM payments WHERE userId=?").param(learnerId).query(String.class).single();
        jdbc.sql("UPDATE courses SET title='New title', price=800000 WHERE id=?").param(courseId).update();
        mvc.perform(post(SIMULATION + "/{paymentId}/confirm", id).with(learner())).andExpect(status().isOk());
        byte[] bytes = mvc.perform(get("/api/payments/" + id + "/invoice").with(learner()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var pdf = Loader.loadPDF(bytes)) {
            assertEquals(1,pdf.getNumberOfPages());
            String text = new PDFTextStripper().getText(pdf);
            assertTrue(!text.contains("TEST ONLY") && !text.contains("Simulated invoice"));
            for (String expected : java.util.List.of(title,"Nguyễn Thị Ánh","350,000 VND","87,500 VND","262,500 VND","PREVIEW")) {
                assertTrue(text.contains(expected),text);
            }
        }
        Files.write(Path.of("target/invoice-sample.pdf"),bytes);
    }

    @Test
    void appliesAnActivePromotionAndPreservesThePendingPriceAfterCancellation() throws Exception {
        String promotionPath = createPromotion(25, null, Instant.now().plusSeconds(3600), courseId, secondCourseId)
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.name").value("Test campaign"))
                .andExpect(jsonPath("$.courses.length()").value(2))
                .andReturn().getResponse().getHeader("Location");
        int discountedPrice = 262_500;
        assertEquals(new BigDecimal("150000"), courseService.getCoursePrice(secondCourseId).price());
        mvc.perform(get(OFFERS).param("ids", courseId, secondCourseId, UUID.randomUUID().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get(OFFERS).param("ids", courseId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].courseId").value(courseId))
                .andExpect(jsonPath("$[0].originalPrice").value(BASE_PRICE))
                .andExpect(jsonPath("$[0].salePrice").value(discountedPrice))
                .andExpect(jsonPath("$[0].discountPercent").value(25));

        jdbc.sql("UPDATE courses SET status = 'DRAFT' WHERE id = ?").param(secondCourseId).update();
        mvc.perform(get(OFFERS).param("ids", secondCourseId))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        jdbc.sql("UPDATE courses SET status = 'PUBLISHED' WHERE id = ?").param(secondCourseId).update();

        createPayment(courseId).andExpect(status().isOk())
                .andExpect(jsonPath("$.payment.amount").value(discountedPrice))
                .andExpect(jsonPath("$.payment.status").value("PENDING"));
        String paymentId = jdbc.sql("SELECT id FROM payments WHERE userId = ?")
                .param(learnerId).query(String.class).single();
        mvc.perform(put(promotionPath).with(instructor(instructorId)).contentType(MediaType.APPLICATION_JSON)
                .content(promotionBody(40, null, Instant.now().plusSeconds(7200))))
                .andExpect(status().isConflict());
        mvc.perform(delete(promotionPath).with(instructor(instructorId))).andExpect(status().isNoContent());
        mvc.perform(delete(promotionPath).with(instructor(instructorId))).andExpect(status().isNoContent());
        mvc.perform(get(promotionPath).with(instructor(instructorId))).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
        assertEquals(new BigDecimal("350000.00"), courseService.getCoursePrice(courseId).price());
        assertEquals(new BigDecimal("200000.00"), courseService.getCoursePrice(secondCourseId).price());
        mvc.perform(get(OFFERS).param("ids", courseId + "," + secondCourseId))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

        mvc.perform(post(SIMULATION + "/{paymentId}/confirm", paymentId).with(learner()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.payment.amount").value(discountedPrice))
                .andExpect(jsonPath("$.payment.status").value("PAID"));
    }

    @Test
    void listsFeaturedActiveOffersIndependentlyOfCoursePublicationOrder() throws Exception {
        Instant end = Instant.now().plusSeconds(3600);
        createPromotion(10, null, end, courseId).andExpect(status().isCreated());
        createPromotion(25, null, end, secondCourseId).andExpect(status().isCreated());

        mvc.perform(get(OFFERS + "/featured").param("limit", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].courseId").value(secondCourseId))
                .andExpect(jsonPath("$[0].salePrice").value(150000));

        mvc.perform(get(OFFERS + "/featured").param("limit", "1").param("offset", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].courseId").value(courseId));
        mvc.perform(get(OFFERS + "/featured").param("offset", "2"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get(OFFERS + "/featured").param("offset", "-1")).andExpect(status().isBadRequest());

        jdbc.sql("UPDATE courses SET isActive = FALSE WHERE id = ?").param(secondCourseId).update();
        mvc.perform(get(OFFERS + "/featured"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].courseId").value(courseId));
        mvc.perform(get(OFFERS + "/featured").param("limit", "0")).andExpect(status().isBadRequest());
    }

    @Test
    void managesScheduledPromotionsAndProtectsCourseOwnership() throws Exception {
        Instant start = Instant.now().plusSeconds(3600);
        Instant end = start.plusSeconds(3600);
        String body = promotionBody(20, start, end);
        mvc.perform(post(promotionsPath()).with(learner()).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        mvc.perform(post(promotionsPath()).with(instructor(otherInstructorId))
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
        mvc.perform(post(promotionsPath()).with(instructor(instructorId)).contentType(MediaType.APPLICATION_JSON)
                .content(body.replace("\"discountPercent\":20", "\"discountPercent\":10.5")))
                .andExpect(status().isBadRequest());
        createPromotion(20, end, start).andExpect(status().isBadRequest());

        String promotionPath = createPromotion(20, start, end).andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SCHEDULED")).andReturn().getResponse().getHeader("Location");
        createPromotion(30, start.plusSeconds(600), end, courseId, secondCourseId)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("The schedule overlaps an existing promotion for: Checkout test."));
        assertEquals(1, jdbc.sql("SELECT COUNT(*) FROM promotion_campaigns WHERE created_by_id = ?")
                .param(instructorId).query(Integer.class).single());
        createPromotion(30, end, end.plusSeconds(3600)).andExpect(status().isCreated());
        mvc.perform(put(promotionPath).with(instructor(instructorId)).contentType(MediaType.APPLICATION_JSON)
                .content(promotionBody(35, null, end.plusSeconds(1)))).andExpect(status().isConflict());
        mvc.perform(put(promotionPath).with(instructor(instructorId)).contentType(MediaType.APPLICATION_JSON)
                .content(promotionBody(35, null, end, courseId, secondCourseId))).andExpect(status().isOk())
                .andExpect(jsonPath("$.discountPercent").value(35))
                .andExpect(jsonPath("$.courses.length()").value(2));
        mvc.perform(get(promotionsPath()).param("size", "1").with(instructor(instructorId)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.hasNext").value(true));
        mvc.perform(get(promotionsPath()).with(instructor(otherInstructorId))).andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));
        mvc.perform(delete(promotionPath).with(instructor(otherInstructorId))).andExpect(status().isNotFound());
        mvc.perform(get(promotionsPath() + "/courses").with(instructor(instructorId))).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        mvc.perform(get(OFFERS).param("ids", courseId))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        createPayment(courseId).andExpect(status().isOk()).andExpect(jsonPath("$.payment.amount").value(BASE_PRICE));
    }

    @Test
    void doesNotApplyAnEndedPromotion() throws Exception {
        String promotionId = UUID.randomUUID().toString();
        jdbc.sql("""
                INSERT INTO promotion_campaigns
                    (id, name, created_by_id, discount_percent, starts_at, ends_at, updated_at)
                VALUES (?, 'Past campaign', ?, 40, UTC_TIMESTAMP(3) - INTERVAL 2 HOUR, UTC_TIMESTAMP(3) - INTERVAL 1 HOUR, UTC_TIMESTAMP(3))
                """).params(promotionId, instructorId).update();
        jdbc.sql("INSERT INTO promotion_campaign_courses (campaign_id, course_id) VALUES (?, ?)")
                .params(promotionId, courseId).update();
        mvc.perform(get(promotionsPath() + "/" + promotionId).with(instructor(instructorId)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ENDED"));
        createPayment(courseId).andExpect(status().isOk()).andExpect(jsonPath("$.payment.amount").value(BASE_PRICE));
    }

    @Test
    void serializesOverlappingPromotionRequestsForTheSameCourse() throws Exception {
        Instant start = Instant.now().plusSeconds(3600);
        Instant end = start.plusSeconds(3600);
        var ready = new CountDownLatch(1);
        try (var workers = Executors.newFixedThreadPool(2)) {
            var requests = workers.submit(() -> {
                ready.await();
                return createPromotion(20, start, end).andReturn().getResponse().getStatus();
            });
            var second = workers.submit(() -> {
                ready.await();
                return createPromotion(25, start, end).andReturn().getResponse().getStatus();
            });
            ready.countDown();
            var results = java.util.List.of(requests.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS));
            assertEquals(java.util.List.of(201, 409), results.stream().sorted().toList());
        }
    }

    @Test
    void sendsAnActiveWishlistOfferOnceAndRetriesAfterSmtpFailure() throws Exception {
        Instant beforeSaving = Instant.now().minusSeconds(1);
        for (String id : new String[]{courseId, secondCourseId}) {
            mvc.perform(post("/api/wishlist/courses/{courseId}", id).with(learner()))
                    .andExpect(status().isCreated());
            Instant savedAt = jdbc.sql("SELECT created_at FROM wishlist WHERE user_id = ? AND course_id = ?")
                    .params(learnerId, id)
                    .query((rs, row) -> rs.getObject(1, LocalDateTime.class).toInstant(ZoneOffset.UTC))
                    .single();
            assertTrue(!savedAt.isBefore(beforeSaving) && !savedAt.isAfter(Instant.now().plusSeconds(1)));
        }
        mvc.perform(get("/api/wishlist").with(learner()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].createdAt").value(endsWith("Z")));
        String promotionPath = createPromotion(25, null, Instant.now().plusSeconds(3600), courseId, secondCourseId)
                .andExpect(status().isCreated()).andReturn().getResponse().getHeader("Location");
        String promotionId = promotionPath.substring(promotionPath.lastIndexOf('/') + 1);

        JavaMailSender unavailableSender = mimeSender();
        doThrow(new MailSendException("Test SMTP failure")).when(unavailableSender).send(any(MimeMessage.class));
        EmailOutboxWorker failingWorker = mailWorker(unavailableSender);
        failingWorker.deliver();
        failingWorker.deliver();
        verify(unavailableSender).send(any(MimeMessage.class));
        assertEquals("PENDING", mailStatus("PROMOTION", promotionId));

        jdbc.sql("UPDATE email_outbox SET available_at = UTC_TIMESTAMP(3) WHERE source_id = ?").param(promotionId).update();
        JavaMailSender sender = mimeSender();
        EmailOutboxWorker worker = mailWorker(sender);
        worker.deliver();
        worker.deliver();
        ArgumentCaptor<MimeMessage> offer = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender).send(offer.capture());
        assertEquals(learnerId + "@example.test", offer.getValue().getAllRecipients()[0].toString());
        offer.getValue().saveChanges();
        String offerText = mimeText(offer.getValue(), "text/plain");
        String offerHtml = mimeText(offer.getValue(), "text/html");
        assertTrue(offerText.contains("Sale price: 262,500 VND"));
        assertTrue(offerText.contains("Sale price: 150,000 VND"));
        assertTrue(offerText.contains("https://learning.example.test/courses/" + courseId));
        assertTrue(offerHtml.contains("25% off"));
        assertTrue(offerHtml.contains("262,500 VND"));
        assertTrue(offerHtml.contains("https://learning.example.test/courses/" + courseId));
        assertTrue(offerHtml.contains("https://learning.example.test/courses/" + secondCourseId));
        assertEquals("Wishlist offer: Test campaign", offer.getValue().getSubject());
        assertEquals("SENT", mailStatus("PROMOTION", promotionId));
    }

    @Test
    void skipsAnOfferThatWasCancelledBeforeDeliveryAndDoesNotQueueScheduledOffers() throws Exception {
        saveCourseBeforePromotion(courseId);
        Instant future = Instant.now().plusSeconds(3600);
        createPromotion(25, future, future.plusSeconds(3600)).andExpect(status().isCreated());
        String promotionPath = createPromotion(20, null, future).andExpect(status().isCreated())
                .andReturn().getResponse().getHeader("Location");
        String promotionId = promotionPath.substring(promotionPath.lastIndexOf('/') + 1);
        jdbc.sql("""
                INSERT INTO email_outbox (id, type, source_id, recipient_id, available_at)
                VALUES (UUID(), 'PROMOTION', ?, ?, UTC_TIMESTAMP(3))
                """).params(promotionId, learnerId).update();
        mvc.perform(delete(promotionPath).with(instructor(instructorId))).andExpect(status().isNoContent());

        JavaMailSender sender = mock(JavaMailSender.class);
        mailWorker(sender).deliver();
        verifyNoInteractions(sender);
        assertEquals("SKIPPED", mailStatus("PROMOTION", promotionId));
        assertEquals(1, jdbc.sql("SELECT COUNT(*) FROM email_outbox WHERE recipient_id = ?")
                .param(learnerId).query(Integer.class).single());
    }

    private void saveCourseBeforePromotion(String id) {
        jdbc.sql("""
                INSERT INTO wishlist (id, user_id, course_id, created_at)
                VALUES (UUID(), ?, ?, UTC_TIMESTAMP(6) - INTERVAL 1 MINUTE)
                """).params(learnerId, id).update();
    }

    private static JavaMailSender mimeSender() {
        JavaMailSender sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenAnswer(call -> new MimeMessage(Session.getInstance(new Properties())));
        return sender;
    }

    private static String mimeText(Part part, String type) throws Exception {
        if (part.isMimeType(type)) return (String) part.getContent();
        if (!part.isMimeType("multipart/*")) return "";
        Multipart multipart = (Multipart) part.getContent();
        for (int i = 0; i < multipart.getCount(); i++) {
            String text = mimeText(multipart.getBodyPart(i), type);
            if (!text.isEmpty()) return text;
        }
        return "";
    }

    private EmailOutboxWorker mailWorker(JavaMailSender sender) {
        return new EmailOutboxWorker(outbox, invoices, sender, "learning@example.test", URI.create("https://learning.example.test"));
    }

    private String mailStatus(String type, String eventId) {
        return jdbc.sql("SELECT status FROM email_outbox WHERE type = ? AND source_id = ? AND recipient_id = ?")
                .params(type, eventId, learnerId).query(String.class).single();
    }

    private String promotionsPath() {
        return "/api/instructor/promotions";
    }

    private ResultActions createPromotion(int percent, Instant startsAt, Instant endsAt) throws Exception {
        return createPromotion(percent, startsAt, endsAt, courseId);
    }

    private ResultActions createPromotion(int percent, Instant startsAt, Instant endsAt, String... courseIds) throws Exception {
        return mvc.perform(post(promotionsPath()).with(instructor(instructorId))
                .contentType(MediaType.APPLICATION_JSON).content(promotionBody(percent, startsAt, endsAt, courseIds)));
    }

    private String promotionBody(int percent, Instant startsAt, Instant endsAt) {
        return promotionBody(percent, startsAt, endsAt, courseId);
    }

    private static String promotionBody(int percent, Instant startsAt, Instant endsAt, String... courseIds) {
        String start = startsAt == null ? "null" : "\"" + startsAt + "\"";
        return """
                {"name":"Test campaign","courseIds":["%s"],"discountPercent":%d,"startsAt":%s,"endsAt":"%s"}
                """.formatted(String.join("\",\"", courseIds), percent, start, endsAt);
    }

    private static RequestPostProcessor instructor(String userId) {
        return jwt().jwt(token -> token.subject(userId).claim("role", "INSTRUCTOR"))
                .authorities(new SimpleGrantedAuthority("ROLE_INSTRUCTOR"));
    }

    private ResultActions createPayment(String requestedCourseId) throws Exception {
        return mvc.perform(post(SIMULATION + "/create-payment").with(learner())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"courseId\":\"%s\"}".formatted(requestedCourseId)));
    }

    private void assertNoPayments() {
        assertEquals(0, jdbc.sql("SELECT COUNT(*) FROM payments WHERE userId = ?")
                .param(learnerId).query(Integer.class).single());
    }

    private RequestPostProcessor learner() {
        return jwt().jwt(token -> token.subject(learnerId).claim("role", "LEARNER"))
                .authorities(new SimpleGrantedAuthority("ROLE_LEARNER"));
    }
}
