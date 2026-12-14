package com.springservice.wishlist.dto;

import java.time.Instant;

public record WishlistItemResponse(String courseId, Instant createdAt) {
}
