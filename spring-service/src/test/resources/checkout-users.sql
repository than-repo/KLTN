CREATE TABLE IF NOT EXISTS users (id VARCHAR(191) PRIMARY KEY, fullName VARCHAR(191) NOT NULL);
INSERT INTO users (id, fullName) VALUES
    ('user-123', 'Checkout Learner'),
    ('history-payer', 'First Learner'),
    ('history-other-payer', 'Second Learner');
