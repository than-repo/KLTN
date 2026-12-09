import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import {
  UNASSESSED_SKILL,
  type CalculateSkillMastery,
  type ClassificationPolicy,
  type IMasteryJobRepository,
  type MasteryEvidenceAnswer,
  type MasteryQueueKey,
  type SkillClassification,
} from '../interfaces/mastery-job.repository.interface';

const classificationSelect = {
  status: true,
  pendingAnswerCount: true,
  evaluatedAnswerCount: true,
  evaluatedMastery: true,
  evaluatedAt: true,
  lastOkayMastery: true,
  lastOkayAt: true,
} satisfies Prisma.LearnerSkillAdaptiveListSelect;

@Injectable()
export class MasteryJobRepository implements IMasteryJobRepository {
  constructor(private readonly prisma: PrismaService) {}

  async assign(attemptId: string): Promise<MasteryQueueKey | null> {
    const attempt = await this.prisma.assessmentAttempt.findFirst({
      where: {
        id: attemptId,
        status: { in: ['PASSED', 'FAILED'] },
        submittedAt: { not: null },
        assessment: { type: 'QUIZ' },
      },
      select: {
        learnerId: true,
        assessment: { select: { courseId: true } },
        answers: {
          where: { isCorrect: { not: null } },
          select: { questionId: true, isCorrect: true },
        },
        questions: {
          orderBy: { position: 'asc' },
          select: {
            questionId: true,
            position: true,
            question: {
              select: {
                skills: {
                  where: { isActive: true, deletedAt: null },
                  select: { id: true, courseId: true, canonicalName: true },
                },
              },
            },
          },
        },
      },
    });
    if (!attempt) return null;

    const queue = {
      learnerId: attempt.learnerId,
      courseId: attempt.assessment.courseId,
    };
    const correctness = new Map(
      attempt.answers.map((answer) => [answer.questionId, answer.isCorrect]),
    );
    const evidence: MasteryEvidenceAnswer[] = [];
    for (const question of attempt.questions) {
      const correct = correctness.get(question.questionId);
      if (typeof correct !== 'boolean') continue;
      for (const skill of question.question.skills) {
        if (skill.courseId !== queue.courseId) continue;
        evidence.push({
          skillId: skill.id,
          skillName: skill.canonicalName,
          orderId: question.position,
          correct: correct ? 1 : 0,
        });
      }
    }

    await this.prisma.$transaction(
      async (tx) => {
        // The upsert locks the queue row, serializing assignment with processing.
        await tx.$executeRaw`
        INSERT INTO mastery_queues (learnerId, courseId, maxSequence)
        VALUES (${queue.learnerId}, ${queue.courseId}, 0)
        ON DUPLICATE KEY UPDATE maxSequence = maxSequence
      `;
        if (
          await tx.masteryJob.findUnique({
            where: { attemptId },
            select: { attemptId: true },
          })
        )
          return;

        const { maxSequence: sequence } = await tx.masteryQueue.update({
          where: { learnerId_courseId: queue },
          data: { maxSequence: { increment: 1 } },
          select: { maxSequence: true },
        });
        await tx.masteryJob.create({
          data: {
            ...queue,
            attemptId,
            sequence,
            evidence: evidence.map((answer) => ({ ...answer })),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return queue;
  }

  findRunnableQueues(limit: number): Promise<MasteryQueueKey[]> {
    return this.prisma.$queryRaw<MasteryQueueKey[]>`
      SELECT job.learnerId, job.courseId FROM mastery_jobs job
      WHERE job.status = 'PENDING' AND NOT EXISTS (
        SELECT 1 FROM mastery_jobs earlier
        WHERE earlier.learnerId = job.learnerId AND earlier.courseId = job.courseId
          AND earlier.sequence < job.sequence AND earlier.status <> 'COMPLETED'
      )
      ORDER BY job.createdAt, job.attemptId LIMIT ${limit}
    `;
  }

  async findPendingHead(queue: MasteryQueueKey): Promise<string | null> {
    const job = await this.prisma.masteryJob.findFirst({
      where: { ...queue, status: { not: 'COMPLETED' } },
      orderBy: { sequence: 'asc' },
      select: { attemptId: true, status: true },
    });
    return job?.status === 'PENDING' ? job.attemptId : null;
  }

  async process(
    queue: MasteryQueueKey,
    attemptId: string,
    policy: ClassificationPolicy,
    calculate: CalculateSkillMastery,
  ): Promise<void> {
    await this.withQueueLock(queue, async (tx, policyKey) => {
      const job = await tx.masteryJob.findFirst({
        where: { ...queue, status: { not: 'COMPLETED' } },
        orderBy: { sequence: 'asc' },
        include: { attempt: { select: { submittedAt: true } } },
      });
      if (job?.attemptId !== attemptId || job.status !== 'PENDING') return;
      if (!job.attempt.submittedAt)
        throw new Error('Mastery job has no submission date.');

      await this.refreshClassification(tx, queue, policyKey, policy);
      const evidenceBySkill = new Map<string, MasteryEvidenceAnswer[]>();
      for (const answer of this.parseEvidence(job.evidence)) {
        const answers = evidenceBySkill.get(answer.skillId) ?? [];
        answers.push(answer);
        evidenceBySkill.set(answer.skillId, answers);
      }
      for (const [skillId, answers] of evidenceBySkill) {
        const key = { ...queue, skillId };
        const where = { learnerId_courseId_skillId: key };
        const previous = await tx.learnerSkillMastery.findUnique({ where });
        const result = calculate(
          answers,
          queue.learnerId,
          previous && {
            parameters: {
              prior: previous.prior,
              learns: previous.learns,
              guesses: previous.guesses,
              slips: previous.slips,
            },
            masteryScore: previous.masteryAfterLearning,
            rollingAccuracy: previous.rollingAccuracy,
          },
        );
        const final = result.predictions.at(-1);
        if (!final) continue;

        const rollingAccuracy = result.adaptiveMastery?.rollingAccuracy ?? null;
        const current = {
          ...result.parameters,
          rollingAccuracy,
          masteryBefore: final.masteryBefore,
          predictedCorrect: final.predictedCorrect,
          masteryAfterAnswer: final.masteryAfterAnswer,
          masteryAfterLearning: result.masteryAfter,
        };
        await tx.learnerSkillMastery.upsert({
          where,
          create: { ...key, ...current },
          update: current,
        });
        await tx.learnerSkillMasteryHistory.create({
          data: {
            ...key,
            ...result.parameters,
            rollingAccuracy,
            jobSequence: job.sequence,
            masteryAfter: result.masteryAfter,
            usedFallback: result.usedFallback,
            predictions: result.predictions.map((prediction) => ({
              ...prediction,
            })),
          },
        });

        const previousClassification =
          await tx.learnerSkillAdaptiveList.findUnique({
            where,
            select: classificationSelect,
          });
        const classification = policy.evaluate(
          previousClassification ?? UNASSESSED_SKILL,
          {
            answerCount: result.predictions.length,
            mastery: result.masteryAfter,
            submittedAt: job.attempt.submittedAt,
          },
        );
        await tx.learnerSkillAdaptiveList.upsert({
          where,
          create: { ...key, ...classification },
          update: classification,
        });
      }
      await tx.masteryJob.update({
        where: { attemptId },
        data: { status: 'COMPLETED' },
      });
    });
  }

  async fail(attemptId: string): Promise<boolean> {
    // Take the same queue lock as processing so a concurrent success wins over a stale failure.
    const queue = await this.prisma.masteryJob.findUnique({
      where: { attemptId },
      select: { learnerId: true, courseId: true },
    });
    if (!queue) return false;
    const count = await this.withQueueLock(queue, async (tx) => {
      const result = await tx.masteryJob.updateMany({
        where: { attemptId, status: 'PENDING' },
        data: { status: 'FAILED' },
      });
      return result.count;
    });
    return count === 1;
  }

  async ensureClassification(
    queue: MasteryQueueKey,
    policy: ClassificationPolicy,
  ): Promise<void> {
    const record = await this.prisma.masteryQueue.findUnique({
      where: { learnerId_courseId: queue },
      select: { classificationPolicy: true },
    });
    if (!record || record.classificationPolicy === policy.key) return;

    await this.withQueueLock(queue, (tx, policyKey) =>
      this.refreshClassification(tx, queue, policyKey, policy),
    );
  }

  private withQueueLock<T>(
    queue: MasteryQueueKey,
    run: (tx: Prisma.TransactionClient, policyKey: string | null) => Promise<T>,
  ): Promise<T | undefined> {
    return this.prisma.$transaction(
      async (tx) => {
        const [row] = await tx.$queryRaw<
          { classificationPolicy: string | null }[]
        >`
        SELECT classificationPolicy FROM mastery_queues
        WHERE learnerId = ${queue.learnerId} AND courseId = ${queue.courseId} FOR UPDATE
      `;
        if (!row) return undefined;
        return run(tx, row.classificationPolicy);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        timeout: 15_000,
      },
    );
  }

  private async refreshClassification(
    tx: Prisma.TransactionClient,
    queue: MasteryQueueKey,
    policyKey: string | null,
    policy: ClassificationPolicy,
  ): Promise<void> {
    if (policyKey === policy.key) return;

    const history = await tx.learnerSkillMasteryHistory.findMany({
      where: { ...queue, job: { status: 'COMPLETED' } },
      orderBy: { jobSequence: 'asc' },
      select: {
        skillId: true,
        masteryAfter: true,
        predictions: true,
        job: { select: { attempt: { select: { submittedAt: true } } } },
      },
    });
    const states = new Map<string, SkillClassification>();
    for (const result of history) {
      const submittedAt = result.job.attempt.submittedAt;
      if (
        !submittedAt ||
        !Array.isArray(result.predictions) ||
        result.predictions.length === 0
      )
        continue;
      const previous = states.get(result.skillId) ?? UNASSESSED_SKILL;
      states.set(
        result.skillId,
        policy.evaluate(previous, {
          answerCount: result.predictions.length,
          mastery: result.masteryAfter,
          submittedAt,
        }),
      );
    }

    await tx.learnerSkillAdaptiveList.deleteMany({ where: queue });
    if (states.size > 0) {
      await tx.learnerSkillAdaptiveList.createMany({
        data: [...states].map(([skillId, state]) => ({
          ...queue,
          skillId,
          ...state,
        })),
      });
    }
    await tx.masteryQueue.update({
      where: { learnerId_courseId: queue },
      data: { classificationPolicy: policy.key },
    });
  }

  private parseEvidence(evidence: Prisma.JsonValue): MasteryEvidenceAnswer[] {
    if (!Array.isArray(evidence))
      throw new Error('Invalid mastery job evidence.');
    return evidence.map((answer) => {
      if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
        throw new Error('Invalid mastery job answer.');
      }
      const { skillId, skillName, orderId, correct } = answer;
      if (
        typeof skillId !== 'string' ||
        typeof skillName !== 'string' ||
        typeof orderId !== 'number' ||
        !Number.isSafeInteger(orderId) ||
        orderId < 0 ||
        (correct !== 0 && correct !== 1)
      ) {
        throw new Error('Invalid mastery job answer.');
      }
      return { skillId, skillName, orderId, correct };
    });
  }
}
