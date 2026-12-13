import { Badge } from "@/components/ui/badge";

import type { AdaptivePathLesson } from "../types/learning-course";
import styles from "./learning-workspace.module.css";

export function LessonPathLabels({
  className,
  isNext,
  reasons,
}: {
  className?: string;
  isNext: boolean;
  reasons?: AdaptivePathLesson["reasons"];
}) {
  if (!isNext && !reasons?.length) return null;

  const badgeClass =
    "max-w-full whitespace-normal px-2 text-xs font-medium [overflow-wrap:anywhere]";

  return (
    <span className={`flex flex-wrap gap-1.5 ${className ?? ""}`}>
      {isNext && (
        <Badge className={badgeClass} variant="action">
          Next lesson
        </Badge>
      )}
      {reasons?.map(({ action, skillId, skillName }) => (
        <Badge
          className={`${badgeClass} ${styles.pathReason}`}
          data-action={action}
          key={`${action}:${skillId}`}
          variant={action === "BUILD_SKILL" ? "danger" : "warning"}
        >
          {action === "BUILD_SKILL" ? "Weak skill" : "Review skill"} ·{" "}
          {skillName}
        </Badge>
      ))}
    </span>
  );
}
