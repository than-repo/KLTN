-- Preserve the final mastery value and add the other fields from the latest prediction.
ALTER TABLE `learner_skill_mastery`
    DROP CHECK `learner_skill_mastery_probabilities_check`,
    RENAME COLUMN `masteryScore` TO `masteryAfterLearning`,
    ADD COLUMN `masteryBefore` DOUBLE NULL,
    ADD COLUMN `predictedCorrect` DOUBLE NULL,
    ADD COLUMN `masteryAfterAnswer` DOUBLE NULL,
    ADD CONSTRAINT `learner_skill_mastery_probabilities_check` CHECK (
        `prior` > 0 AND `prior` < 1
        AND `learns` > 0 AND `learns` < 1
        AND `guesses` > 0 AND `slips` > 0 AND `guesses` + `slips` < 1
        AND (`masteryBefore` IS NULL OR `masteryBefore` BETWEEN 0 AND 1)
        AND (`predictedCorrect` IS NULL OR `predictedCorrect` BETWEEN 0 AND 1)
        AND (`masteryAfterAnswer` IS NULL OR `masteryAfterAnswer` BETWEEN 0 AND 1)
        AND `masteryAfterLearning` BETWEEN 0 AND 1
        AND (`rollingAccuracy` IS NULL OR `rollingAccuracy` BETWEEN 0 AND 1)
    );

-- The learner and the course-scoped skill identify the owner of each row.
ALTER TABLE `learner_skill_mastery`
    DROP FOREIGN KEY `learner_skill_mastery_learnerId_courseId_fkey`,
    ADD CONSTRAINT `learner_skill_mastery_learnerId_fkey`
        FOREIGN KEY (`learnerId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `learner_skill_adaptive_lists`
    DROP FOREIGN KEY `learner_skill_adaptive_lists_learnerId_courseId_fkey`,
    ADD CONSTRAINT `learner_skill_adaptive_lists_learnerId_fkey`
        FOREIGN KEY (`learnerId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
