package com.springservice.payment.service;

import com.springservice.notification.EmailOutboxRepository;

import java.math.BigDecimal;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.springservice.payment.dto.CreateSimulationPaymentRequest;
import com.springservice.payment.entity.Payment;
import com.springservice.payment.entity.PaymentMethod;
import com.springservice.payment.entity.PaymentStatus;
import com.springservice.payment.exception.CourseUnavailableException;
import com.springservice.payment.exception.InvalidPaymentStateException;
import com.springservice.payment.exception.PaymentNotFoundException;
import com.springservice.payment.repository.PaymentRepository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class PaymentServiceSimulationTest {

    private static final String USER_ID = "user-123";
    private static final String COURSE_ID = "4d03eaa9-ace3-4ce5-93a0-fa9930117df1";

    private PaymentRepository paymentRepository;
    private CourseService courseService;
    private EnrollmentService enrollmentService;
    private PaymentService paymentService;

    @BeforeEach
    void setUp() {
        paymentRepository = mock(PaymentRepository.class);
        courseService = mock(CourseService.class);
        enrollmentService = mock(EnrollmentService.class);
        paymentService = new PaymentService(
                paymentRepository,
                mock(SepayService.class),
                mock(SepayGatewayClient.class),
                courseService,
                enrollmentService,
                new PaymentSettlementService(paymentRepository, mock(EmailOutboxRepository.class),
                        mock(com.springservice.payment.invoice.InvoiceRepository.class)));
    }

    @Test
    void publishedCourseCreatesPendingSimulationPayment() {
        CreateSimulationPaymentRequest request = new CreateSimulationPaymentRequest(COURSE_ID);
        when(courseService.getCoursePrice(COURSE_ID))
                .thenReturn(new CourseService.CoursePrice(COURSE_ID, BigDecimal.valueOf(100000), "VND"));
        when(courseService.hasActivePaymentForCourse(USER_ID, COURSE_ID)).thenReturn(false);
        when(paymentRepository.save(any(Payment.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        var response = paymentService.createSimulationPayment(USER_ID, request);

        assertEquals("pending", response.getStatus());
        verify(paymentRepository).save(any(Payment.class));
    }

    @Test
    void duplicateActivePaymentIsRejected() {
        CreateSimulationPaymentRequest request = new CreateSimulationPaymentRequest(COURSE_ID);
        when(courseService.getCoursePrice(COURSE_ID))
                .thenReturn(new CourseService.CoursePrice(COURSE_ID, BigDecimal.valueOf(100000), "VND"));
        when(courseService.hasActivePaymentForCourse(USER_ID, COURSE_ID)).thenReturn(true);

        assertThrows(IllegalStateException.class,
                () -> paymentService.createSimulationPayment(USER_ID, request));
        verify(paymentRepository, never()).save(any(Payment.class));
    }

    @Test
    void checkoutRecoversPendingSimulationAfterReload() {
        Payment pending = simulationPayment(PaymentStatus.PENDING);
        when(paymentRepository.findFirstByUserIdAndCourseIdAndIsActiveTrueAndDeletedAtIsNullAndStatusInOrderByCreatedAtDesc(
                USER_ID, COURSE_ID, List.of(PaymentStatus.PENDING))).thenReturn(Optional.of(pending));

        var recovered = paymentService.getActiveCheckoutPayment(USER_ID, COURSE_ID).orElseThrow();

        assertEquals(pending.getId(), recovered.getId());
        assertEquals(PaymentMethod.SIMULATION, recovered.getPaymentMethod());
        assertEquals(PaymentStatus.PENDING, recovered.getStatus());
    }

    @Test
    void checkoutReportsPaidPaymentAndUsesItToRestoreMissingCourseAccess() {
        Payment paid = simulationPayment(PaymentStatus.PAID);
        var paidAt = LocalDateTime.of(2026, 12, 2, 10, 30);
        paid.setPaidAt(paidAt);
        when(paymentRepository.findFirstByUserIdAndCourseIdAndIsActiveTrueAndDeletedAtIsNullAndStatusInOrderByCreatedAtDesc(
                USER_ID, COURSE_ID, List.of(PaymentStatus.PAID))).thenReturn(Optional.of(paid));

        var recovered = paymentService.getActiveCheckoutPayment(USER_ID, COURSE_ID).orElseThrow();
        paymentService.recoverCheckoutEnrollment(USER_ID, COURSE_ID);

        assertEquals(PaymentStatus.PAID, recovered.getStatus());
        verify(enrollmentService).restoreMissingEnrollmentForPayment(paid, paidAt);
        verify(paymentRepository, never())
                .findFirstByUserIdAndCourseIdAndIsActiveTrueAndDeletedAtIsNullAndStatusInOrderByCreatedAtDesc(
                        USER_ID, COURSE_ID, List.of(PaymentStatus.PENDING));
    }

    @Test
    void pendingPaymentCannotRestoreCourseAccess() {
        assertThrows(PaymentNotFoundException.class,
                () -> paymentService.recoverCheckoutEnrollment(USER_ID, COURSE_ID));
        verify(enrollmentService, never()).restoreMissingEnrollmentForPayment(any(), any());
    }

    @Test
    void concurrentFailureCannotBeOverwrittenBySimulationConfirmation() {
        Payment pending = simulationPayment(PaymentStatus.PENDING);
        Payment failed = simulationPayment(PaymentStatus.FAILED);
        when(paymentRepository.findByIdAndUserIdAndPaymentMethodAndProvider(
                pending.getId(), USER_ID, PaymentMethod.SIMULATION, "SIMULATION"))
                .thenReturn(Optional.of(pending)).thenReturn(Optional.of(failed));

        assertThrows(InvalidPaymentStateException.class,
                () -> paymentService.confirmSimulationPayment(USER_ID, pending.getId()));
        verify(paymentRepository).settlePaymentIfPending(eq(pending.getId()), eq(PaymentStatus.PAID),
                any(), any(), any(), eq(true), eq(PaymentStatus.PENDING));
        verify(enrollmentService, never()).activateEnrollmentForPayment(any(), any());
    }

    private Payment simulationPayment(PaymentStatus status) {
        var payment = new Payment(USER_ID, COURSE_ID, 100000, PaymentMethod.SIMULATION, "SIMULATION", "SIM-1");
        payment.setId("payment-123");
        payment.setStatus(status);
        return payment;
    }

    @Test
    void unpublishedCourseIsRejectedBeforePaymentCreation() {
        CreateSimulationPaymentRequest request = new CreateSimulationPaymentRequest(COURSE_ID);
        when(courseService.getCoursePrice(COURSE_ID))
                .thenThrow(new CourseUnavailableException(COURSE_ID, "Course is not published"));

        assertThrows(CourseUnavailableException.class,
                () -> paymentService.createSimulationPayment(USER_ID, request));
        verify(paymentRepository, never()).save(any(Payment.class));
    }
}
