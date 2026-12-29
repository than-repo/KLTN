package com.springservice.payment.service;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import static org.junit.jupiter.api.Assertions.*;

class PaymentTimesTest {
    private static final Instant CREATED = Instant.parse("2026-12-29T02:00:00.123Z");
    private static final Instant LOCAL = CREATED.plusSeconds(7 * 3600);
    private static final Instant PAID = CREATED.plusSeconds(18);
    private static final String PAY = "PAY" + CREATED.toEpochMilli() + "ABCD1234";
    private static final String SIM = "SIM_" + CREATED.toEpochMilli() + "_12345678-1234-1234-1234-123456789012";

    @Test
    void usesReferenceToRepairLegacyCreationOnly() {
        assertEquals(new PaymentTimes(CREATED, CREATED, PAID), PaymentTimes.normalize(PAY, LOCAL, LOCAL, PAID));
        assertEquals(new PaymentTimes(CREATED, PAID, PAID), PaymentTimes.normalize(SIM, LOCAL, PAID, PAID));
        assertEquals(new PaymentTimes(CREATED, CREATED, null), PaymentTimes.normalize(PAY, LOCAL, LOCAL, null));
    }

    @Test
    void leavesUtcAndUnknownReferencesAlone() {
        assertEquals(new PaymentTimes(CREATED, PAID, PAID), PaymentTimes.normalize(PAY, CREATED, PAID, PAID));
        assertEquals(LOCAL, PaymentTimes.normalize("other", LOCAL, LOCAL, PAID).createdAt());
        assertNull(PaymentTimes.normalize(null, null, null, null).createdAt());
        assertEquals(LOCAL, PaymentTimes.normalize(SIM, CREATED, CREATED, LOCAL).paidAt());
    }

    @Test
    void restoresBothLegacySimulationFormatsWithoutDoubleConversion() {
        for (String paid : new String[]{"2026-12-29T09:00:18", "2026-12-29T02:00:18Z"}) {
            ObjectNode snapshot = JsonMapper.builder().build().createObjectNode()
                    .put("txnRef", SIM).put("createdAt", "2026-12-29T09:00:00")
                    .put("updatedAt", "2026-12-29T09:00:00").put("paidAt", paid);
            PaymentTimes.upgradeSnapshot(snapshot);
            PaymentTimes.upgradeSnapshot(snapshot);
            assertEquals("2026-12-29T02:00:00Z", snapshot.get("createdAt").asString());
            assertEquals("2026-12-29T02:00:18Z", snapshot.get("paidAt").asString());
        }
    }
}
