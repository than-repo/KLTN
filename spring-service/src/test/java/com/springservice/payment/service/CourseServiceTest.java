package com.springservice.payment.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.springservice.payment.entity.Payment;
import com.springservice.payment.entity.PaymentMethod;
import com.springservice.payment.entity.PaymentStatus;
import com.springservice.payment.exception.CourseNotFoundException;
import com.springservice.payment.exception.CourseUnavailableException;
import com.springservice.payment.repository.CheckoutCourseRepository;
import com.springservice.payment.repository.CheckoutCourseRepository.CoursePriceRow;
import com.springservice.payment.repository.PaymentRepository;

class CourseServiceTest {

    private static final String COURSE_ID = "4d03eaa9-ace3-4ce5-93a0-fa9930117df1";

    private PaymentRepository paymentRepository;
    private CheckoutCourseRepository checkoutCourseRepository;
    private CourseService courseService;

    @BeforeEach
    void setUp() {
        paymentRepository = mock(PaymentRepository.class);
        checkoutCourseRepository = mock(CheckoutCourseRepository.class);
        courseService = new CourseService(paymentRepository, checkoutCourseRepository);
    }

    @Test
    void returnsExactBasePriceFromTheRepository() {
        BigDecimal price = new BigDecimal("100000.00");
        when(checkoutCourseRepository.findPublishedPrice(COURSE_ID))
                .thenReturn(Optional.of(new CoursePriceRow(COURSE_ID, price, null)));

        assertEquals(new CourseService.CoursePrice(COURSE_ID, price, "VND"),
                courseService.getCoursePrice(COURSE_ID));
    }

    @Test
    void appliesThePercentageAndRoundsDownToWholeVnd() {
        when(checkoutCourseRepository.findPublishedPrice(COURSE_ID))
                .thenReturn(Optional.of(new CoursePriceRow(COURSE_ID, new BigDecimal("100001.00"), 25)));

        assertEquals(BigDecimal.valueOf(75000), courseService.getCoursePrice(COURSE_ID).price());
    }

    @Test
    void missingPublicCourseIsHandledAsNotFound() {
        when(checkoutCourseRepository.findPublishedPrice(COURSE_ID)).thenReturn(Optional.empty());

        assertThrows(CourseNotFoundException.class, () -> courseService.getCoursePrice(COURSE_ID));
    }

    @Test
    void keepsTheExactCourseIdCheckForCaseInsensitiveDatabaseLookups() {
        when(checkoutCourseRepository.findPublishedPrice(COURSE_ID))
                .thenReturn(Optional.of(new CoursePriceRow(COURSE_ID.toUpperCase(java.util.Locale.ROOT),
                        BigDecimal.valueOf(100000), null)));

        assertThrows(CourseUnavailableException.class, () -> courseService.getCoursePrice(COURSE_ID));
    }

    @Test
    void rejectsMissingAndNonPositivePrices() {
        for (BigDecimal price : new BigDecimal[]{null, BigDecimal.ZERO, BigDecimal.valueOf(-1)}) {
            when(checkoutCourseRepository.findPublishedPrice(COURSE_ID))
                    .thenReturn(Optional.of(new CoursePriceRow(COURSE_ID, price, null)));

            assertThrows(CourseUnavailableException.class, () -> courseService.getCoursePrice(COURSE_ID));
        }
    }

    @Test
    void activePaymentCheckSearchesOnlyPendingOrPaidRecords() {
        Payment payment = new Payment("user-123", COURSE_ID, 100000, PaymentMethod.SIMULATION,
                "SIMULATION", "SIM_TEST");
        when(paymentRepository
                .findFirstByUserIdAndCourseIdAndIsActiveTrueAndDeletedAtIsNullAndStatusInOrderByCreatedAtDesc(
                        "user-123", COURSE_ID, List.of(PaymentStatus.PENDING, PaymentStatus.PAID)))
                .thenReturn(Optional.of(payment));

        assertTrue(courseService.hasActivePaymentForCourse("user-123", COURSE_ID));
        verify(paymentRepository)
                .findFirstByUserIdAndCourseIdAndIsActiveTrueAndDeletedAtIsNullAndStatusInOrderByCreatedAtDesc(
                        "user-123", COURSE_ID, List.of(PaymentStatus.PENDING, PaymentStatus.PAID));
    }
}
