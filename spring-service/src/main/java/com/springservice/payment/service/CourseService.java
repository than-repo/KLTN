package com.springservice.payment.service;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.springservice.payment.entity.PaymentStatus;
import com.springservice.payment.exception.CourseNotFoundException;
import com.springservice.payment.exception.CourseUnavailableException;
import com.springservice.payment.repository.CheckoutCourseRepository;
import com.springservice.payment.repository.CheckoutCourseRepository.CoursePriceRow;
import com.springservice.payment.repository.PaymentRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CourseService {

    private final PaymentRepository paymentRepository;
    private final CheckoutCourseRepository checkoutCourseRepository;

    public record CoursePrice(String id, BigDecimal price, String currency) {}

    public CoursePrice getCoursePrice(String courseId) {
        CoursePriceRow course = checkoutCourseRepository.findPublishedPrice(courseId)
                .orElseThrow(() -> new CourseNotFoundException(courseId));
        if (!courseId.equals(course.id())) {
            throw new CourseUnavailableException(courseId, "Course ID mismatch");
        }
        if (course.price() == null || course.price().signum() <= 0) {
            throw new CourseUnavailableException(courseId, "Invalid course price");
        }

        BigDecimal price = course.price();
        if (course.discountPercent() != null && price.stripTrailingZeros().scale() <= 0) {
            price = CoursePricing.discountedVnd(price, course.discountPercent());
        }
        return new CoursePrice(course.id(), price, "VND");
    }

    public boolean hasActivePaymentForCourse(String userId, String courseId) {
        return paymentRepository
                .findFirstByUserIdAndCourseIdAndIsActiveTrueAndDeletedAtIsNullAndStatusInOrderByCreatedAtDesc(
                        userId, courseId, List.of(PaymentStatus.PENDING, PaymentStatus.PAID))
                .isPresent();
    }
}
