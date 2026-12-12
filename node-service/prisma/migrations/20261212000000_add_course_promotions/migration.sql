CREATE TABLE `course_promotions` (
    `id` VARCHAR(191) NOT NULL,
    `course_id` VARCHAR(191) NOT NULL,
    `created_by_id` VARCHAR(191) NOT NULL,
    `discount_percent` TINYINT UNSIGNED NOT NULL,
    `starts_at` DATETIME(3) NOT NULL,
    `ends_at` DATETIME(3) NOT NULL,
    `cancelled_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    INDEX `idx_course_promotions_window` (`course_id`, `cancelled_at`, `starts_at`, `ends_at`),
    INDEX `course_promotions_created_by_id_idx` (`created_by_id`),
    CONSTRAINT `course_promotions_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `course_promotions_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `ck_course_promotions_percent` CHECK (`discount_percent` BETWEEN 1 AND 99),
    CONSTRAINT `ck_course_promotions_window` CHECK (`starts_at` < `ends_at`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
