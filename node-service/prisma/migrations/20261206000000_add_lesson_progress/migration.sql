CREATE TABLE `lesson_progress` (
    `enrollment_id` VARCHAR(191) NOT NULL,
    `lesson_id` VARCHAR(191) NOT NULL,
    `last_opened_at` DATETIME(3) NULL,
    `completed_at` DATETIME(3) NULL,
    `playback_media_id` VARCHAR(191) NULL,
    `playback_media_version` DATETIME(3) NULL,
    `playback_position_seconds` INTEGER UNSIGNED NULL,
    `playback_revision` INTEGER UNSIGNED NOT NULL DEFAULT 0,

    PRIMARY KEY (`enrollment_id`, `lesson_id`),
    INDEX `lesson_progress_enrollment_id_last_opened_at_idx` (`enrollment_id`, `last_opened_at`),
    INDEX `lesson_progress_lesson_id_idx` (`lesson_id`),
    INDEX `lesson_progress_playback_media_id_idx` (`playback_media_id`),
    CONSTRAINT `lesson_progress_enrollment_id_fkey` FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `lesson_progress_lesson_id_fkey` FOREIGN KEY (`lesson_id`) REFERENCES `lessons` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `lesson_progress_playback_media_id_fkey` FOREIGN KEY (`playback_media_id`) REFERENCES `file_media` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
