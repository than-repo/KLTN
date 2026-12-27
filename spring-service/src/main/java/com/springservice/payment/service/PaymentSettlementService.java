package com.springservice.payment.service;

import java.time.LocalDateTime;
import java.math.BigDecimal;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.springservice.notification.EmailOutboxRepository;
import com.springservice.payment.entity.PaymentStatus;
import com.springservice.payment.repository.PaymentRepository;
import com.springservice.payment.invoice.InvoiceRepository;

@Service
public class PaymentSettlementService {
    private final PaymentRepository payments;
    private final EmailOutboxRepository outbox;
    private final InvoiceRepository invoices;

    public PaymentSettlementService(PaymentRepository payments, EmailOutboxRepository outbox, InvoiceRepository invoices) {
        this.payments = payments;
        this.outbox = outbox;
        this.invoices = invoices;
    }

    @Transactional
    public void captureQuote(String paymentId, BigDecimal originalPrice) {
        payments.flush();
        invoices.capture(paymentId, originalPrice);
    }

    @Transactional
    public int settlePending(String paymentId, String providerPaymentId, String providerMetadata, LocalDateTime paidAt) {
        int updated = payments.settlePaymentIfPending(paymentId, PaymentStatus.PAID, providerPaymentId,
                providerMetadata, paidAt, true, PaymentStatus.PENDING);
        if (updated == 1) {
            invoices.issue(paymentId, paidAt);
            outbox.enqueuePaymentReceipt(paymentId);
        }
        return updated;
    }
}
