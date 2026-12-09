-- CreateTable
CREATE TABLE `mastery_queues` (
    `learnerId` VARCHAR(191) NOT NULL,
    `courseId` VARCHAR(191) NOT NULL,
    `maxSequence` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`learnerId`, `courseId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mastery_jobs` (
    `attemptId` VARCHAR(191) NOT NULL,
    `learnerId` VARCHAR(191) NOT NULL,
    `courseId` VARCHAR(191) NOT NULL,
    `sequence` INTEGER NOT NULL,
    `status` ENUM('PENDING', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `evidence` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `mastery_jobs_status_createdAt_idx`(`status`, `createdAt`),
    UNIQUE INDEX `mastery_jobs_learnerId_courseId_sequence_key`(`learnerId`, `courseId`, `sequence`),
    PRIMARY KEY (`attemptId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `mastery_jobs` ADD CONSTRAINT `mastery_jobs_attemptId_fkey` FOREIGN KEY (`attemptId`) REFERENCES `assessment_attempts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mastery_jobs` ADD CONSTRAINT `mastery_jobs_learnerId_courseId_fkey` FOREIGN KEY (`learnerId`, `courseId`) REFERENCES `mastery_queues`(`learnerId`, `courseId`) ON DELETE RESTRICT ON UPDATE CASCADE;
