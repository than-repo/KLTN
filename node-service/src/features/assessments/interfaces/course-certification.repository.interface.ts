import type { LessonProgressRecord } from '../../learning/interfaces/learning-progress.repository.interface';

export const COURSE_CERTIFICATION_REPOSITORY = Symbol(
  'COURSE_CERTIFICATION_REPOSITORY',
);

export type CertificateLevel = 'PASS' | 'GOOD' | 'EXCELLENT';

export interface CertificationScope {
  learnerId: string;
  courseId: string;
}

export interface CertificateAward {
  averageScore: number;
  level: CertificateLevel;
}

export interface CourseCertificateRecord extends CertificateAward {
  id: string;
  learnerName: string;
  courseTitle: string;
  issuedAt: Date;
  feedbackSubmitted: boolean;
}

export interface CertificateQuizResult {
  id: string;
  attempts: { score: number | null; maxScore: number | null }[];
}

export interface CertificationProgressReader {
  getLessons(): Promise<LessonProgressRecord[]>;
  getRequiredQuizzes(): Promise<CertificateQuizResult[]>;
}

export interface CertificationSession extends CertificationProgressReader {
  issue(award: CertificateAward, progressPercentage: number): Promise<void>;
}

export type EvaluateCourseCertification = (
  session: CertificationSession,
) => Promise<boolean>;

export interface CourseFeedbackInput {
  rating: number;
  comment?: string;
}

export interface ICourseCertificationRepository {
  findCertificate(
    scope: CertificationScope,
  ): Promise<CourseCertificateRecord | null>;
  withIssuanceSession(
    scope: CertificationScope,
    decide: EvaluateCourseCertification,
  ): Promise<void>;
  saveFeedback(
    scope: CertificationScope,
    feedback: CourseFeedbackInput,
  ): Promise<boolean>;
}
