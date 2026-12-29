package com.springservice.payment.service;

import java.nio.charset.StandardCharsets;
import java.util.function.Supplier;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.springservice.payment.dto.SimulationPaymentResponse;
import lombok.RequiredArgsConstructor;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

@Service
@RequiredArgsConstructor
public class CheckoutRequestService {
    public static final String KEY_HEADER = "Idempotency-Key";
    private static final Pattern VALID_KEY = Pattern.compile("[A-Za-z0-9._:-]{1,128}");

    private final JdbcTemplate jdbc;
    private final JsonMapper jsonMapper;

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public <T> T execute(String learnerId, String operation, String key, String target,
            Class<T> responseType, Supplier<T> action) {
        if (target == null || target.isBlank() || target.length() > 191) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment request target");
        }
        if (key != null && !VALID_KEY.matcher(key).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid Idempotency-Key");
        }

        // Every Spring checkout mutation for this learner uses the same stable row.
        // This also serializes check-and-create when requests use different keys.
        var lockedLearner = jdbc.query(
                "SELECT id FROM users WHERE id = ? FOR UPDATE", (row, index) -> row.getString(1), learnerId);
        if (lockedLearner.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Learner account not found");
        }
        if (key == null) {
            return action.get();
        }

        byte[] keyBytes = key.getBytes(StandardCharsets.US_ASCII);
        var previous = jdbc.query("""
                SELECT request_target, response_json FROM checkout_idempotency
                WHERE learner_id = ? AND operation = ? AND idempotency_key = ?
                """, (row, index) -> new SavedResponse(row.getString(1), row.getString(2)),
                learnerId, operation, keyBytes).stream().findFirst();
        if (previous.isPresent()) {
            SavedResponse saved = previous.get();
            if (!saved.target().equals(target)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Idempotency-Key was already used for a different payment request");
            }
            if (responseType == SimulationPaymentResponse.class) {
                var snapshot = jsonMapper.readTree(saved.json());
                if (snapshot.get("payment") instanceof ObjectNode payment) {
                    PaymentTimes.upgradeSnapshot(payment);
                }
                return jsonMapper.treeToValue(snapshot, responseType);
            }
            return jsonMapper.readValue(saved.json(), responseType);
        }

        T response = action.get();
        jdbc.update("""
                INSERT INTO checkout_idempotency (learner_id, operation, idempotency_key, request_target, response_json)
                VALUES (?, ?, ?, ?, ?)
                """, learnerId, operation, keyBytes, target, jsonMapper.writeValueAsString(response));
        return response;
    }

    private record SavedResponse(String target, String json) {}
}
