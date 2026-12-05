package com.springservice.payment.controller;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.persistence.autoconfigure.EntityScan;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.springservice.payment.dto.CreateSepayPaymentRequest;
import com.springservice.payment.dto.CreateSepayPaymentResponse;
import com.springservice.payment.dto.CreateSimulationPaymentRequest;
import com.springservice.payment.dto.GetPaymentsResponse;
import com.springservice.payment.dto.SepayCheckoutForm;
import com.springservice.payment.dto.SepayIpnRequest;
import com.springservice.payment.dto.SepayIpnResponse;
import com.springservice.payment.dto.SepayPendingPaymentResponse;
import com.springservice.payment.dto.SepayReturnQuery;
import com.springservice.payment.dto.SepayReturnResponse;
import com.springservice.payment.dto.SimulationPaymentResponse;
import com.springservice.payment.entity.Enrollment;
import com.springservice.payment.entity.Payment;
import com.springservice.payment.entity.PaymentMethod;
import com.springservice.payment.entity.PaymentStatus;
import com.springservice.payment.client.CourseClient;
import com.springservice.payment.repository.PaymentRepository;
import com.springservice.wishlist.repository.WishlistRepository;
import com.springservice.payment.service.CourseService;
import com.springservice.payment.service.EnrollmentService;
import com.springservice.payment.service.PaymentService;
import com.springservice.payment.service.SepayGatewayClient;
import com.springservice.payment.service.SepayService;

import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql(scripts = {"/checkout-users.sql", "/db/migration/V3__add_checkout_idempotency.sql"},
        executionPhase = Sql.ExecutionPhase.BEFORE_TEST_CLASS)
@EnableAutoConfiguration(exclude = {
        org.springframework.cloud.client.discovery.simple.SimpleDiscoveryClientAutoConfiguration.class,
        org.springframework.cloud.openfeign.FeignAutoConfiguration.class,
        org.springframework.cloud.openfeign.loadbalancer.FeignLoadBalancerAutoConfiguration.class,
        org.springframework.cloud.autoconfigure.LifecycleMvcEndpointAutoConfiguration.class,
        org.springframework.cloud.autoconfigure.RefreshAutoConfiguration.class,
        org.springframework.cloud.configuration.CompatibilityVerifierAutoConfiguration.class
})
@Import({PaymentControllerTest.TestConfig.class,
        com.springservice.security.config.SecurityConfig.class,
        com.springservice.security.jwt.JwtAuthenticationConverter.class})
@ComponentScan(basePackages = "com.springservice.payment")
@EntityScan(basePackages = "com.springservice.payment.entity")
@EnableJpaRepositories(basePackages = "com.springservice.payment.repository")
class PaymentControllerTest {

    @Configuration
    static class TestConfig {
        private static final Jwt TEST_JWT = Jwt.withTokenValue("test-token")
                .header("alg", "RS256")
                .claim("sub", "user-123")
                .claim("role", "LEARNER")
                .build();

        @Bean
        JwtDecoder jwtDecoder() {
            return token -> {
                if ("test-token".equals(token)) {
                    return TEST_JWT;
                }
                throw new org.springframework.security.oauth2.jwt.BadJwtException("Invalid token");
            };
        }

        @Bean
        @Primary
        CourseClient courseClient() {
            return org.mockito.Mockito.mock(CourseClient.class);
        }

        @Bean
        @Primary
        WishlistRepository wishlistRepository() {
            return org.mockito.Mockito.mock(WishlistRepository.class);
        }
    }


    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private PaymentRepository paymentRepository;

    private ObjectMapper objectMapper = new ObjectMapper();

    @MockitoBean
    private PaymentService paymentService;

    @MockitoBean
    private CourseClient courseClient;

    private JwtRequestPostProcessor learnerJwt() {
        return jwt().jwt(TestConfig.TEST_JWT).authorities(new SimpleGrantedAuthority("ROLE_LEARNER"));
    }

