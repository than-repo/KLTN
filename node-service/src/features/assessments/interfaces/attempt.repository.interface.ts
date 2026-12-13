//src\features\assessments\interfaces\attempt.repository.interface.ts

import {
  AssessmentAttemptStatus,
  AssessmentStatus,
  AssessmentType,
  ProjectSubmissionStatus,
} from 'generated/prisma/enums';
import { AssessmentQuestionType } from './assessment-questions.repository.interface';
import type {
  CertificationProgressReader,
  EvaluateCourseCertification,
} from './course-certification.repository.interface';

import {
  AssessmentReviewContent,
  AssessmentReviewTiming,
} from 'generated/prisma/enums';
export interface LearnerCourseAssessmentListRecord {
  id: string;
  courseId: string;
  afterLesson: string | null;
  afterLessonContext: {
    isActive: boolean;
    deletedAt: Date | null;
    section: {
      courseId: string;
      isActive: boolean;
      deletedAt: Date | null;
    };
  } | null;

  title: string;
  description: string | null;
  type: AssessmentType;
  isCertificateQuiz: boolean;

  order: number;
  totalPoints: number;
  passingScore: number | null;

  maxAttempts: number | null;
  timeLimitMinutes: number | null;

  availableFrom: Date | null;
  availableUntil: Date | null;
}

export interface LearnerAssessmentEntryRecord {
  id: string;
  courseId: string;

  title: string;
  description: string | null;
  type: AssessmentType;
  isCertificateQuiz: boolean;
  status: AssessmentStatus;

  totalPoints: number;
  passingScore: number | null;

  maxAttempts: number | null;
  timeLimitMinutes: number | null;

  availableFrom: Date | null;
  availableUntil: Date | null;

  isActive: boolean;
  deletedAt: Date | null;
}

export interface LearnerAttemptSummaryRecord {
  id: string;
  assessmentId: string;
  learnerId: string;

  attemptNumber: number;
  status: AssessmentAttemptStatus;

  score: number | null;
  maxScore: number | null;
  passed: boolean;

  startedAt: Date;
  submittedAt: Date | null;
}

export interface CreateAttemptData {
  assessmentId: string;
  learnerId: string;
  attemptNumber: number;
  status: AssessmentAttemptStatus;
  score: number | null;
  maxScore: number | null;
  passed: boolean;
}

export interface CreateOrResumeAttemptTransactionData {
  assessmentId: string;
  learnerId: string;
  maxAttempts: number | null;
  status: AssessmentAttemptStatus;
  score: number | null;
  maxScore: number | null;
  passed: boolean;
}

export type CreateOrResumeAttemptTransactionResult =
  | {
      kind: 'CREATED' | 'RESUMED';
      attempt: CreatedAttemptRecord;
    }
  | {
      kind: 'MAX_ATTEMPTS_REACHED';
      attempt: null;
    };

export interface CreatedAttemptRecord {
  id: string;
  assessmentId: string;
  learnerId: string;

  attemptNumber: number;
  status: AssessmentAttemptStatus;

  score: number | null;
  maxScore: number | null;
  passed: boolean;

  startedAt: Date;
  submittedAt: Date | null;
}

export interface ActiveAttemptAssessmentRecord {
  id: string;
  courseId: string;

  title: string;
  description: string | null;

  type: AssessmentType;
  status: AssessmentStatus;

  totalPoints: number;
  passingScore: number | null;
  timeLimitMinutes: number | null;

  availableFrom: Date | null;
  availableUntil: Date | null;

  isActive: boolean;
  deletedAt: Date | null;
}

export interface ActiveAttemptQuestionRecord {
  id: string;
  questionText: string;
  type: AssessmentQuestionType;
  points: number;
  order: number;

  isActive: boolean;
  deletedAt: Date | null;

  /**
   * Optional answer key record.
   *
   * Service may use this to build safe options for MULTIPLE_CHOICE,
   * but must never expose correctOptionAnswer/correctTextAnswer directly.
   */
  answer?: {
    correctOptionAnswer: string | null;
    correctTextAnswer: string | null;
    wrongAnswers: unknown;
  } | null;
}

