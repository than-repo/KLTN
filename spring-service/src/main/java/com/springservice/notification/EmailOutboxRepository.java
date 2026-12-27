package com.springservice.notification;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class EmailOutboxRepository {

    static final int MAX_ATTEMPTS = 5;

    private static final String PROMOTION_RECIPIENTS = """
            FROM promotion_campaigns p
            JOIN promotion_campaign_courses pc ON pc.campaign_id = p.id
            JOIN courses c ON c.id = pc.course_id
            JOIN wishlist w ON w.course_id = c.id AND w.created_at <= p.starts_at
            JOIN users u ON u.id = w.user_id
            WHERE p.cancelled_at IS NULL AND p.starts_at <= UTC_TIMESTAMP(3) AND p.ends_at > UTC_TIMESTAMP(3)
              AND c.status = 'PUBLISHED' AND c.isActive = TRUE AND c.deletedAt IS NULL
              AND c.price >= 2 AND c.price = FLOOR(c.price)
              AND u.role = 'LEARNER' AND u.isActive = TRUE
              AND NOT EXISTS (
                  SELECT 1 FROM enrollments e
                  WHERE e.courseId = c.id AND e.userId = u.id AND e.isActive = TRUE AND e.deletedAt IS NULL
                    AND e.status IN ('ACTIVE', 'COMPLETED')
              )
            """;

    private final JdbcClient jdbc;

    public EmailOutboxRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void enqueuePaymentReceipt(String paymentId) {
        jdbc.sql("""
                INSERT INTO email_outbox (id, type, source_id, recipient_id, available_at)
                SELECT UUID(), 'PAYMENT_RECEIPT', p.id, p.userId, UTC_TIMESTAMP(3)
                FROM payments p
                WHERE p.id = :paymentId AND p.status = 'PAID'
                ON DUPLICATE KEY UPDATE email_outbox.id = email_outbox.id
                """).param("paymentId", paymentId).update();
    }

    void enqueueActivePromotions() {
        jdbc.sql("""
                INSERT INTO email_outbox (id, type, source_id, recipient_id, available_at)
                SELECT UUID(), 'PROMOTION', p.id, u.id, UTC_TIMESTAMP(3)
                """ + PROMOTION_RECIPIENTS + """
                  AND NOT EXISTS (
                      SELECT 1 FROM email_outbox q
                      WHERE q.type = 'PROMOTION' AND q.source_id = p.id AND q.recipient_id = u.id
                  )
                GROUP BY p.starts_at, p.id, u.id
                ORDER BY p.starts_at, p.id, u.id
                LIMIT 200
                ON DUPLICATE KEY UPDATE email_outbox.id = email_outbox.id
                """).update();
    }

    @Transactional
    public Optional<WorkItem> claimNext() {
        String token = UUID.randomUUID().toString();
        Optional<WorkItem> found = jdbc.sql("""
                SELECT id, type, source_id, recipient_id, attempts
                FROM email_outbox
                WHERE status = 'PENDING' AND available_at <= UTC_TIMESTAMP(3) AND attempts < :maxAttempts
                ORDER BY available_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
                """).param("maxAttempts", MAX_ATTEMPTS)
                .query((rs, row) -> new WorkItem(rs.getString("id"), Type.valueOf(rs.getString("type")),
                        rs.getString("source_id"), rs.getString("recipient_id"), rs.getInt("attempts") + 1, token))
                .optional();
        found.ifPresent(item -> jdbc.sql("""
                UPDATE email_outbox
                SET attempts = :attempts, claim_token = :token, available_at = UTC_TIMESTAMP(3) + INTERVAL 2 MINUTE
                WHERE id = :id
                """).param("attempts", item.attempts()).param("token", token).param("id", item.id()).update());
        return found;
    }

    void expireExhaustedClaims() {
        jdbc.sql("""
                UPDATE email_outbox SET status = 'FAILED', claim_token = NULL
                WHERE status = 'PENDING' AND attempts >= :maxAttempts AND available_at <= UTC_TIMESTAMP(3)
                """).param("maxAttempts", MAX_ATTEMPTS).update();
    }

    void finish(WorkItem item, Status status, int retryDelaySeconds) {
        jdbc.sql("""
                UPDATE email_outbox
                SET status = :status, claim_token = NULL,
                  available_at = TIMESTAMPADD(SECOND, :retryDelaySeconds, UTC_TIMESTAMP(3)),
                  sent_at = CASE WHEN :status = 'SENT' THEN UTC_TIMESTAMP(3) ELSE NULL END
                WHERE id = :id AND claim_token = :token AND status = 'PENDING'
                """).param("status", status.name()).param("retryDelaySeconds", retryDelaySeconds)
                .param("id", item.id()).param("token", item.claimToken()).update();
    }

    Optional<PromotionDetails> promotionDetails(WorkItem item) {
        var matches = jdbc.sql("""
                SELECT u.email, p.name, p.discount_percent, p.ends_at, c.title, c.slug, c.price
                """ + PROMOTION_RECIPIENTS + """
                  AND p.id = :sourceId AND u.id = :recipientId
                ORDER BY c.title, c.id
                """)
                .param("sourceId", item.sourceId()).param("recipientId", item.recipientId())
                .query((rs, row) -> new PromotionMatch(rs.getString("email"), rs.getString("name"),
                        rs.getInt("discount_percent"), rs.getObject("ends_at", LocalDateTime.class),
                        new PromotedCourse(rs.getString("title"), rs.getString("slug"), rs.getBigDecimal("price"))))
                .list();
        return matches.stream().findFirst().map(first -> new PromotionDetails(first.email(), first.name(),
                first.discountPercent(), first.endsAt(), matches.stream().map(PromotionMatch::course).toList()));
    }

    Optional<ReceiptDetails> receiptDetails(WorkItem item) {
        return jdbc.sql("""
                SELECT u.email, i.course_title AS title, i.amount, i.currency, i.method AS paymentMethod,
                       i.reference_no AS txnRef, i.issued_at AS paidAt
                FROM payments p
                JOIN payment_invoices i ON i.payment_id=p.id AND i.invoice_id IS NOT NULL
                JOIN users u ON u.id = p.userId
                WHERE p.id = :sourceId AND p.userId = :recipientId AND p.status = 'PAID' AND p.deletedAt IS NULL
                """).param("sourceId", item.sourceId()).param("recipientId", item.recipientId())
                .query((rs, row) -> new ReceiptDetails(rs.getString("email"), rs.getString("title"),
                        rs.getInt("amount"), rs.getString("currency"), rs.getString("paymentMethod"),
                        rs.getString("txnRef"), rs.getObject("paidAt", LocalDateTime.class))).optional();
    }

    enum Type { PROMOTION, PAYMENT_RECEIPT }
    enum Status { PENDING, SENT, SKIPPED, FAILED }

    record WorkItem(String id, Type type, String sourceId, String recipientId, int attempts, String claimToken) {}
    private record PromotionMatch(String email, String name, int discountPercent, LocalDateTime endsAt,
                                  PromotedCourse course) {}
    record PromotedCourse(String title, String slug, BigDecimal price) {}
    record PromotionDetails(String email, String name, int discountPercent, LocalDateTime endsAt,
                            List<PromotedCourse> courses) {}
    record ReceiptDetails(String email, String title, int amount, String currency, String method, String reference,
                          LocalDateTime paidAt) {}
}
