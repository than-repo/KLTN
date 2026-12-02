CREATE TABLE checkout_idempotency (
    learner_id VARCHAR(191) NOT NULL,
    operation VARCHAR(32) NOT NULL,
    idempotency_key VARBINARY(128) NOT NULL,
    request_target VARCHAR(191) NOT NULL,
    response_json LONGTEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (learner_id, operation, idempotency_key)
) ENGINE=InnoDB;
