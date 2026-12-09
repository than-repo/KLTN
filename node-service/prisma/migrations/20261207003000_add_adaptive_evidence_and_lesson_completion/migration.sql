ALTER TABLE `mastery_queues`
    ADD COLUMN `classificationPolicy` VARCHAR(64) NULL;

-- The old status rows had no evidence attached. Reset them before replaying history.
ALTER TABLE `learner_skill_adaptive_lists`
    MODIFY `status` ENUM('NONE', 'WEAKNESS', 'REVIEW', 'UNASSESSED', 'WEAK', 'OKAY') NOT NULL DEFAULT 'UNASSESSED',
    ADD COLUMN `pendingAnswerCount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `evaluatedAnswerCount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `evaluatedMastery` DOUBLE NULL,
    ADD COLUMN `evaluatedAt` DATETIME(3) NULL,
    ADD COLUMN `lastOkayMastery` DOUBLE NULL,
    ADD COLUMN `lastOkayAt` DATETIME(3) NULL;

UPDATE `learner_skill_adaptive_lists` SET `status` = 'UNASSESSED';

ALTER TABLE `learner_skill_adaptive_lists`
    MODIFY `status` ENUM('UNASSESSED', 'WEAK', 'OKAY', 'REVIEW') NOT NULL DEFAULT 'UNASSESSED',
    ADD CONSTRAINT `learner_skill_adaptive_lists_evidence_check` CHECK (
        `pendingAnswerCount` >= 0 AND `evaluatedAnswerCount` >= 0
        AND (`evaluatedMastery` IS NULL OR `evaluatedMastery` BETWEEN 0 AND 1)
        AND (`lastOkayMastery` IS NULL OR `lastOkayMastery` BETWEEN 0 AND 1)
    );

CREATE TABLE `learner_lesson_completions` (
    `learnerId` VARCHAR(191) NOT NULL,
    `lessonId` VARCHAR(191) NOT NULL,
    `firstCompletedAt` DATETIME(3) NOT NULL,
    `lastCompletedAt` DATETIME(3) NOT NULL,

    INDEX `learner_lesson_completions_lessonId_idx`(`lessonId`),
    PRIMARY KEY (`learnerId`, `lessonId`),
    CONSTRAINT `learner_lesson_completions_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `learner_lesson_completions_lessonId_fkey` FOREIGN KEY (`lessonId`) REFERENCES `lessons`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `learner_lesson_completions_dates_check` CHECK (`firstCompletedAt` <= `lastCompletedAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
