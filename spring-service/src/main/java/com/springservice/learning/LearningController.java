package com.springservice.learning;

import static com.springservice.learning.LearningModels.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

// Compatibility only. The web client uses the NestJS v2 progress API.
@ConditionalOnProperty(name = "app.learning.legacy-enabled", havingValue = "true", matchIfMissing = true)
@RestController
@RequestMapping("/api/learning/courses/{courseId}")
class LearningController {
    private final LearningService service;

    LearningController(LearningService service) {
        this.service = service;
    }

    @GetMapping("/progress")
    CourseProgress courseProgress(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId) {
        return service.courseProgress(jwt.getSubject(), courseId);
    }

    @GetMapping("/lessons/{lessonId}/progress")
    LessonProgress lessonProgress(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
                                  @PathVariable String lessonId, @RequestParam(required = false) String mediaId) {
        return service.lessonProgress(jwt.getSubject(), courseId, lessonId, mediaId);
    }

    @PostMapping("/lessons/{lessonId}/visits")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void visit(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId, @PathVariable String lessonId) {
        service.visit(jwt.getSubject(), courseId, lessonId);
    }

    @PutMapping("/lessons/{lessonId}/completion")
    Completion complete(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId, @PathVariable String lessonId) {
        return service.setCompletion(jwt.getSubject(), courseId, lessonId, true);
    }

    @DeleteMapping("/lessons/{lessonId}/completion")
    Completion undoCompletion(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId, @PathVariable String lessonId) {
        return service.setCompletion(jwt.getSubject(), courseId, lessonId, false);
    }

    @PutMapping("/lessons/{lessonId}/playback")
    Playback savePlayback(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId, @PathVariable String lessonId,
                          @RequestBody PlaybackRequest request) {
        return service.savePlayback(jwt.getSubject(), courseId, lessonId, request);
    }
}
