CREATE TABLE `promotion_campaigns` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `created_by_id` VARCHAR(191) NOT NULL,
    `discount_percent` TINYINT UNSIGNED NOT NULL,
    `starts_at` DATETIME(3) NOT NULL,
    `ends_at` DATETIME(3) NOT NULL,
    `cancelled_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    INDEX `idx_promotion_campaigns_creator` (`created_by_id`, `created_at`, `id`),
    INDEX `idx_promotion_campaigns_window` (`cancelled_at`, `starts_at`, `ends_at`),
    CONSTRAINT `promotion_campaigns_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `ck_promotion_campaigns_percent` CHECK (`discount_percent` BETWEEN 1 AND 99),
    CONSTRAINT `ck_promotion_campaigns_window` CHECK (`starts_at` < `ends_at`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `promotion_campaign_courses` (
    `campaign_id` VARCHAR(191) NOT NULL,
    `course_id` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`campaign_id`, `course_id`),
    INDEX `idx_promotion_campaign_courses_course` (`course_id`, `campaign_id`),
    CONSTRAINT `promotion_campaign_courses_campaign_id_fkey` FOREIGN KEY (`campaign_id`) REFERENCES `promotion_campaigns` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `promotion_campaign_courses_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Preserve IDs so queued and sent emails still reference the same promotion.
START TRANSACTION;
INSERT INTO `promotion_campaigns`
    (`id`, `name`, `created_by_id`, `discount_percent`, `starts_at`, `ends_at`, `cancelled_at`, `created_at`, `updated_at`)
SELECT p.id, LEFT(CONCAT(p.discount_percent, '% off ', c.title), 120),
    p.created_by_id, p.discount_percent, p.starts_at, p.ends_at, p.cancelled_at, p.created_at, p.updated_at
FROM `course_promotions` p JOIN `courses` c ON c.id = p.course_id;

INSERT INTO `promotion_campaign_courses` (`campaign_id`, `course_id`)
SELECT id, course_id FROM `course_promotions`;
COMMIT;

DROP TABLE `course_promotions`;