    @Test
    @Transactional
    void historyScopesRowsByRoleAndReadsPayos() throws Exception {
        String payerId = "history-payer";
        String otherPayerId = "history-other-payer";
        int total = Math.toIntExact(paymentRepository.count()) + 2;
        var payos = new Payment(payerId, "course-456", 100000, PaymentMethod.PAYOS, "PAYOS", "PAYOS_HISTORY");
        var other = new Payment(otherPayerId, "course-456", 200000, PaymentMethod.VNPAY, "VNPAY", "VNPAY_HISTORY");
        entityManager.persist(payos);
        entityManager.persist(other);
        entityManager.flush();
        entityManager.clear();

        PaymentService realService = new PaymentService(paymentRepository, mock(SepayService.class),
                mock(SepayGatewayClient.class), mock(CourseService.class), mock(EnrollmentService.class));
        when(paymentService.getLearnerPayments(any(), any()))
                .thenAnswer(call -> realService.getLearnerPayments(call.getArgument(0), call.getArgument(1)));
        when(paymentService.getAdminPayments(any()))
                .thenAnswer(call -> realService.getAdminPayments(call.getArgument(0)));

        mockMvc.perform(get("/api/payments/me").param("userId", otherPayerId)
                        .with(jwt().jwt(token -> token.subject(payerId))
                                .authorities(new SimpleGrantedAuthority("ROLE_LEARNER"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meta.total").value(1))
                .andExpect(jsonPath("$.data[0].id").value(payos.getId()))
                .andExpect(jsonPath("$.data[0].paymentMethod").value("PAYOS"))
                .andExpect(jsonPath("$.data[0].userId").doesNotExist())
                .andExpect(jsonPath("$.data[0].userFullName").doesNotExist());

        mockMvc.perform(get("/api/payments/admin").with(learnerJwt()))
                .andExpect(status().isForbidden());
        mockMvc.perform(head("/api/payments/admin").with(learnerJwt()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/payments/admin"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/payments/admin").param("limit", "50")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meta.total").value(total))
                .andExpect(jsonPath("$.data[*].userId",
                        org.hamcrest.Matchers.hasItems(payerId, otherPayerId)))
                .andExpect(jsonPath("$.data[*].userFullName",
                        org.hamcrest.Matchers.hasItems("First Learner", "Second Learner")));

        mockMvc.perform(get("/api/payments/admin").param("limit", "1").param("page", "2")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.meta.totalPages").value(total))
                .andExpect(jsonPath("$.meta.hasPreviousPage").value(true));
    }

    @Test
    void retriesReplayTheOriginalPaymentAndRejectReuseForAnotherCourse() throws Exception {
        String courseId = UUID.randomUUID().toString();
        wireRealSimulationCreation(courseId, null, null);
        String key = UUID.randomUUID().toString();

        var first = submitSimulation(courseId, key);
        var retry = submitSimulation(courseId, key);
        var mismatched = submitSimulation(UUID.randomUUID().toString(), key);

        assertEquals(200, first.getStatus());
        assertEquals(200, retry.getStatus());
        assertEquals(first.getContentAsString(), retry.getContentAsString());
        assertEquals(409, mismatched.getStatus());
        assertEquals(1, numberOfPayments(courseId));
    }

    @Test
    void sepayReplayPreservesThePaymentIdAndSignedForm() throws Exception {
        String courseId = UUID.randomUUID().toString();
        String key = UUID.randomUUID().toString();
        var form = SepayCheckoutForm.of("https://pay-sandbox.sepay.vn/v1/checkout/init",
                java.util.Map.of("order_invoice_number", "PAY_REPLAY", "signature", "test-signature"));
        when(paymentService.createSepayPayment(eq("user-123"), any(CreateSepayPaymentRequest.class)))
                .thenReturn(new CreateSepayPaymentResponse("payment-replay", "PAY_REPLAY", BigDecimal.valueOf(50000), form));

        String originalForm = mockMvc.perform(post("/api/payments/sepay/create-payment")
                        .with(learnerJwt()).header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courseId\":\"" + courseId + "\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();

        String replay = mockMvc.perform(post("/api/payments/sepay/create-payment")
                        .with(learnerJwt()).header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courseId\":\"" + courseId + "\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();

        assertEquals(objectMapper.readTree(originalForm), objectMapper.readTree(replay));
        verify(paymentService, times(1)).createSepayPayment(eq("user-123"), any(CreateSepayPaymentRequest.class));
    }

    @Test
    void simultaneousRequestsWithDifferentKeysCreateOnlyOnePayment() throws Exception {
        String courseId = UUID.randomUUID().toString();
        var firstChecked = new CountDownLatch(1);
        var releaseFirst = new CountDownLatch(1);
        var secondStarted = new CountDownLatch(1);
        wireRealSimulationCreation(courseId, firstChecked, releaseFirst);

        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(() -> submitSimulation(courseId, UUID.randomUUID().toString()).getStatus());
            try {
                assertTrue(firstChecked.await(10, TimeUnit.SECONDS));
                var second = pool.submit(() -> {
                    secondStarted.countDown();
                    return submitSimulation(courseId, UUID.randomUUID().toString()).getStatus();
                });
                assertTrue(secondStarted.await(10, TimeUnit.SECONDS));
                releaseFirst.countDown();

                assertEquals(200, first.get(20, TimeUnit.SECONDS));
                assertEquals(409, second.get(20, TimeUnit.SECONDS));
            } finally {
                releaseFirst.countDown();
            }
        }
        assertEquals(1, numberOfPayments(courseId));
    }

    private void wireRealSimulationCreation(String courseId, CountDownLatch firstChecked, CountDownLatch releaseFirst) {
        CourseService courses = mock(CourseService.class);
        when(courses.getCoursePrice(courseId))
                .thenReturn(new CourseService.CoursePrice(courseId, BigDecimal.valueOf(100000), "VND"));
        when(courses.hasActivePaymentForCourse("user-123", courseId)).thenAnswer(invocation -> {
            boolean exists = paymentRepository
                    .findFirstByUserIdAndCourseIdAndIsActiveTrueAndDeletedAtIsNullAndStatusInOrderByCreatedAtDesc(
                            "user-123", courseId, List.of(PaymentStatus.PENDING, PaymentStatus.PAID)).isPresent();
            if (!exists && firstChecked != null) {
                firstChecked.countDown();
                assertTrue(releaseFirst.await(10, TimeUnit.SECONDS));
            }
            return exists;
        });
        PaymentService realService = new PaymentService(paymentRepository, mock(SepayService.class),
                mock(SepayGatewayClient.class), courses, mock(EnrollmentService.class));
        when(paymentService.createSimulationPayment(eq("user-123"), any(CreateSimulationPaymentRequest.class)))
                .thenAnswer(invocation -> realService.createSimulationPayment("user-123", invocation.getArgument(1)));
    }

    private org.springframework.mock.web.MockHttpServletResponse submitSimulation(String courseId, String key)
            throws Exception {
        return mockMvc.perform(post("/api/payments/simulation/create-payment")
                        .with(learnerJwt()).header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateSimulationPaymentRequest(courseId))))
                .andReturn().getResponse();
    }

    private long numberOfPayments(String courseId) {
        return paymentRepository.findByUserIdOrderByCreatedAtDesc("user-123").stream()
                .filter(payment -> courseId.equals(payment.getCourseId()))
                .count();
    }

    // SePay Payment Creation Tests
    @Test
    void createSepayPayment_Success() throws Exception {
        // Given
        CreateSepayPaymentRequest request = new CreateSepayPaymentRequest();
        request.setCourseId("course-456");

        SepayCheckoutForm checkoutForm = SepayCheckoutForm.builder()
                .actionUrl("https://pay-sandbox.sepay.vn/v1/checkout/init")
                .method("POST")
                .fields(java.util.Map.of(
                        "merchant", "TEST_MERCHANT",
                        "order_amount", "100000",
                        "signature", "test_signature"
                ))
                .build();

        CreateSepayPaymentResponse response = new CreateSepayPaymentResponse(
                "payment-789",
                "PAY1234567890ABCD",
                BigDecimal.valueOf(100000),
                checkoutForm
        );

        when(paymentService.createSepayPayment(eq("user-123"), any(CreateSepayPaymentRequest.class)))
                .thenReturn(response);

        // When/Then
        mockMvc.perform(post("/api/payments/sepay/create-payment")
                        .with(learnerJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentId").value("payment-789"))
                .andExpect(jsonPath("$.txnRef").value("PAY1234567890ABCD"))
                .andExpect(jsonPath("$.amount").value(100000))
                .andExpect(jsonPath("$.checkoutForm.actionUrl").value(containsString("pay-sandbox.sepay.vn")));
    }

    @Test
    void createSepayPayment_Unauthorized() throws Exception {
        // Given
        CreateSepayPaymentRequest request = new CreateSepayPaymentRequest();
        request.setCourseId("course-456");

        // When/Then
        mockMvc.perform(post("/api/payments/sepay/create-payment")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getPendingSepayPayment_ReturnsOwnedLearnerPayment() throws Exception {
        when(paymentService.getPendingSepayPayment("user-123", "course-456"))
                .thenReturn(Optional.of(new SepayPendingPaymentResponse(
                        "payment-789", "PAY1234567890ABCD", BigDecimal.valueOf(100000))));

        mockMvc.perform(get("/api/payments/sepay/pending")
                        .with(learnerJwt())
                        .param("courseId", "course-456"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentId").value("payment-789"))
                .andExpect(jsonPath("$.txnRef").value("PAY1234567890ABCD"));
    }

    @Test
    void replacePendingSepayPaymentRequiresAuthentication() throws Exception {
        mockMvc.perform(post("/api/payments/sepay/payment-789/replace"))
                .andExpect(status().isUnauthorized());
    }

    // Simulation Payment Tests (PRESERVED - Regression)
    @Test
    void createSimulationPayment_Success() throws Exception {
        // Given
        CreateSimulationPaymentRequest request = new CreateSimulationPaymentRequest();
        request.setCourseId("course-456");

        SimulationPaymentResponse response = new SimulationPaymentResponse("pending", null);

        when(paymentService.createSimulationPayment(eq("user-123"), any(CreateSimulationPaymentRequest.class)))
                .thenReturn(response);

        // When/Then
        mockMvc.perform(post("/api/payments/simulation/create-payment")
                        .with(learnerJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("pending"));
    }

    @Test
    @Transactional
    void paymentEntityPersistsWithCamelCaseDatabaseColumns() {
        Payment payment = new Payment(
                "user-123",
                "course-456",
                100000,
                PaymentMethod.SIMULATION,
                "SIMULATION",
                "SIM_TEST_CAMEL_CASE_COLUMNS");

        entityManager.persist(payment);
        entityManager.flush();
        entityManager.clear();

        Payment persistedPayment = entityManager.find(Payment.class, payment.getId());

        org.junit.jupiter.api.Assertions.assertNotNull(persistedPayment);
        org.junit.jupiter.api.Assertions.assertEquals("course-456", persistedPayment.getCourseId());
        org.junit.jupiter.api.Assertions.assertNotNull(persistedPayment.getCreatedAt());
        org.junit.jupiter.api.Assertions.assertNotNull(persistedPayment.getUpdatedAt());
    }

    @Test
    @Transactional
    void duplicateActivePaymentLookupReturnsOneMatchingPayment() {
        Payment first = new Payment(
                "duplicate-user",
                "duplicate-course",
                100000,
                PaymentMethod.SIMULATION,
                "SIMULATION",
                "SIM_DUPLICATE_1");
        Payment second = new Payment(
                "duplicate-user",
                "duplicate-course",
                100000,
                PaymentMethod.SIMULATION,
                "SIMULATION",
                "SIM_DUPLICATE_2");
        Payment failed = new Payment(
                "duplicate-user",
                "duplicate-course",
                100000,
                PaymentMethod.SIMULATION,
                "SIMULATION",
                "SIM_DUPLICATE_3");
        failed.setStatus(PaymentStatus.FAILED);

        entityManager.persist(first);
        entityManager.persist(second);
        entityManager.persist(failed);
        entityManager.flush();

        java.util.Optional<Payment> activePayment = paymentRepository
                .findFirstByUserIdAndCourseIdAndIsActiveTrueAndDeletedAtIsNullAndStatusInOrderByCreatedAtDesc(
                        "duplicate-user",
                        "duplicate-course",
                        List.of(PaymentStatus.PENDING, PaymentStatus.PAID));

        org.junit.jupiter.api.Assertions.assertTrue(activePayment.isPresent());
        org.junit.jupiter.api.Assertions.assertEquals(PaymentStatus.PENDING, activePayment.get().getStatus());
    }

    @Test
    @Transactional
    void enrollmentEntityPersistsWithCamelCaseDatabaseColumns() {
        Enrollment enrollment = new Enrollment(
                "user-123",
                "course-456",
                "payment-789",
                java.time.LocalDateTime.now());
        enrollment.setId("enrollment-123");

        entityManager.persist(enrollment);
        entityManager.flush();
        entityManager.clear();

        Enrollment persistedEnrollment = entityManager.find(Enrollment.class, enrollment.getId());

        org.junit.jupiter.api.Assertions.assertNotNull(persistedEnrollment);
        org.junit.jupiter.api.Assertions.assertEquals("user-123", persistedEnrollment.getUserId());
        org.junit.jupiter.api.Assertions.assertEquals("course-456", persistedEnrollment.getCourseId());
        org.junit.jupiter.api.Assertions.assertEquals("payment-789", persistedEnrollment.getPaymentId());
        org.junit.jupiter.api.Assertions.assertNotNull(persistedEnrollment.getCreatedAt());
        org.junit.jupiter.api.Assertions.assertNotNull(persistedEnrollment.getUpdatedAt());
    }

    @Test
    void confirmSimulationPayment_Success() throws Exception {
        // Given
        String paymentId = "payment-789";

        SimulationPaymentResponse response = new SimulationPaymentResponse("success", null);

        when(paymentService.confirmSimulationPayment(eq("user-123"), eq(paymentId)))
                .thenReturn(response);

        // When/Then
        mockMvc.perform(post("/api/payments/simulation/{paymentId}/confirm", paymentId)
                        .with(learnerJwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("success"));
    }

    @Test
    void failSimulationPayment_Success() throws Exception {
        // Given
        String paymentId = "payment-789";

        SimulationPaymentResponse response = new SimulationPaymentResponse("failed", null);

        when(paymentService.failSimulationPayment(eq("user-123"), eq(paymentId)))
                .thenReturn(response);

        // When/Then
        mockMvc.perform(post("/api/payments/simulation/{paymentId}/fail", paymentId)
                        .with(learnerJwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("failed"));
    }

    // SePay Return URL Tests
    @Test
    void handleSepayReturn_Success() throws Exception {
        // Given
        SepayReturnResponse response = new SepayReturnResponse("success", null);

        when(paymentService.handleSepayReturn(any(SepayReturnQuery.class)))
                .thenReturn(response);

        // When/Then
        mockMvc.perform(get("/api/payments/sepay/return")
                        .param("order_invoice_number", "PAY1234567890ABCD"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("success"));
    }

    @Test
    void bindsSePayInvoiceFromBrowserReturnQuery() throws Exception {
        when(paymentService.handleSepayReturn(argThat(query ->
                query != null && "PAY_RETURN".equals(query.getOrderInvoiceNumber()))))
                .thenReturn(new SepayReturnResponse("pending", null));

        mockMvc.perform(get("/api/payments/sepay/return")
                        .param("payment_ref", "PAY_RETURN")
                        .param("order_invoice_number", "SEPAY-INVOICE")
                        .param("order_id", "SEPAY-OTHER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("pending"));
    }

    @Test
    void handleSepayReturn_AlreadyPaid() throws Exception {
        // Given
        SepayReturnResponse response = new SepayReturnResponse("already_paid", null);

        when(paymentService.handleSepayReturn(any(SepayReturnQuery.class)))
                .thenReturn(response);

        // When/Then
        mockMvc.perform(get("/api/payments/sepay/return")
                        .param("order_invoice_number", "PAY1234567890ABCD"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("already_paid"));
    }

    // SePay IPN Tests
    @Test
    void handleSepayIpn_Success() throws Exception {
        // Given
        SepayIpnResponse response = SepayIpnResponse.success();

        when(paymentService.handleSepayIpn(eq("valid_secret"), any(SepayIpnRequest.class)))
                .thenReturn(response);

        // When/Then
        mockMvc.perform(post("/api/payments/sepay/ipn")
                        .header("X-Secret-Key", "valid_secret")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "notification_type": "ORDER_PAID",
                                    "order": {
                                        "order_invoice_number": "PAY1234567890ABCD",
                                        "order_status": "CAPTURED",
                                        "order_amount": 100000,
                                        "order_currency": "VND"
                                    },
                                    "transaction": {
                                        "transaction_id": "TRX789012",
                                        "transaction_status": "APPROVED",
                                        "transaction_type": "PAYMENT",
                                        "transaction_amount": 100000,
                                        "transaction_currency": "VND",
                                        "payment_method": "BANK_TRANSFER"
                                    }
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("SUCCESS"));
    }

    @Test
    void handleSepayIpn_InvalidSecret() throws Exception {
        // Given
        SepayIpnResponse response = SepayIpnResponse.invalidSignature();

        when(paymentService.handleSepayIpn(eq("invalid_secret"), any(SepayIpnRequest.class)))
                .thenReturn(response);

        // When/Then
        mockMvc.perform(post("/api/payments/sepay/ipn")
                        .header("X-Secret-Key", "invalid_secret")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "notification_type": "ORDER_PAID",
                                    "order": {"order_invoice_number": "PAY1234567890ABCD"}
                                }
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_SIGNATURE"));
    }

    @Test
    void handleSepayIpn_MissingSecret() throws Exception {
        when(paymentService.handleSepayIpn(isNull(), any(SepayIpnRequest.class)))
                .thenReturn(SepayIpnResponse.invalidSignature());
        mockMvc.perform(post("/api/payments/sepay/ipn")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "notification_type": "ORDER_PAID",
                                    "order": {"order_invoice_number": "PAY1234567890ABCD"}
                                }
                                """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void handleSepayIpn_OrderNotFound() throws Exception {
        // Given
        SepayIpnResponse response = SepayIpnResponse.orderNotFound();

        when(paymentService.handleSepayIpn(eq("valid_secret"), any(SepayIpnRequest.class)))
                .thenReturn(response);

        // When/Then
        mockMvc.perform(post("/api/payments/sepay/ipn")
                        .header("X-Secret-Key", "valid_secret")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "notification_type": "ORDER_PAID",
                                    "order": {"order_invoice_number": "NONEXISTENT"}
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_FOUND"));
    }

    @Test
    void handleSepayIpn_AmountMismatch() throws Exception {
        // Given
        SepayIpnResponse response = SepayIpnResponse.amountMismatch();

        when(paymentService.handleSepayIpn(eq("valid_secret"), any(SepayIpnRequest.class)))
                .thenReturn(response);

        // When/Then
        mockMvc.perform(post("/api/payments/sepay/ipn")
                        .header("X-Secret-Key", "valid_secret")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "notification_type": "ORDER_PAID",
                                    "order": {
                                        "order_invoice_number": "PAY1234567890ABCD",
                                        "order_amount": 99999
                                    }
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("AMOUNT_MISMATCH"));
    }

    // Payment History Tests (PRESERVED - Regression)
    @Test
    void getLearnerPayments_Success() throws Exception {
        // Given
        GetPaymentsResponse mockResponse = new GetPaymentsResponse(
                Collections.emptyList(),
                new GetPaymentsResponse.PaginationMeta(1, 10, 0, 0, false, false)
        );

        when(paymentService.getLearnerPayments(eq("user-123"), any()))
                .thenReturn(mockResponse);

        // When/Then
        mockMvc.perform(get("/api/payments/me")
                        .with(learnerJwt())
                        .param("page", "1")
                        .param("limit", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meta.page").value(1))
                .andExpect(jsonPath("$.meta.limit").value(10));
    }

    @Test
    void getLearnerPayments_WithCustomPagination() throws Exception {
        // Given
        GetPaymentsResponse mockResponse = new GetPaymentsResponse(
                Collections.emptyList(),
                new GetPaymentsResponse.PaginationMeta(2, 20, 50, 3, true, true)
        );

        when(paymentService.getLearnerPayments(eq("user-123"), any()))
                .thenReturn(mockResponse);

        // When/Then
        mockMvc.perform(get("/api/payments/me")
                        .with(learnerJwt())
                        .param("page", "2")
                        .param("limit", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meta.page").value(2))
                .andExpect(jsonPath("$.meta.limit").value(20));
    }

    @Test
    void getLearnerPayments_Unauthorized() throws Exception {
        // When/Then
        mockMvc.perform(get("/api/payments/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createSepayPayment_InvalidCourseId_Returns400() throws Exception {
        // Given
        CreateSepayPaymentRequest request = new CreateSepayPaymentRequest();
        request.setCourseId("invalid-course-id"); // Not a valid UUID format

        when(paymentService.createSepayPayment(eq("user-123"), any(CreateSepayPaymentRequest.class)))
                .thenThrow(new IllegalArgumentException("Invalid course ID"));

        // When/Then
        mockMvc.perform(post("/api/payments/sepay/create-payment")
                        .with(learnerJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void confirmSimulationPayment_InvalidState_Returns400() throws Exception {
        // Given
        String paymentId = "payment-789";

        when(paymentService.confirmSimulationPayment(eq("user-123"), eq(paymentId)))
                .thenThrow(new com.springservice.payment.exception.InvalidPaymentStateException("Payment cannot be confirmed"));

        // When/Then
        mockMvc.perform(post("/api/payments/simulation/{paymentId}/confirm", paymentId)
                        .with(learnerJwt()))
                .andExpect(status().isBadRequest());
    }
}
