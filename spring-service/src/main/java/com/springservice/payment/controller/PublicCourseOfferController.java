package com.springservice.payment.controller;

import java.util.List;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.springservice.payment.service.CourseService;
import com.springservice.payment.service.CourseService.CourseOffer;

@RestController
public class PublicCourseOfferController {
    private final CourseService courseService;

    public PublicCourseOfferController(CourseService courseService) {
        this.courseService = courseService;
    }

    @GetMapping("/api/public/course-offers")
    ResponseEntity<List<CourseOffer>> offers(@RequestParam List<String> ids) {
        if (ids.isEmpty() || ids.size() > 100 || ids.stream().anyMatch(id -> id.isBlank() || id.length() > 191)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Supply 1 to 100 course IDs.");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(courseService.getPublishedOffers(ids.stream().distinct().toList()));
    }

    @GetMapping("/api/public/course-offers/featured")
    ResponseEntity<List<CourseOffer>> featured(@RequestParam(defaultValue = "6") int limit,
                                               @RequestParam(defaultValue = "0") int offset) {
        if (offset < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Offset must be non-negative.");
        }
        if (limit < 1 || limit > 24) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Limit must be between 1 and 24.");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(courseService.getFeaturedOffers(limit, offset));
    }
}
