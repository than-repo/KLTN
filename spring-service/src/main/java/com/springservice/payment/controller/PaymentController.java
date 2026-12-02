package com.springservice.payment.controller;

import java.net.URI;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.springservice.payment.dto.CreateSepayPaymentRequest;
import com.springservice.payment.dto.CreateSepayPaymentResponse;
import com.springservice.payment.dto.CreateSimulationPaymentRequest;
import com.springservice.payment.dto.GetPaymentsQuery;
import com.springservice.payment.dto.GetPaymentsResponse;
import com.springservice.payment.dto.PaymentResponseDto;
import com.springservice.payment.dto.SepayIpnRequest;
import com.springservice.payment.dto.SepayIpnResponse;
import com.springservice.payment.dto.SepayPendingPaymentResponse;
import com.springservice.payment.dto.SepayReturnQuery;
import com.springservice.payment.dto.SepayReturnResponse;
import com.springservice.payment.dto.SimulationPaymentResponse;
import com.springservice.payment.service.CheckoutRequestService;
import com.springservice.payment.service.PaymentService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
@Slf4j
public class PaymentController {

    private final PaymentService paymentService;
    private final CheckoutRequestService checkoutRequests;

    @GetMapping("/checkout/active")
    public ResponseEntity<PaymentResponseDto> getActiveCheckoutPayment(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam String courseId) {
        return paymentService.getActiveCheckoutPayment(jwt.getSubject(), courseId)
                .map(payment -> ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(payment))
                .orElseGet(() -> ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build());
    }

    @PostMapping("/checkout/enrollment")
    public ResponseEntity<Void> recoverCheckoutEnrollment(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam String courseId) {
        paymentService.recoverCheckoutEnrollment(jwt.getSubject(), courseId);
        return ResponseEntity.noContent().build();
    }

    // Create SePay payment
    @PostMapping("/sepay/create-payment")
    public ResponseEntity<CreateSepayPaymentResponse> createSepayPayment(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(name = CheckoutRequestService.KEY_HEADER, required = false) String idempotencyKey,
            @Valid @RequestBody CreateSepayPaymentRequest request) {

        String userId = jwt.getSubject();

        CreateSepayPaymentResponse response = checkoutRequests.execute(userId, "sepay-create", idempotencyKey, request.getCourseId(),
                CreateSepayPaymentResponse.class, () -> paymentService.createSepayPayment(userId, request));

        return ResponseEntity.created(URI.create("/api/payments/" + response.getPaymentId()))
                .body(response);
    }

    @GetMapping("/sepay/pending")
    public ResponseEntity<SepayPendingPaymentResponse> getPendingSepayPayment(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam String courseId) {
        return paymentService.getPendingSepayPayment(jwt.getSubject(), courseId)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/sepay/{paymentId}/replace")
    public ResponseEntity<CreateSepayPaymentResponse> replacePendingSepayPayment(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(name = CheckoutRequestService.KEY_HEADER, required = false) String idempotencyKey,
            @PathVariable String paymentId) {
        CreateSepayPaymentResponse response =
                checkoutRequests.execute(jwt.getSubject(), "sepay-replace", idempotencyKey, paymentId,
                CreateSepayPaymentResponse.class, () -> paymentService.replacePendingSepayPayment(jwt.getSubject(), paymentId));
        return ResponseEntity.ok(response);
    }

    // Create Simulation payment (for testing) - PRESERVED
    @PostMapping("/simulation/create-payment")
    public ResponseEntity<SimulationPaymentResponse> createSimulationPayment(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(name = CheckoutRequestService.KEY_HEADER, required = false) String idempotencyKey,
            @Valid @RequestBody CreateSimulationPaymentRequest request) {

        String userId = jwt.getSubject();
        SimulationPaymentResponse response = checkoutRequests.execute(userId, "simulation-create", idempotencyKey, request.getCourseId(),
                SimulationPaymentResponse.class, () -> paymentService.createSimulationPayment(userId, request));

        return ResponseEntity.ok(response);
    }

    // Confirm simulation payment - PRESERVED
    @PostMapping("/simulation/{paymentId}/confirm")
    public ResponseEntity<SimulationPaymentResponse> confirmSimulationPayment(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(name = CheckoutRequestService.KEY_HEADER, required = false) String idempotencyKey,
            @PathVariable String paymentId) {

        String userId = jwt.getSubject();
        SimulationPaymentResponse response = checkoutRequests.execute(userId, "simulation-confirm", idempotencyKey, paymentId,
                SimulationPaymentResponse.class, () -> paymentService.confirmSimulationPayment(userId, paymentId));

        return ResponseEntity.ok(response);
    }

    // Fail simulation payment - PRESERVED
    @PostMapping("/simulation/{paymentId}/fail")
    public ResponseEntity<SimulationPaymentResponse> failSimulationPayment(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(name = CheckoutRequestService.KEY_HEADER, required = false) String idempotencyKey,
            @PathVariable String paymentId) {

        String userId = jwt.getSubject();
        SimulationPaymentResponse response = checkoutRequests.execute(userId, "simulation-fail", idempotencyKey, paymentId,
                SimulationPaymentResponse.class, () -> paymentService.failSimulationPayment(userId, paymentId));

        return ResponseEntity.ok(response);
    }

    // SePay Return URL (browser redirect from SePay) - public endpoint
    @GetMapping("/sepay/return")
    public ResponseEntity<SepayReturnResponse> handleSepayReturn(
            SepayReturnQuery query,
            @RequestParam(name = "payment_ref", required = false) String paymentRef,
            @RequestParam(name = "order_invoice_number", required = false) String invoiceNumber,
            @RequestParam(name = "order_id", required = false) String orderId) {
        if (paymentRef != null && !paymentRef.isBlank()) {
            query.setOrderInvoiceNumber(paymentRef);
        } else if (invoiceNumber != null && !invoiceNumber.isBlank()) {
            query.setOrderInvoiceNumber(invoiceNumber);
        }
        if (orderId != null && !orderId.isBlank()) {
            query.setOrderId(orderId);
        }
        SepayReturnResponse response = paymentService.handleSepayReturn(query);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(response);
    }

    // SePay IPN (server-to-server notification) - public endpoint
    @PostMapping("/sepay/ipn")
    public ResponseEntity<SepayIpnResponse> handleSepayIpn(
            @RequestHeader(name = "X-Secret-Key", required = false) String secretKey,
            @RequestBody SepayIpnRequest request) {

        SepayIpnResponse response = paymentService.handleSepayIpn(secretKey, request);

        if ("INVALID_SIGNATURE".equals(response.getCode())) {
            return ResponseEntity.status(401).body(response);
        }

        // SePay retries internal failures; all other responses acknowledge the callback.
        if (!response.isSuccess() && "INTERNAL_ERROR".equals(response.getCode())) {
            return ResponseEntity.internalServerError().body(response);
        }
        return ResponseEntity.ok(response);
    }

    @GetMapping("/admin")
    public ResponseEntity<GetPaymentsResponse> getAdminPayments(GetPaymentsQuery query) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(paymentService.getAdminPayments(query));
    }

    @GetMapping("/me")
    public ResponseEntity<GetPaymentsResponse> getLearnerPayments(
            @AuthenticationPrincipal Jwt jwt,
            GetPaymentsQuery query) {

        String userId = jwt.getSubject();
        GetPaymentsResponse response = paymentService.getLearnerPayments(userId, query);

        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(response);
    }
}
