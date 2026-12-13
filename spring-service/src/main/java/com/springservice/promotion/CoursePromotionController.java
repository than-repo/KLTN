package com.springservice.promotion;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import com.springservice.promotion.CoursePromotionDtos.CourseOption;
import com.springservice.promotion.CoursePromotionDtos.PromotionPage;
import com.springservice.promotion.CoursePromotionDtos.PromotionResponse;
import com.springservice.promotion.CoursePromotionDtos.SaveRequest;

@RestController
@RequestMapping(CoursePromotionController.PROMOTIONS)
class CoursePromotionController {
    static final String PROMOTIONS = "/api/instructor/promotions";

    private final CoursePromotionService service;

    CoursePromotionController(CoursePromotionService service) {
        this.service = service;
    }

    @GetMapping
    PromotionPage list(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return service.list(jwt.getSubject(), page, size);
    }

    @GetMapping("/courses")
    List<CourseOption> courses(@AuthenticationPrincipal Jwt jwt) {
        return service.eligibleCourses(jwt.getSubject());
    }

    @GetMapping("/{promotionId}")
    PromotionResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable String promotionId) {
        return service.get(jwt.getSubject(), promotionId);
    }

    @PostMapping
    ResponseEntity<PromotionResponse> create(@AuthenticationPrincipal Jwt jwt, @RequestBody SaveRequest request) {
        PromotionResponse promotion = service.create(jwt.getSubject(), request);
        var location = UriComponentsBuilder.fromPath(PROMOTIONS).pathSegment(promotion.id()).build().toUri();
        return ResponseEntity.created(location).body(promotion);
    }

    @PutMapping("/{promotionId}")
    PromotionResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable String promotionId,
            @RequestBody SaveRequest request) {
        return service.update(jwt.getSubject(), promotionId, request);
    }

    @DeleteMapping("/{promotionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable String promotionId) {
        service.cancel(jwt.getSubject(), promotionId);
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> promotionError(ResponseStatusException exception) {
        return ResponseEntity.status(exception.getStatusCode()).body(Map.of("message", exception.getReason()));
    }
}
