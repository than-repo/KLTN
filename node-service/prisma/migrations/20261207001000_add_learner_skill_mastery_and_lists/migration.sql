-- CreateTable
CREATE TABLE `learner_skill_mastery` (
    `learnerId` VARCHAR(191) NOT NULL,
    `courseId` VARCHAR(191) NOT NULL,
    `skillId` VARCHAR(191) NOT NULL,
    `prior` DOUBLE NOT NULL,
    `learns` DOUBLE NOT NULL,
    `guesses` DOUBLE NOT NULL,
    `slips` DOUBLE NOT NULL,
    `masteryScore` DOUBLE NOT NULL,
    `rollingAccuracy` DOUBLE NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `learner_skill_mastery_courseId_skillId_idx`(`courseId`, `skillId`),
    PRIMARY KEY (`learnerId`, `courseId`, `skillId`),
    CONSTRAINT `learner_skill_mastery_probabilities_check` CHECK (
        `prior` > 0 AND `prior` < 1
        AND `learns` > 0 AND `learns` < 1
        AND `guesses` > 0 AND `slips` > 0 AND `guesses` + `slips` < 1
        AND `masteryScore` BETWEEN 0 AND 1
        AND (`rollingAccuracy` IS NULL OR `rollingAccuracy` BETWEEN 0 AND 1)
    )
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `learner_skill_mastery_history` (
    `learnerId` VARCHAR(191) NOT NULL,
    `courseId` VARCHAR(191) NOT NULL,
    `skillId` VARCHAR(191) NOT NULL,
    `jobSequence` INTEGER NOT NULL,
    `prior` DOUBLE NOT NULL,
    `learns` DOUBLE NOT NULL,
    `guesses` DOUBLE NOT NULL,
    `slips` DOUBLE NOT NULL,
    `masteryAfter` DOUBLE NOT NULL,
    `rollingAccuracy` DOUBLE NULL,
    `usedFallback` BOOLEAN NOT NULL,
    `predictions` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `learner_skill_mastery_history_learnerId_courseId_jobSequence_idx`(`learnerId`, `courseId`, `jobSequence`),
    PRIMARY KEY (`learnerId`, `courseId`, `skillId`, `jobSequence`),
    CONSTRAINT `learner_skill_mastery_history_probabilities_check` CHECK (
        `prior` > 0 AND `prior` < 1
        AND `learns` > 0 AND `learns` < 1
        AND `guesses` > 0 AND `slips` > 0 AND `guesses` + `slips` < 1
        AND `masteryAfter` BETWEEN 0 AND 1
        AND (`rollingAccuracy` IS NULL OR `rollingAccuracy` BETWEEN 0 AND 1)
    ),
    CONSTRAINT `learner_skill_mastery_history_predictions_check` CHECK (JSON_TYPE(`predictions`) = 'ARRAY')
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `learner_skill_adaptive_lists` (
    `learnerId` VARCHAR(191) NOT NULL,
    `courseId` VARCHAR(191) NOT NULL,
    `skillId` VARCHAR(191) NOT NULL,
    `status` ENUM('NONE', 'WEAKNESS', 'REVIEW') NOT NULL DEFAULT 'NONE',
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `learner_skill_adaptive_lists_learnerId_courseId_status_idx`(`learnerId`, `courseId`, `status`),
    INDEX `learner_skill_adaptive_lists_courseId_skillId_idx`(`courseId`, `skillId`),
    PRIMARY KEY (`learnerId`, `courseId`, `skillId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `skills_course_id_id_key` ON `skills`(`course_id`, `id`);

-- AddForeignKey
ALTER TABLE `learner_skill_mastery` ADD CONSTRAINT `learner_skill_mastery_learnerId_courseId_fkey` FOREIGN KEY (`learnerId`, `courseId`) REFERENCES `enrollments`(`userId`, `courseId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learner_skill_mastery` ADD CONSTRAINT `learner_skill_mastery_courseId_skillId_fkey` FOREIGN KEY (`courseId`, `skillId`) REFERENCES `skills`(`course_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learner_skill_mastery_history` ADD CONSTRAINT `learner_skill_mastery_history_learnerId_courseId_skillId_fkey` FOREIGN KEY (`learnerId`, `courseId`, `skillId`) REFERENCES `learner_skill_mastery`(`learnerId`, `courseId`, `skillId`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learner_skill_mastery_history` ADD CONSTRAINT `learner_skill_mastery_history_job_fkey` FOREIGN KEY (`learnerId`, `courseId`, `jobSequence`) REFERENCES `mastery_jobs`(`learnerId`, `courseId`, `sequence`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learner_skill_adaptive_lists` ADD CONSTRAINT `learner_skill_adaptive_lists_learnerId_courseId_fkey` FOREIGN KEY (`learnerId`, `courseId`) REFERENCES `enrollments`(`userId`, `courseId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learner_skill_adaptive_lists` ADD CONSTRAINT `learner_skill_adaptive_lists_courseId_skillId_fkey` FOREIGN KEY (`courseId`, `skillId`) REFERENCES `skills`(`course_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;
