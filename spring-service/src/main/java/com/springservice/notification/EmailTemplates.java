package com.springservice.notification;

import static org.springframework.web.util.HtmlUtils.htmlEscape;

import java.net.URI;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

import org.springframework.web.util.UriComponentsBuilder;

import com.springservice.notification.EmailOutboxRepository.PromotionDetails;
import com.springservice.notification.EmailOutboxRepository.ReceiptDetails;
import com.springservice.payment.service.CoursePricing;

final class EmailTemplates {
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("MMM d, uuuu 'at' HH:mm", Locale.ENGLISH);

    private EmailTemplates() {}

    static EmailContent promotion(URI frontendUrl, PromotionDetails promotion) {
        String subject = "Wishlist offer: " + promotion.name().replaceAll("\\p{Cntrl}", " ");
        String ends = promotion.endsAt().format(TIME) + " UTC";
        String discount = promotion.discountPercent() + "% off";
        var text = new StringBuilder().append(promotion.name()).append("\n")
                .append("Courses on your wishlist are on sale. Offers end ").append(ends).append(".\n");
        var cards = new StringBuilder();
        for (var course : promotion.courses()) {
            String url = UriComponentsBuilder.fromUri(frontendUrl).pathSegment("courses", "{slug}")
                    .encode().buildAndExpand(course.slug()).toUriString();
            String original = money(course.price(), "VND");
            String sale = money(CoursePricing.discountedVnd(course.price(), promotion.discountPercent()), "VND");
            text.append("""
                    
                    Course: %s
                    Discount: %s
                    Original price: %s
                    Sale price: %s
                    View course: %s
                    """.formatted(course.title(), discount, original, sale, url));
            cards.append("""
                    <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" bgcolor="#25364a">
                      <tr><td style="padding:16px;border-bottom:8px solid #172435;color:#f4f8fc">
                        <h2 style="margin:0 0 12px;font-size:18px;line-height:24px;overflow-wrap:anywhere">%s</h2>
                        <p style="margin:0 0 12px;line-height:27px">
                          <strong style="background:#344b24;color:#d0f894;padding:5px 8px">%s</strong>
                          <del style="margin-left:6px;color:#b3c7da">%s</del>
                          <strong style="margin-left:6px;color:#f4f8fc">%s</strong>
                        </p>
                        <a href="%s" style="display:inline-block;padding:10px 0;color:#a9ddff;font-weight:bold">View course</a>
                      </td></tr>
                    </table>
                    """.formatted(htmlEscape(course.title()), htmlEscape(discount), htmlEscape(original),
                            htmlEscape(sale), htmlEscape(url)));
        }
        String intro = "Courses on your wishlist are on sale. Offers end " + ends + ".";
        return new EmailContent(promotion.email(), subject, text.toString(),
                layout("Wishlist sale", promotion.name(), intro, cards.toString()));
    }

    static EmailContent receipt(URI frontendUrl, ReceiptDetails receipt) {
        boolean simulated = "SIMULATION".equals(receipt.method());
        String url = UriComponentsBuilder.fromUri(frontendUrl).pathSegment("my-payments").build().toUriString();
        String subject = simulated ? "[Test] Payment receipt" : "Payment receipt";
        String headline = simulated ? "Simulated payment receipt" : "Payment confirmed";
        String amount = money(receipt.amount(), receipt.currency());
        String paidAt = receipt.paidAt().format(TIME) + " UTC";
        String text = """
                %s

                Course: %s
                Amount paid: %s
                Payment method: %s
                Transaction reference: %s
                Paid at: %s

                View payment history: %s
                """.formatted(headline, receipt.title(), amount, receipt.method(), receipt.reference(), paidAt, url);
        String rows = row("Payment method", receipt.method()) + row("Transaction reference", receipt.reference())
                + row("Paid at", paidAt);
        String body = """
                <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" bgcolor="#25364a">
                  <tr><td style="padding:16px;color:#b3c7da;font-size:14px">
                    %s
                    <strong style="display:block;margin-top:4px;color:#f4f8fc;font-size:27px">%s</strong>
                  </td></tr>
                  <tr><td style="padding:0 16px 4px">
                    <table role="presentation" width="100%%" cellspacing="0" cellpadding="0">%s</table>
                  </td></tr>
                </table>
                <a href="%s" style="display:inline-block;margin-top:18px;padding:12px 16px;background:#a9ddff;color:#102033;font-size:15px;font-weight:bold;text-decoration:none">View payment history</a>
                """.formatted(simulated ? "Simulated amount" : "Amount paid", htmlEscape(amount), rows, htmlEscape(url));
        return new EmailContent(receipt.email(), subject, text, layout("Payment receipt", headline, receipt.title(), body));
    }

    private static String money(Number amount, String currency) {
        return NumberFormat.getIntegerInstance(Locale.ENGLISH).format(amount) + " " + currency;
    }

    private static String row(String label, String value) {
        return """
                <tr><td style="padding:10px 0;border-top:1px solid #425a70;font:14px/20px Arial,sans-serif;color:#b3c7da">
                  %s<br><strong style="color:#f4f8fc;overflow-wrap:anywhere">%s</strong>
                </td></tr>
                """.formatted(htmlEscape(label), htmlEscape(value));
    }

    private static String layout(String category, String headline, String intro, String content) {
        return """
                <!doctype html>
                <html lang="en">
                <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
                <title>%s</title></head>
                <body style="margin:0;background:#101925;color:#f4f8fc;font-family:Arial,sans-serif">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" bgcolor="#101925">
                    <tr><td align="center" style="padding:24px 12px">
                      <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" bgcolor="#172435"
                             style="max-width:600px;border:1px solid #334b63;text-align:left">
                        <tr><td style="padding:18px 22px;background:#1f3349;color:#f4f8fc;font-size:16px;font-weight:bold">
                          E-Learning System
                        </td></tr>
                        <tr><td style="padding:24px 22px">
                          <p style="margin:0 0 8px;color:#a9ddff;font-size:14px;font-weight:bold">%s</p>
                          <h1 style="margin:0 0 8px;color:#f4f8fc;font-size:28px;line-height:34px;overflow-wrap:anywhere">%s</h1>
                          <p style="margin:0 0 20px;color:#b3c7da;font-size:16px;line-height:24px;overflow-wrap:anywhere">%s</p>
                          %s
                        </td></tr>
                      </table>
                    </td></tr>
                  </table>
                </body></html>
                """.formatted(htmlEscape(headline), htmlEscape(category), htmlEscape(headline), htmlEscape(intro), content);
    }

    record EmailContent(String recipient, String subject, String text, String html) {}
}
