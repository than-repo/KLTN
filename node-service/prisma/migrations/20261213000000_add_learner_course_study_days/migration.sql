CREATE TABLE `learner_course_study_days` (
    `learnerId` VARCHAR(191) NOT NULL,
    `courseId` VARCHAR(191) NOT NULL,
    `activityDate` DATE NOT NULL,
    `activeMilliseconds` INTEGER NOT NULL DEFAULT 0,
    `heartbeatAt` DATETIME(3) NOT NULL,
    `heartbeatCursor` CHAR(36) NOT NULL,

    INDEX `learner_course_study_days_courseId_idx`(`courseId`),
    PRIMARY KEY (`learnerId`, `courseId`, `activityDate`),
    CONSTRAINT `learner_course_study_days_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `learner_course_study_days_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
