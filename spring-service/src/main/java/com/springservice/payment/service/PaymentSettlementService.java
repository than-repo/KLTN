package com.springservice.payment.service;

import java.time.LocalDateTime;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.springservice.notification.EmailOutboxRepository;
import com.springservice.payment.entity.PaymentStatus;
import com.springservice.payment.repository.PaymentRepository;

@Service
public class PaymentSettlementService {
    private final PaymentRepository payments;
    private final EmailOutboxRepository outbox;

    public PaymentSettlementService(PaymentRepository payments, EmailOutboxRepository outbox) {
        this.payments = payments;
        this.outbox = outbox;
    }

    @Transactional
    public int settlePending(String paymentId, String providerPaymentId, String providerMetadata, LocalDateTime paidAt) {
        int updated = payments.settlePaymentIfPending(paymentId, PaymentStatus.PAID, providerPaymentId,
                providerMetadata, paidAt, true, PaymentStatus.PENDING);
        if (updated == 1) {
            outbox.enqueuePaymentReceipt(paymentId);
        }
        return updated;
    }
}
