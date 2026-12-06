package com.springservice.learning;

import static com.springservice.learning.LearningModels.*;

import java.time.Instant;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
class LearningService {
    private final LearningRepository repository;

    LearningService(LearningRepository repository) {
        this.repository = repository;
    }

    public CourseProgress courseProgress(String userId, String courseId) {
        String enrollmentId = requireAccess(userId, courseId, false);
        Counts counts = repository.counts(courseId, enrollmentId);
        return new CourseProgress(counts.completedLessons(), counts.totalLessons(), counts.percentage(),
                repository.resumeLesson(courseId, enrollmentId), repository.completedLessonIds(courseId, enrollmentId));
    }

    public LessonProgress lessonProgress(String userId, String courseId, String lessonId, String mediaId) {
        String enrollmentId = requireAccess(userId, courseId, false);
        requireLesson(courseId, lessonId);
        Instant version = mediaId == null ? null : repository.videoVersion(lessonId, mediaId, false).orElse(null);
        return repository.progress(enrollmentId, lessonId)
                .map(progress -> new LessonProgress(progress.completedAt(), version,
                        progress.playbackFor(mediaId, version), progress.revision()))
                .orElseGet(() -> new LessonProgress(null, version, null, 0));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void visit(String userId, String courseId, String lessonId) {
        String enrollmentId = requireAccess(userId, courseId, true);
        requireLesson(courseId, lessonId);
        repository.visit(enrollmentId, lessonId);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Completion setCompletion(String userId, String courseId, String lessonId, boolean completed) {
        String enrollmentId = requireAccess(userId, courseId, true);
        requireLesson(courseId, lessonId);
        Instant completedAt = null;
        if (completed) {
            repository.complete(enrollmentId, lessonId);
            completedAt = repository.progress(enrollmentId, lessonId).orElseThrow().completedAt();
        } else {
            repository.clearCompletion(enrollmentId, lessonId);
        }
        Counts counts = repository.counts(courseId, enrollmentId);
        repository.updatePercentage(enrollmentId, counts.percentage());
        return new Completion(completedAt, counts.completedLessons(), counts.totalLessons(), counts.percentage());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Playback savePlayback(String userId, String courseId, String lessonId, PlaybackRequest request) {
        if (request.mediaId() == null || request.mediaId().isBlank() || request.mediaId().length() > 191
                || request.mediaVersion() == null || request.positionSeconds() == null || request.positionSeconds() < 0
                || request.expectedRevision() == null || request.expectedRevision() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid playback checkpoint.");
        }

        // The enrollment lock serializes the revision check and write, including the first checkpoint.
        String enrollmentId = requireAccess(userId, courseId, true);
        requireLesson(courseId, lessonId);
        Instant version = repository.videoVersion(lessonId, request.mediaId(), true)
                .orElseThrow(() -> notFound("Video"));
        long revision = repository.progress(enrollmentId, lessonId).map(Progress::revision).orElse(0L);
        if (!version.equals(request.mediaVersion()) || revision != request.expectedRevision()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The video or its saved position has changed.");
        }

        Playback playback = new Playback(request.mediaId(), version, request.positionSeconds(), revision + 1);
        repository.savePlayback(enrollmentId, lessonId, playback);
        return playback;
    }

    private String requireAccess(String userId, String courseId, boolean lock) {
        if (!repository.activeLearner(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Learning requires an active learner account.");
        }
        String enrollmentId = repository.enrollment(userId, courseId, lock).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this course."));
        if (!repository.courseExists(courseId)) {
            throw notFound("Course");
        }
        return enrollmentId;
    }

    private void requireLesson(String courseId, String lessonId) {
        if (!repository.lessonExists(courseId, lessonId)) {
            throw notFound("Lesson");
        }
    }

    private static ResponseStatusException notFound(String resource) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, resource + " is unavailable.");
    }
}
