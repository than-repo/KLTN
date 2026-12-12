package com.springservice.payment.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class CoursePricing {
    private CoursePricing() {}

    public static BigDecimal discountedVnd(BigDecimal originalPrice, int discountPercent) {
        return originalPrice.multiply(BigDecimal.valueOf(100 - discountPercent))
                .movePointLeft(2).setScale(0, RoundingMode.DOWN).max(BigDecimal.ONE);
    }
}
