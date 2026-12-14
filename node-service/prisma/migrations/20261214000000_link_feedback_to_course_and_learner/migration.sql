-- Rebuild the table because TiDB cannot drop a clustered primary key in place.
CREATE TABLE `learner_course_feedback_v2` (
    `courseId` VARCHAR(191) NOT NULL,
    `learnerId` VARCHAR(191) NOT NULL,
    `rating` INTEGER NOT NULL,
    `comment` TEXT NULL,
    `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`courseId`, `learnerId`),
    INDEX `learner_course_feedback_learnerId_idx` (`learnerId`),
    CONSTRAINT `learner_course_feedback_courseId_fkey`
        FOREIGN KEY (`courseId`) REFERENCES `courses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `learner_course_feedback_learnerId_fkey`
        FOREIGN KEY (`learnerId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Required target keys make the copy fail if a legacy association cannot be resolved.
INSERT INTO `learner_course_feedback_v2` (`courseId`, `learnerId`, `rating`, `comment`, `submittedAt`, `updatedAt`)
SELECT enrollment.`courseId`, enrollment.`userId`, feedback.`rating`, feedback.`comment`, feedback.`submittedAt`, feedback.`updatedAt`
FROM `learner_course_feedback` AS feedback
LEFT JOIN `course_certificates` AS certificate ON certificate.`id` = feedback.`certificateId`
LEFT JOIN `enrollments` AS enrollment ON enrollment.`id` = certificate.`enrollmentId`;

RENAME TABLE `learner_course_feedback` TO `learner_course_feedback_legacy`,
    `learner_course_feedback_v2` TO `learner_course_feedback`;

DROP TABLE `learner_course_feedback_legacy`;
