-- CreateTable
CREATE TABLE `assessment_attempt_questions` (
    `attemptId` VARCHAR(191) NOT NULL,
    `questionId` VARCHAR(191) NOT NULL,
    `position` INTEGER NOT NULL,

    INDEX `assessment_attempt_questions_questionId_idx`(`questionId`),
    UNIQUE INDEX `assessment_attempt_questions_attemptId_position_key`(`attemptId`, `position`),
    PRIMARY KEY (`attemptId`, `questionId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `assessment_attempt_questions` ADD CONSTRAINT `assessment_attempt_questions_attemptId_fkey` FOREIGN KEY (`attemptId`) REFERENCES `assessment_attempts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assessment_attempt_questions` ADD CONSTRAINT `assessment_attempt_questions_questionId_fkey` FOREIGN KEY (`questionId`) REFERENCES `assessment_questions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
