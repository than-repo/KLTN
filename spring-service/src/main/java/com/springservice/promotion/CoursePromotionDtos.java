package com.springservice.promotion;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

final class CoursePromotionDtos {
    private CoursePromotionDtos() {}

    record SaveRequest(String name, List<String> courseIds, BigDecimal discountPercent, Instant startsAt, Instant endsAt) {}

    record CourseOption(String id, String title, BigDecimal price) {}

    record PromotionResponse(String id, String name, List<CourseOption> courses, int discountPercent, Instant startsAt,
                             Instant endsAt, Instant cancelledAt, Instant createdAt, Instant updatedAt, Status status) {}

    record PromotionPage(List<PromotionResponse> items, int page, int size, boolean hasNext) {}

    enum Status {
        SCHEDULED, ACTIVE, ENDED, CANCELLED
    }
}
