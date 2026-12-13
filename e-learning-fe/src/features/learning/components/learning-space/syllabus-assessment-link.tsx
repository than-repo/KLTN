import { ClipboardList } from "lucide-react";

import type { AdaptivePathAssessment } from "../../types/learning-course";
import styles from "../learning-workspace.module.css";
import { SyllabusRow } from "./syllabus-row";

export function SyllabusAssessmentLink({
  active,
  assessment,
  courseSlug,
  onNavigate,
}: {
  active?: boolean;
  assessment: AdaptivePathAssessment;
  courseSlug: string;
  onNavigate?: () => void;
}) {
  return (
    <SyllabusRow
      active={active}
      href={`/courses/${courseSlug}/learn?assessment=${encodeURIComponent(assessment.id)}`}
      onNavigate={onNavigate}
    >
      <AssessmentLabel assessment={assessment} />
    </SyllabusRow>
  );
}

export function SyllabusAssessmentName({
  active,
  assessment,
}: {
  active?: boolean;
  assessment: AdaptivePathAssessment;
}) {
  return (
    <SyllabusRow active={active}>
      <AssessmentLabel assessment={assessment} />
    </SyllabusRow>
  );
}

function AssessmentLabel({
  assessment,
}: {
  assessment: AdaptivePathAssessment;
}) {
  return (
    <>
      <ClipboardList aria-hidden="true" className={styles.quizIcon} size={16} />
      <span className="grid min-w-0 gap-0.5">
        <span className="wrap-anywhere">{assessment.title}</span>
        <span className="text-xs text-muted-foreground">
          {assessment.isCertificateQuiz ? "Certificate quiz" : "Quiz"}
        </span>
      </span>
    </>
  );
}
