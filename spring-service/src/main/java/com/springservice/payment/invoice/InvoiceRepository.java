package com.springservice.payment.invoice;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class InvoiceRepository {
    public record Invoice(String id, String buyer, String title, BigDecimal original, int amount,
                          String currency, String method, String reference, LocalDateTime issuedAt) {
        public String filename() {
            return "invoice-" + id + ".pdf";
        }
    }

    private final JdbcClient jdbc;

    public InvoiceRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void capture(String paymentId, BigDecimal originalPrice) {
        int count = jdbc.sql("""
                INSERT INTO payment_invoices
                    (payment_id, buyer_name, course_title, original_price, amount, currency, method, reference_no)
                SELECT p.id, u.fullName, c.title, ?, p.amount, p.currency, p.paymentMethod, COALESCE(p.txnRef,p.id)
                FROM payments p JOIN users u ON u.id=p.userId JOIN courses c ON c.id=p.courseId
                WHERE p.id=?
                """).params(originalPrice, paymentId).update();
        if (count != 1) throw new IllegalStateException("Cannot capture checkout details");
    }

    // The caller holds the payment row lock from the conditional PENDING -> PAID update.
    public void issue(String paymentId, LocalDateTime paidAt) {
        if (jdbc.sql("SELECT COUNT(*) FROM payment_invoices WHERE payment_id=?")
                .param(paymentId).query(Integer.class).single() == 0) {
            capture(paymentId, null); // Pending order created before V5.
        }
        int count = jdbc.sql("""
                UPDATE payment_invoices SET invoice_id=?, issued_at=?
                WHERE payment_id=? AND invoice_id IS NULL
                """).params(UUID.randomUUID().toString(), paidAt, paymentId).update();
        if (count != 1) throw new IllegalStateException("Cannot issue invoice");
    }

    public Optional<Invoice> findPaid(String paymentId, String learnerId) {
        return jdbc.sql("""
                SELECT i.* FROM payment_invoices i JOIN payments p ON p.id=i.payment_id
                WHERE i.payment_id=? AND p.userId=? AND p.status='PAID' AND p.deletedAt IS NULL
                  AND i.invoice_id IS NOT NULL AND i.issued_at IS NOT NULL
                """).params(paymentId, learnerId)
                .query((rs, index) -> new Invoice(rs.getString("invoice_id"), rs.getString("buyer_name"),
                        rs.getString("course_title"), rs.getBigDecimal("original_price"), rs.getInt("amount"),
                        rs.getString("currency"), rs.getString("method"), rs.getString("reference_no"),
                        rs.getObject("issued_at", LocalDateTime.class))).optional();
    }
}
