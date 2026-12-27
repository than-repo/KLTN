package com.springservice.payment.invoice;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.springframework.core.io.ClassPathResource;
import com.springservice.payment.invoice.InvoiceRepository.Invoice;

public final class InvoicePdf {
    private static final int INK = 0x13233B;
    private static final int MUTED = 0x475970;
    private static final int TEAL = 0x00685D;
    private final PDPageContentStream canvas;
    private final PDType0Font regular;
    private final PDType0Font bold;

    private InvoicePdf(PDDocument document, PDPageContentStream canvas) throws IOException {
        this.canvas = canvas;
        regular = font(document, "DejaVuSans.ttf");
        bold = font(document, "DejaVuSans-Bold.ttf");
    }

    private static PDType0Font font(PDDocument document, String name) throws IOException {
        var resource = new ClassPathResource("net/sf/jasperreports/fonts/dejavu/" + name);
        try (var input = resource.getInputStream()) {
            return PDType0Font.load(document, input);
        }
    }

    public static byte[] render(Invoice invoice) throws IOException {
        try (var document = new PDDocument(); var output = new ByteArrayOutputStream()) {
            var page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            document.getDocumentInformation().setTitle("Payment receipt · INV-" + invoice.id());
            try (var stream = new PDPageContentStream(document, page)) {
                new InvoicePdf(document, stream).draw(invoice);
            }
            document.save(output);
            return output.toByteArray();
        }
    }

    private void draw(Invoice bill) throws IOException {
        boolean preview = "SIMULATION".equals(bill.method());
        String method = switch (bill.method()) {
            case "SEPAY" -> "SePay";
            case "VNPAY" -> "VNPay";
            case "PAYOS" -> "payOS";
            case "SIMULATION" -> "Simulation";
            default -> bill.method();
        };
        String date = bill.issuedAt().atOffset(ZoneOffset.UTC).withOffsetSameInstant(ZoneOffset.ofHours(7))
                .format(DateTimeFormatter.ofPattern("dd MMM uuuu, HH:mm 'UTC+7'", Locale.ENGLISH));
        block(48, 768, 34, 34, TEAL);
        text(55, 779, 14, bold, 0xFFFFFF, "EL");
        text(93, 781, 12, bold, INK, "E-Learning System");
        right(781, 10, bold, preview ? MUTED : TEAL, preview ? "PREVIEW" : "PAID");
        block(48, 747, 499, 1, 0xD6DFE6);
        text(48, 693, 28, bold, INK, "Payment receipt");
        text(48, 668, 10, regular, MUTED, "INV-" + bill.id());
        text(48, 622, 10, bold, TEAL, "ISSUED ON");
        text(334, 622, 10, bold, TEAL, "PAYMENT METHOD");
        text(48, 601, 11, regular, INK, date);
        text(334, 601, 11, regular, INK, method);
        text(48, 562, 10, bold, TEAL, "LEARNER");
        int y = lines(541, 12, bold, bill.buyer());
        text(48, y-17, 10, bold, TEAL, "TRANSACTION REFERENCE");
        y = lines(y-37, 10, regular, bill.reference());
        block(48, y-49, 499, 32, 0xF0F4F7);
        text(63, y-37, 10, bold, INK, "COURSE");
        y = lines(y-74, 12, bold, bill.title());
        block(48, y-5, 499, 1, 0xD6DFE6);
        y -= 30;
        if (bill.original() != null && bill.original().compareTo(BigDecimal.valueOf(bill.amount())) > 0) {
            row(y, "Course price", money(bill.original(), bill.currency()));
            row(y-24, "Discount", "− " + money(bill.original().subtract(BigDecimal.valueOf(bill.amount())), bill.currency()));
            y -= 50;
        }
        block(48, y-36, 499, 56, 0xE5F4F0);
        text(63, y-13, 13, bold, TEAL, preview ? "Total" : "Total paid");
        right(y-13, 15, bold, TEAL, money(BigDecimal.valueOf(bill.amount()), bill.currency()));
        block(48, 100, 499, 1, 0xD6DFE6);
        text(48, 76, 10, bold, MUTED, preview ? "Payment preview. No funds were transferred." : "Thank you for learning with us.");
        text(48, 56, 10, regular, MUTED, "This receipt is not a tax invoice.");
        right(56, 9, regular, MUTED, "1 / 1");
    }

    private static String money(BigDecimal value, String currency) {
        return String.format(Locale.US, "%,.0f %s", value, currency);
    }

    private void row(int y, String label, String value) throws IOException {
        text(63, y, 11, regular, MUTED, label);
        right(y, 11, regular, INK, value);
    }

    private void right(int y, int size, PDType0Font font, int color, String value) throws IOException {
        text(532 - font.getStringWidth(value)*size/1000, y, size, font, color, value);
    }

    private int lines(int y, int size, PDType0Font font, String value) throws IOException {
        String clean = Normalizer.normalize(value, Normalizer.Form.NFC).replaceAll("\\s+", " ").trim();
        StringBuilder line = new StringBuilder();
        float width = 0;
        for (int cp : clean.codePoints().toArray()) {
            String glyph = Character.toString(cp);
            float advance;
            try {
                advance = font.getStringWidth(glyph);
            } catch (IllegalArgumentException unsupported) {
                glyph = "?";
                advance = font.getStringWidth(glyph);
            }
            if (width + advance * size / 1000 > 497) {
                text(48, y, size, font, INK, line.toString());
                y -= 17;
                line.setLength(0);
                width = 0;
            }
            width += advance * size / 1000;
            line.append(glyph);
        }
        text(48, y, size, font, INK, line.toString());
        return y-17;
    }

    private void block(int x, int y, int width, int height, int rgb) throws IOException {
        canvas.setNonStrokingColor(new java.awt.Color(rgb));
        canvas.addRect(x,y,width,height);
        canvas.fill();
    }

    private void text(float x, int y, int size, PDType0Font font, int rgb, String value) throws IOException {
        canvas.beginText();
        canvas.setFont(font, size);
        canvas.setNonStrokingColor(new java.awt.Color(rgb));
        canvas.newLineAtOffset(x, y);
        canvas.showText(value);
        canvas.endText();
    }
}
