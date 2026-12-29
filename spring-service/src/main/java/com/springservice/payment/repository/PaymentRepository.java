package com.springservice.payment.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import com.springservice.payment.entity.Payment;
import com.springservice.payment.entity.PaymentMethod;
import com.springservice.payment.entity.PaymentStatus;

public interface PaymentRepository extends JpaRepository<Payment, String> {

    @Query(value = "SELECT id FROM payments WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<String> lockForEnrollment(@Param("id") String id);

    Optional<Payment> findByTxnRef(String txnRef);

    Optional<Payment> findByIdAndUserIdAndPaymentMethodAndProvider(String id, String userId, PaymentMethod paymentMethod, String provider);

    List<Payment> findByUserIdOrderByCreatedAtDesc(String userId);

    Page<Payment> findByUserId(String userId, Pageable pageable);

    @Query(value = "SELECT id AS `userId`, fullName AS `fullName` FROM users WHERE id IN (:userIds)", nativeQuery = true)
    List<PayerName> findPayerNames(@Param("userIds") List<String> userIds);

    interface PayerName {
        String getUserId();
        String getFullName();
    }

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("UPDATE Payment p SET p.status = :status, p.providerPaymentId = :providerPaymentId, " +
           "p.providerMetadata = :providerMetadata, p.paidAt = null " +
           "WHERE p.id = :paymentId AND p.status = :pendingStatus")
    int markPendingPaymentFailed(
            @Param("paymentId") String paymentId,
            @Param("status") PaymentStatus status,
            @Param("providerPaymentId") String providerPaymentId,
            @Param("providerMetadata") String providerMetadata,
            @Param("pendingStatus") PaymentStatus pendingStatus);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("UPDATE Payment p SET p.status = :cancelledStatus, p.isActive = false " +
           "WHERE p.id = :paymentId AND p.status = :pendingStatus")
    int cancelPendingPayment(
            @Param("paymentId") String paymentId,
            @Param("cancelledStatus") PaymentStatus cancelledStatus,
            @Param("pendingStatus") PaymentStatus pendingStatus);

    // Atomic conditional update: ONLY transitions PENDING -> PAID
    // Used for idempotent IPN processing to prevent duplicate settlements
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("UPDATE Payment p SET p.status = :status, p.providerPaymentId = :providerPaymentId, " +
           "p.providerMetadata = :providerMetadata, p.paidAt = :paidAt, p.updatedAt = :paidAt, p.isActive = :isActive " +
           "WHERE p.id = :paymentId AND p.status = :expectedStatus")
    int settlePaymentIfPending(
            @Param("paymentId") String paymentId,
            @Param("status") PaymentStatus status,
            @Param("providerPaymentId") String providerPaymentId,
            @Param("providerMetadata") String providerMetadata,
            @Param("paidAt") java.time.LocalDateTime paidAt,
            @Param("isActive") Boolean isActive,
            @Param("expectedStatus") PaymentStatus expectedStatus);

    Optional<Payment> findFirstByUserIdAndCourseIdAndIsActiveTrueAndDeletedAtIsNullAndStatusInOrderByCreatedAtDesc(
            String userId,
            String courseId,
            List<PaymentStatus> statuses);

    Optional<Payment> findFirstByUserIdAndCourseIdAndPaymentMethodAndProviderAndIsActiveTrueAndDeletedAtIsNullAndStatusOrderByCreatedAtDesc(
            String userId,
            String courseId,
            PaymentMethod paymentMethod,
            String provider,
            PaymentStatus status);
}
