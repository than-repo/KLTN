package com.springservice.learning;

import java.time.Instant;
import java.util.List;

final class LearningModels {
    private LearningModels() {}

    record CourseProgress(int completedLessons, int totalLessons, double progressPercentage,
                          String resumeLessonId, List<String> completedLessonIds) {}
    record LessonProgress(Instant completedAt, Instant mediaVersion, Playback playback, long playbackRevision) {}

    record Counts(int completedLessons, int totalLessons) {
        double percentage() {
            return totalLessons == 0 ? 0 : completedLessons * 100.0 / totalLessons;
        }
    }

    record Completion(Instant completedAt, int completedLessons, int totalLessons, double progressPercentage) {}
    record Playback(String mediaId, Instant mediaVersion, int positionSeconds, long revision) {}
    record PlaybackRequest(String mediaId, Instant mediaVersion, Integer positionSeconds, Long expectedRevision) {}
    record Progress(Instant completedAt, String mediaId, Instant mediaVersion, Integer positionSeconds, long revision) {
        Playback playbackFor(String requestedMediaId, Instant currentVersion) {
            if (positionSeconds == null || currentVersion == null
                    || !currentVersion.equals(mediaVersion) || !requestedMediaId.equals(mediaId)) {
                return null;
            }
            return new Playback(mediaId, mediaVersion, positionSeconds, revision);
        }
    }
}
