package com.springservice.payment.service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.regex.Pattern;

import com.springservice.payment.entity.Payment;
import tools.jackson.databind.node.ObjectNode;

record PaymentTimes(Instant createdAt, Instant updatedAt, Instant paidAt) {
    private static final Pattern REFERENCE = Pattern.compile("(?:PAY|SIM_)([0-9]{13})(?:[A-Fa-f0-9]{8}|_[A-Fa-f0-9-]{36})");
    private static final Duration LEGACY_OFFSET = Duration.ofHours(7);

    static PaymentTimes from(Payment payment) {
        return normalize(payment.getTxnRef(), utc(payment.getCreatedAt()), utc(payment.getUpdatedAt()),
                utc(payment.getPaidAt()));
    }

    // Idempotent retries must still decode simulation responses cached before UTC serialization.
    static void upgradeSnapshot(ObjectNode payment) {
        if (!payment.path("createdAt").isString() || payment.path("createdAt").asString().endsWith("Z")) {
            return;
        }
        var times = normalize(payment.path("txnRef").asString(""), snapshotTime(payment, "createdAt"),
                snapshotTime(payment, "updatedAt"), snapshotTime(payment, "paidAt"));
        payment.put("createdAt", times.createdAt().toString());
        if (times.updatedAt() != null) payment.put("updatedAt", times.updatedAt().toString());
        if (times.paidAt() != null && !payment.path("paidAt").asString().endsWith("Z")) {
            payment.put("paidAt", times.paidAt().toString());
        }
    }

    private static Instant snapshotTime(ObjectNode payment, String field) {
        if (!payment.path(field).isString()) return null;
        String value = payment.path(field).asString();
        return value.endsWith("Z") ? Instant.parse(value) : utc(LocalDateTime.parse(value));
    }

    private static Instant utc(LocalDateTime time) {
        return time == null ? null : time.toInstant(ZoneOffset.UTC);
    }

    // Older JVMs stored local wall time in DATETIME. Only adjust rows corroborated
    // by the epoch milliseconds embedded by PaymentService.generateTxnRef.
    static PaymentTimes normalize(String reference, Instant created, Instant updated, Instant paid) {
        var match = REFERENCE.matcher(reference == null ? "" : reference);
        if (created != null && match.matches()) {
            Instant issued = Instant.ofEpochMilli(Long.parseLong(match.group(1)));
            Instant corrected = created.minus(LEGACY_OFFSET);
            if (Duration.between(issued, corrected).abs().compareTo(Duration.ofMinutes(1)) < 0) {
                // The earliest simulation flow stamped both events in the same local clock.
                if (reference.startsWith("SIM_") && paid != null && !paid.isBefore(created)
                        && paid.isBefore(created.plusSeconds(60)) && created.equals(updated)) {
                    paid = paid.minus(LEGACY_OFFSET);
                }
                if (created.equals(updated)) {
                    updated = corrected;
                }
                created = corrected;
            }
        }
        return new PaymentTimes(created, updated, paid);
    }
}
