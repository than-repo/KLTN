package com.springservice.payment.service;

import java.math.BigDecimal;
import java.util.HashSet;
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

    public record CoursePrice(String id, BigDecimal price, String currency, BigDecimal originalPrice) {
        public CoursePrice(String id, BigDecimal price, String currency) {
            this(id, price, currency, price);
        }
    }
    public record CourseOffer(String courseId, BigDecimal originalPrice, BigDecimal salePrice, int discountPercent) {}

    public CoursePrice getCoursePrice(String courseId) {
        CoursePriceRow course = checkoutCourseRepository.findPublishedPrice(courseId)
                .orElseThrow(() -> new CourseNotFoundException(courseId));
        if (!courseId.equals(course.id())) {
            throw new CourseUnavailableException(courseId, "Course ID mismatch");
        }
        if (course.price() == null || course.price().signum() <= 0) {
            throw new CourseUnavailableException(courseId, "Invalid course price");
        }

        return new CoursePrice(course.id(), effectivePrice(course), "VND", course.price());
    }

    public List<CourseOffer> getPublishedOffers(List<String> courseIds) {
        var requested = new HashSet<>(courseIds);
        return checkoutCourseRepository.findPublishedPrices(courseIds).stream()
                .filter(course -> requested.contains(course.id()) && hasDiscount(course))
                .map(CourseService::toOffer)
                .toList();
    }

    public List<CourseOffer> getFeaturedOffers(int limit, int offset) {
        return checkoutCourseRepository.findActiveOffers(limit, offset).stream()
                .filter(CourseService::hasDiscount)
                .map(CourseService::toOffer)
                .toList();
    }

    private static CourseOffer toOffer(CoursePriceRow course) {
        return new CourseOffer(course.id(), course.price(), effectivePrice(course), course.discountPercent());
    }

    private static BigDecimal effectivePrice(CoursePriceRow course) {
        return hasDiscount(course)
                ? CoursePricing.discountedVnd(course.price(), course.discountPercent())
                : course.price();
    }

    private static boolean hasDiscount(CoursePriceRow course) {
        return course.discountPercent() != null && course.price() != null
                && course.price().compareTo(BigDecimal.ONE) > 0 && course.price().stripTrailingZeros().scale() <= 0;
    }

    public boolean hasActivePaymentForCourse(String userId, String courseId) {
        return paymentRepository
                .findFirstByUserIdAndCourseIdAndIsActiveTrueAndDeletedAtIsNullAndStatusInOrderByCreatedAtDesc(
                        userId, courseId, List.of(PaymentStatus.PENDING, PaymentStatus.PAID))
                .isPresent();
    }
}
