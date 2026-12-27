-- Restricted runtime account for the isolated local Compose database.
CREATE USER 'runtime'@'%' IDENTIFIED BY 'disposable-runtime';
GRANT SELECT, INSERT, UPDATE, DELETE ON elearning_test.* TO 'runtime'@'%';
