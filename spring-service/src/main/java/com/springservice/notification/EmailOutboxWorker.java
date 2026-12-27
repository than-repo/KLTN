package com.springservice.notification;

import java.net.URI;
import java.io.IOException;
import java.util.Optional;

import jakarta.mail.MessagingException;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.MailException;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.core.io.ByteArrayResource;
import com.springservice.payment.invoice.InvoicePdf;
import com.springservice.payment.invoice.InvoiceRepository;
import org.springframework.util.Assert;

import com.springservice.notification.EmailOutboxRepository.Status;
import com.springservice.notification.EmailOutboxRepository.WorkItem;
import com.springservice.notification.EmailTemplates.EmailContent;

import lombok.extern.slf4j.Slf4j;

@Component
@ConditionalOnProperty(name = "app.mail.enabled", havingValue = "true")
@Slf4j
public class EmailOutboxWorker {
    private static final int BATCH_SIZE = 20;

    private final EmailOutboxRepository outbox;
    private final InvoiceRepository invoices;
    private final JavaMailSender sender;
    private final String from;
    private final URI frontendUrl;

    public EmailOutboxWorker(EmailOutboxRepository outbox, InvoiceRepository invoices, JavaMailSender sender,
            @Value("${app.mail.from}") String from, @Value("${app.mail.frontend-url}") URI frontendUrl) {
        Assert.hasText(from, "MAIL_FROM_EMAIL is required when email delivery is enabled.");
        Assert.isTrue(frontendUrl.getHost() != null &&
                ("https".equalsIgnoreCase(frontendUrl.getScheme()) || "http".equalsIgnoreCase(frontendUrl.getScheme())),
                "FRONTEND_URL must be an HTTP or HTTPS URL.");
        this.outbox = outbox;
        this.invoices = invoices;
        this.sender = sender;
        this.from = from;
        this.frontendUrl = frontendUrl;
    }

    @Scheduled(fixedDelay = 5000)
    public void deliver() {
        outbox.enqueueActivePromotions();
        outbox.expireExhaustedClaims();
        for (int sent = 0; sent < BATCH_SIZE; sent++) {
            var item = outbox.claimNext();
            if (item.isEmpty()) return;
            deliver(item.get());
        }
    }

    private void deliver(WorkItem item) {
        try {
            Optional<EmailContent> message = switch (item.type()) {
                case PROMOTION -> outbox.promotionDetails(item).map(details -> EmailTemplates.promotion(frontendUrl, details));
                case PAYMENT_RECEIPT -> outbox.receiptDetails(item).map(details -> EmailTemplates.receipt(frontendUrl, details));
            };
            if (message.isEmpty()) {
                outbox.finish(item, Status.SKIPPED, 0);
                return;
            }
            send(message.get(), item);
        } catch (MailException exception) {
            boolean exhausted = item.attempts() >= EmailOutboxRepository.MAX_ATTEMPTS;
            outbox.finish(item, exhausted ? Status.FAILED : Status.PENDING, exhausted ? 0 : 60 * item.attempts());
            log.warn("Email delivery attempt {} failed for outbox item {} ({})",
                    item.attempts(), item.id(), exception.getClass().getSimpleName());
            return;
        }
        outbox.finish(item, Status.SENT, 0);
    }

    private void send(EmailContent content, WorkItem item) {
        var message = sender.createMimeMessage();
        try {
            var helper = new MimeMessageHelper(message, MimeMessageHelper.MULTIPART_MODE_MIXED, "UTF-8");
            helper.setFrom(from);
            helper.setTo(content.recipient());
            helper.setSubject(content.subject());
            helper.setText(content.text(), content.html());
            if (item.type() == EmailOutboxRepository.Type.PAYMENT_RECEIPT) {
                var bill = invoices.findPaid(item.sourceId(), item.recipientId())
                        .orElseThrow(() -> new MailPreparationException("Invoice unavailable"));
                helper.addAttachment(bill.filename(), new ByteArrayResource(InvoicePdf.render(bill)), "application/pdf");
            }
        } catch (MessagingException | IOException exception) {
            throw new MailPreparationException(exception);
        }
        sender.send(message);
    }
}
