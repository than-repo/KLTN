-- Run Prisma migrations before starting Spring on a new shared database.
-- A fresh Flyway history starts here; an existing one retains its original V1.
CREATE TEMPORARY TABLE prisma_wishlist_schema_check (
    required_constraints INT NOT NULL,
    CONSTRAINT run_prisma_migrations_before_flyway CHECK (required_constraints = 3)
);

INSERT INTO prisma_wishlist_schema_check (required_constraints)
SELECT COUNT(*)
FROM information_schema.table_constraints
WHERE table_schema = DATABASE() AND table_name = 'wishlist'
  AND (
    (constraint_type = 'UNIQUE' AND constraint_name = 'uk_wishlist_user_course')
    OR (constraint_type = 'FOREIGN KEY' AND constraint_name IN ('fk_wishlist_user', 'fk_wishlist_course'))
  );

DROP TEMPORARY TABLE prisma_wishlist_schema_check;
