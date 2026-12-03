-- Flyway V1 already created these named constraints on legacy databases.
-- Apply any missing definitions in one ALTER so rejected data leaves the table intact.
SET @wishlist_changes = CONCAT_WS(', ',
    IF(EXISTS(
        SELECT 1 FROM information_schema.statistics
        WHERE table_schema = DATABASE() AND table_name = 'wishlist'
          AND index_name = 'uk_wishlist_user_course'
    ), NULL, 'ADD CONSTRAINT `uk_wishlist_user_course` UNIQUE (`user_id`, `course_id`)'),
    IF(EXISTS(
        SELECT 1 FROM information_schema.statistics
        WHERE table_schema = DATABASE() AND table_name = 'wishlist'
          AND index_name = 'idx_wishlist_user_id'
    ), NULL, 'ADD INDEX `idx_wishlist_user_id` (`user_id`)'),
    IF(EXISTS(
        SELECT 1 FROM information_schema.statistics
        WHERE table_schema = DATABASE() AND table_name = 'wishlist'
          AND index_name = 'idx_wishlist_course_id'
    ), NULL, 'ADD INDEX `idx_wishlist_course_id` (`course_id`)'),
    IF(EXISTS(
        SELECT 1 FROM information_schema.referential_constraints
        WHERE constraint_schema = DATABASE() AND table_name = 'wishlist'
          AND constraint_name = 'fk_wishlist_user'
    ), NULL, 'ADD CONSTRAINT `fk_wishlist_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE'),
    IF(EXISTS(
        SELECT 1 FROM information_schema.referential_constraints
        WHERE constraint_schema = DATABASE() AND table_name = 'wishlist'
          AND constraint_name = 'fk_wishlist_course'
    ), NULL, 'ADD CONSTRAINT `fk_wishlist_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE')
);

SET @wishlist_ddl = IF(
    @wishlist_changes = '',
    'SELECT 1',
    CONCAT('ALTER TABLE `wishlist` ', @wishlist_changes)
);
PREPARE wishlist_statement FROM @wishlist_ddl;
EXECUTE wishlist_statement;
DEALLOCATE PREPARE wishlist_statement;
