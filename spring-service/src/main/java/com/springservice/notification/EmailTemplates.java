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
                    <table role="presentation" width="100%%" cellspacing="0" cellpadding="0">
                      <tr><td style="padding-bottom:12px">
                        <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" bgcolor="#ffffff"
                               style="border:1px solid #cbd9d5;border-radius:8px">
                          <tr><td style="padding:16px;color:#112c2d">
                            <h2 style="margin:0 0 8px;font-size:18px;line-height:24px;overflow-wrap:anywhere">%s</h2>
                            <p style="margin:0 0 16px;line-height:28px">
                              <strong style="display:inline-block;background-color:#ebf0ee;color:#06525c;padding:0 8px;border-radius:4px;font-size:13px">%s</strong>
                              <del style="display:inline-block;margin-left:6px;color:#3d5453;font-size:14px">%s</del>
                              <strong style="display:inline-block;margin-left:6px;color:#112c2d;font-size:16px">%s</strong>
                            </p>
                            %s
                          </td></tr>
                        </table>
                      </td></tr>
                    </table>
                    """.formatted(htmlEscape(course.title()), htmlEscape(discount), htmlEscape(original),
                            htmlEscape(sale), button("View course", url)));
        }
        String intro = "Courses on your wishlist are on sale. Offers end " + ends + ".";
        return new EmailContent(promotion.email(), subject, text.toString(),
                layout(promotion.name(), intro, cards.toString()));
    }

    static EmailContent receipt(URI frontendUrl, ReceiptDetails receipt) {
        boolean simulated = "SIMULATION".equals(receipt.method());
        String url = UriComponentsBuilder.fromUri(frontendUrl).pathSegment("my-payments").build().toUriString();
        String subject = simulated ? "Payment receipt preview" : "Payment receipt";
        String headline = simulated ? "Payment preview. No funds were transferred." : "Payment receipt";
        String amount = money(receipt.amount(), receipt.currency());
        String paidAt = receipt.paidAt().format(TIME) + " UTC";
        String text = """
                %s

                Course: %s
                Amount: %s
                Payment method: %s
                Transaction reference: %s
                Paid at: %s

                View payment history: %s
                """.formatted(headline, receipt.title(), amount, receipt.method(), receipt.reference(), paidAt, url);
        String rows = row("Transaction reference", receipt.reference()) + row("Paid at", paidAt)
                + row("Payment method", receipt.method());
        String body = """
                <h2 style="margin:0 0 8px;color:#112c2d;font-size:16px;line-height:22px">Payment details</h2>
                <table width="100%%" cellspacing="0" cellpadding="0" style="table-layout:fixed;margin:0 0 24px">
                  %s
                </table>
                <table width="100%%" cellspacing="0" cellpadding="0" style="table-layout:fixed">
                  <thead>
                    <tr bgcolor="#ebf0ee">
                      <th scope="col" align="left" style="padding:10px 12px;color:#3d5453;font-size:13px">Course</th>
                      <th scope="col" width="138" align="right" style="width:138px;padding:10px 12px;color:#3d5453;font-size:13px">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td valign="top" style="padding:14px 12px;border-bottom:1px solid #cbd9d5;color:#112c2d;font-size:15px;line-height:21px;word-wrap:break-word;overflow-wrap:anywhere">%s</td>
                      <td align="right" valign="top" style="padding:14px 12px;border-bottom:1px solid #cbd9d5;color:#112c2d;font-size:15px;line-height:21px">%s</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" align="left" style="padding:14px 12px;color:#112c2d;font-size:15px">%s</th>
                      <td align="right" style="padding:14px 12px;color:#06525c;font-size:18px;line-height:24px;font-weight:bold">%s</td>
                    </tr>
                  </tfoot>
                </table>
                <div style="margin-top:20px">%s</div>
                """.formatted(rows, htmlEscape(receipt.title()), htmlEscape(amount),
                        simulated ? "Total" : "Total paid", htmlEscape(amount), button("View payment history", url));
        return new EmailContent(receipt.email(), subject, text, layout(headline, "", body));
    }

    private static String money(Number amount, String currency) {
        return NumberFormat.getIntegerInstance(Locale.ENGLISH).format(amount) + " " + currency;
    }

    private static String row(String label, String value) {
        return """
                <tr>
                  <th scope="row" width="38%%" align="left" valign="top"
                      style="padding:8px 12px 8px 0;border-bottom:1px solid #cbd9d5;color:#3d5453;font-size:13px;line-height:19px;font-weight:normal">%s</th>
                  <td valign="top" style="padding:8px 0;border-bottom:1px solid #cbd9d5;color:#112c2d;font-size:14px;line-height:19px;word-wrap:break-word;overflow-wrap:anywhere">%s</td>
                </tr>
                """.formatted(htmlEscape(label), htmlEscape(value));
    }

    private static String button(String label, String url) {
        return """
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr><td align="center" bgcolor="#06525c" style="border-radius:999px;mso-padding-alt:12px 16px">
                    <a href="%s" style="display:inline-block;border-radius:999px;padding:12px 16px;
                       color:#ffffff;font:700 14px/20px Arial,sans-serif;text-align:center;text-decoration:none">%s</a>
                  </td></tr>
                </table>
                """.formatted(htmlEscape(url), htmlEscape(label));
    }

    private static String layout(String headline, String intro, String content) {
        // Inline equivalents of the web learning theme for email clients.
        String introduction = intro.isEmpty() ? "" :
                """
                <p style="margin:0 0 20px;color:#3d5453;font-size:16px;line-height:24px;overflow-wrap:anywhere">%s</p>
                """.formatted(htmlEscape(intro));
        return """
                <!doctype html>
                <html lang="en">
                <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
                <title>%s</title></head>
                <body style="margin:0;background:#f7f9f8;color:#112c2d;font-family:Arial,sans-serif">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" bgcolor="#f7f9f8">
                    <tr><td align="center" style="padding:24px 12px">
                      <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" bgcolor="#ffffff"
                             style="max-width:600px;border:1px solid #cbd9d5;border-radius:12px;text-align:left">
                        <tr><td style="padding:18px 20px;border-bottom:1px solid #cbd9d5;color:#06525c;font-size:16px;font-weight:bold">
                          E-Learning System
                        </td></tr>
                        <tr><td style="padding:24px 20px">
                          <h1 style="margin:0 0 16px;color:#112c2d;font-size:28px;line-height:34px;word-wrap:break-word;overflow-wrap:anywhere">%s</h1>
                          %s
                          %s
                        </td></tr>
                      </table>
                    </td></tr>
                  </table>
                </body></html>
                """.formatted(htmlEscape(headline), htmlEscape(headline), introduction, content);
    }

    record EmailContent(String recipient, String subject, String text, String html) {}
}