export interface ActiveAttemptSavedAnswerRecord {
  questionId: string;
  textAnswer: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ActiveAttemptDetailRecord {
  id: string;
  assessmentId: string;
  learnerId: string;

  attemptNumber: number;
  status: AssessmentAttemptStatus;

  score: number | null;
  maxScore: number | null;
  passed: boolean;

  startedAt: Date;
  submittedAt: Date | null;

  assessment: ActiveAttemptAssessmentRecord;
  questions: ActiveAttemptQuestionRecord[];
  savedAnswers: ActiveAttemptSavedAnswerRecord[];
}

export interface SaveAnswerAttemptContextRecord {
  id: string;
  assessmentId: string;
  learnerId: string;

  status: AssessmentAttemptStatus;
  startedAt: Date;

  assessment: {
    id: string;
    courseId: string;
    type: AssessmentType;
    status: AssessmentStatus;
    isActive: boolean;
    deletedAt: Date | null;
    timeLimitMinutes: number | null;

    availableFrom: Date | null;
    availableUntil: Date | null;
  };

  question: {
    id: string;
    assessmentId: string;
    type: AssessmentQuestionType;
    isActive: boolean;
    deletedAt: Date | null;

    answer?: {
      correctOptionAnswer: string | null;
      correctTextAnswer: string | null;
      wrongAnswers: unknown;
    } | null;
  } | null;
}

export interface SavedAttemptAnswerRecord {
  attemptId: string;
  questionId: string;
  textAnswer: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SubmitQuizAttemptQuestionRecord {
  id: string;
  questionText: string;
  type: AssessmentQuestionType;
  explanation: string | null;

  points: number;
  order: number;

  isActive: boolean;
  deletedAt: Date | null;

  answer: {
    correctOptionAnswer: string | null;
    correctTextAnswer: string | null;
    wrongAnswers: unknown;
  } | null;
}

export interface SubmitQuizAttemptAnswerRecord {
  id: string;
  questionId: string;
  textAnswer: string | null;
}

export interface SubmitQuizAttemptRecord {
  id: string;
  assessmentId: string;
  learnerId: string;

  attemptNumber: number;
  status: AssessmentAttemptStatus;

  score: number | null;
  maxScore: number | null;
  passed: boolean;

  startedAt: Date;
  submittedAt: Date | null;

  assessment: {
    id: string;
    courseId: string;

    title: string;
    type: AssessmentType;
    isCertificateQuiz: boolean;
    status: AssessmentStatus;

    isActive: boolean;
    deletedAt: Date | null;

    totalPoints: number;
    passingScore: number | null;

    maxAttempts: number | null;
    timeLimitMinutes: number | null;

    availableFrom: Date | null;
    availableUntil: Date | null;

    reviewTiming: string;
    reviewContent: string;
  };

  questions: SubmitQuizAttemptQuestionRecord[];
  savedAnswers: SubmitQuizAttemptAnswerRecord[];
  projectSubmission: { id: string } | null;
}

export interface GradedAttemptAnswerWrite {
  attemptAnswerId: string;
  isCorrect: boolean;
  pointsEarned: number;
}

export interface AttemptFinalizationWrite {
  status: AssessmentAttemptStatus;
  score: number;
  maxScore: number | null;
  passed: boolean;
  submittedAt: Date;
  gradedAnswers: GradedAttemptAnswerWrite[];
}

export interface FinalizedAttemptRecord {
  snapshot: SubmitQuizAttemptRecord;
  attempt: SubmittedAttemptRecord;
  gradedAnswers: GradedAttemptAnswerWrite[];
  certificateAwarded: boolean;
}

export type AttemptFinalizationCallback = (
  snapshot: SubmitQuizAttemptRecord,
) => AttemptFinalizationWrite | null;

export interface AttemptWriteContext {
  startedAt: Date;
  assessment: {
    timeLimitMinutes: number | null;
    availableFrom: Date | null;
    availableUntil: Date | null;
    status: AssessmentStatus;
    isActive: boolean;
    deletedAt: Date | null;
  };
}

export interface SubmittedAttemptRecord {
  id: string;
  assessmentId: string;
  learnerId: string;

