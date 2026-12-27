package com.springservice.payment.invoice;

import java.io.IOException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
class InvoiceController {
    private final InvoiceRepository invoices;

    InvoiceController(InvoiceRepository invoices) {
        this.invoices = invoices;
    }

    @GetMapping("/api/payments/{paymentId}/invoice")
    ResponseEntity<byte[]> download(@PathVariable String paymentId, @AuthenticationPrincipal Jwt jwt) throws IOException {
        var invoice = invoices.findPaid(paymentId, jwt.getSubject());
        if (invoice.isEmpty()) return ResponseEntity.notFound().build();
        var item = invoice.get();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + item.filename() + "\"")
                .contentType(MediaType.APPLICATION_PDF).body(InvoicePdf.render(item));
    }
}
