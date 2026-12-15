ALTER TABLE `learner_course_feedback`
    ADD COLUMN `publication` ENUM('PRIVATE', 'ANONYMOUS', 'IDENTIFIED') NOT NULL DEFAULT 'PRIVATE',
    ADD COLUMN `isHidden` BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX `learner_course_feedback_courseId_isHidden_submittedAt_idx`
    ON `learner_course_feedback`(`courseId`, `isHidden`, `submittedAt`);