  attemptNumber: number;
  status: AssessmentAttemptStatus;

  score: number | null;
  maxScore: number | null;
  passed: boolean;

  startedAt: Date;
  submittedAt: Date | null;
}
export interface AttemptResultQuestionRecord {
  id: string;
  questionText: string;
  type: AssessmentQuestionType;
  explanation: string | null;
  points: number;
  order: number;

  answer: {
    correctOptionAnswer: string | null;
    correctTextAnswer: string | null;
  } | null;
}

export interface AttemptResultAnswerRecord {
  questionId: string;
  textAnswer: string | null;
  isCorrect: boolean | null;
  pointsEarned: number | null;
}

export interface AttemptResultProjectSubmissionRecord {
  id: string;
  status: ProjectSubmissionStatus;

  githubUrl: string | null;
  deployUrl: string | null;
  documentUrl: string | null;
  note: string | null;

  score: number | null;
  feedback: string | null;

  submittedAt: Date;
  gradedAt: Date | null;
}

export interface AttemptResultRecord {
  id: string;
  assessmentId: string;
  learnerId: string;

  attemptNumber: number;
  status: AssessmentAttemptStatus;

  score: number | null;
  maxScore: number | null;
  passed: boolean;

  startedAt: Date;
  submittedAt: Date | null;

  assessment: {
    id: string;
    courseId: string;
    title: string;
    type: AssessmentType;
    status: AssessmentStatus;
    isActive: boolean;
    deletedAt: Date | null;

    maxAttempts: number | null;
    availableFrom: Date | null;
    availableUntil: Date | null;

    reviewTiming: AssessmentReviewTiming;
    reviewContent: AssessmentReviewContent;
  };

  questions: AttemptResultQuestionRecord[];
  answers: AttemptResultAnswerRecord[];

  projectSubmission: AttemptResultProjectSubmissionRecord | null;
}

export interface SubmitProjectAttemptRecord {
  id: string;
  assessmentId: string;
  learnerId: string;

  attemptNumber: number;
  status: AssessmentAttemptStatus;

  startedAt: Date;
  submittedAt: Date | null;

  assessment: {
    id: string;
    courseId: string;
    title: string;
    type: AssessmentType;
    status: AssessmentStatus;
    isActive: boolean;
    deletedAt: Date | null;
    timeLimitMinutes: number | null;

    availableFrom: Date | null;
    availableUntil: Date | null;
  };

  projectSubmission: {
    id: string;
  } | null;
}

export interface SubmitProjectWriteData {
  attemptId: string;
  githubUrl?: string | null;
  deployUrl?: string | null;
  documentUrl?: string | null;
  note?: string | null;
  submittedAt: Date;
}

export interface SubmittedProjectRecord {
  id: string;
  attemptId: string;

  status: ProjectSubmissionStatus;

  githubUrl: string | null;
  deployUrl: string | null;
  documentUrl: string | null;
  note: string | null;

  score: number | null;
  feedback: string | null;

