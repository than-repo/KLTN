-- Quotes are private until paid. The primary key permits only one invoice per payment.
CREATE TABLE payment_invoices (
    payment_id VARCHAR(191) NOT NULL PRIMARY KEY,
    invoice_id CHAR(36) UNIQUE,
    buyer_name VARCHAR(191) NOT NULL,
    course_title VARCHAR(191) NOT NULL,
    original_price DECIMAL(10,2),
    amount INT NOT NULL,
    currency VARCHAR(191) NOT NULL,
    method VARCHAR(32) NOT NULL,
    reference_no VARCHAR(191) NOT NULL,
    issued_at DATETIME(6),
    CONSTRAINT fk_invoice_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Historical catalog prices cannot be inferred from today's price.
INSERT INTO payment_invoices
    (payment_id, invoice_id, buyer_name, course_title, amount, currency, method, reference_no, issued_at)
SELECT p.id, UUID(), u.fullName, c.title, p.amount, p.currency, p.paymentMethod, COALESCE(p.txnRef,p.id), p.paidAt
FROM payments p JOIN users u ON u.id=p.userId JOIN courses c ON c.id=p.courseId
WHERE p.status='PAID' AND p.paidAt IS NOT NULL AND p.deletedAt IS NULL;
