CREATE TABLE `email_outbox` (
    `id` VARCHAR(36) NOT NULL,
    `type` ENUM('PROMOTION', 'PAYMENT_RECEIPT') NOT NULL,
    `source_id` VARCHAR(191) NOT NULL,
    `recipient_id` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'SENT', 'SKIPPED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `attempts` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `claim_token` VARCHAR(36) NULL,
    `available_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `sent_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`),
    UNIQUE INDEX `uk_email_outbox_event` (`type`, `source_id`, `recipient_id`),
    INDEX `idx_email_outbox_pending` (`status`, `available_at`, `id`),
    INDEX `email_outbox_recipient_id_idx` (`recipient_id`),
    CONSTRAINT `email_outbox_recipient_id_fkey` FOREIGN KEY (`recipient_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