  submittedAt: Date;
  gradedAt: Date | null;
}
export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export interface AttemptQuestionCandidate {
  id: string;
  difficulty: QuestionDifficulty;
  points: number;
}

export interface CreateAttemptWithQuestionsInput {
  attemptNumber: number;
  /** Selected question IDs in presentation order. */
  questionIds: readonly string[];
  maxScore: number | null;
}
export interface CreateOrResumeSessionResult {
  kind: 'CREATED' | 'RESUMED' | 'EXPIRED';
  attempt: CreatedAttemptRecord;
  assessment: CreateOrResumeAssessmentRecord;
}
export interface CreateOrResumeSession {
  getAssessment(): Promise<CreateOrResumeAssessmentRecord | null>;
  getCertificationProgress(): Promise<CertificationProgressReader | null>;
  findInProgressAttempt(): Promise<CreatedAttemptRecord | null>;
  findLatestAttemptNumber(): Promise<number | null>;
  findUnusedQuestions(): Promise<AttemptQuestionCandidate[]>;
  findAllQuestions(): Promise<AttemptQuestionCandidate[]>;
  createAttempt(
    input: CreateAttemptWithQuestionsInput,
    assertCanInsert: () => void,
  ): Promise<CreatedAttemptRecord | null>;
}

export interface CreateOrResumeAssessmentRecord extends LearnerAssessmentEntryRecord {
  easyQuestionCount: number | null;
  mediumQuestionCount: number | null;
  hardQuestionCount: number | null;
}
export type SaveAttemptAnswerResult =
  | { kind: 'ATTEMPT_NOT_IN_PROGRESS' }
  | { kind: 'QUESTION_NOT_ASSIGNED' }
  | { kind: 'SAVED'; answer: SavedAttemptAnswerRecord };

export interface IAttemptRepository {
  withCreateOrResumeSession<T>(
    scope: { courseId: string; assessmentId: string; learnerId: string },
    work: (session: CreateOrResumeSession) => Promise<T>,
  ): Promise<T | null>;

  findPublishedAssessmentsForLearnerCourse(
    courseId: string,
  ): Promise<LearnerCourseAssessmentListRecord[]>;
  findAssessmentForLearnerEntry(
    courseId: string,
    assessmentId: string,
  ): Promise<LearnerAssessmentEntryRecord | null>;

  findLearnerAttempts(
    assessmentId: string,
    learnerId: string,
  ): Promise<LearnerAttemptSummaryRecord[]>;
  findLearnerAttemptsPage(
    assessmentId: string,
    learnerId: string,
    skip: number,
    take: number,
  ): Promise<LearnerAttemptSummaryRecord[]>;
  findActiveAttempt(
    assessmentId: string,
    learnerId: string,
  ): Promise<LearnerAttemptSummaryRecord | null>;

  findLatestAttempt(
    assessmentId: string,
    learnerId: string,
  ): Promise<LearnerAttemptSummaryRecord | null>;

  createAttempt(data: CreateAttemptData): Promise<CreatedAttemptRecord>;

  findActiveAttemptDetail(
    courseId: string,
    assessmentId: string,
    attemptId: string,
    learnerId: string,
  ): Promise<ActiveAttemptDetailRecord | null>;

  findSaveAnswerContext(
    courseId: string,
    assessmentId: string,
    attemptId: string,
    questionId: string,
    learnerId: string,
  ): Promise<SaveAnswerAttemptContextRecord | null>;

  findExpiredAttemptIds(
    now: Date,
    afterId: string | null,
    limit: number,
  ): Promise<{ id: string }[]>;

  finalizeAttemptTransaction(
    attemptId: string,
    decide: AttemptFinalizationCallback,
    certify?: EvaluateCourseCertification,
  ): Promise<FinalizedAttemptRecord | null>;

  upsertAttemptAnswer(
    params: {
      attemptId: string;
      questionId: string;
      textAnswer: string;
    },
    assertAllowed: (
      context: AttemptWriteContext,
      currentSavedAt: Date | null,
    ) => void,
  ): Promise<SaveAttemptAnswerResult>;

  countLearnerAttempts(
    assessmentId: string,
    learnerId: string,
  ): Promise<number>;

  findAttemptResult(
    courseId: string,
    assessmentId: string,
    attemptId: string,
    learnerId: string,
  ): Promise<AttemptResultRecord | null>;

  countLearnerAttempts(
    assessmentId: string,
    learnerId: string,
  ): Promise<number>;

  findActiveAttempt(
    assessmentId: string,
    learnerId: string,
  ): Promise<LearnerAttemptSummaryRecord | null>;

  findProjectAttemptForSubmit(
    courseId: string,
    assessmentId: string,
    attemptId: string,
    learnerId: string,
  ): Promise<SubmitProjectAttemptRecord | null>;

  submitProjectTransaction(
    data: SubmitProjectWriteData,
    assertAllowed: (context: AttemptWriteContext) => void,
  ): Promise<SubmittedProjectRecord | null>;
}
