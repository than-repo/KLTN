import type { ComponentProps } from "react";

import { Badge } from "@/components/ui/badge";
import type { Difficulty } from "@/features/instructor/types/instructor-skill";

const difficulties = {
  EASY: { label: "Easy", variant: "success" },
  MEDIUM: { label: "Medium", variant: "warning" },
  HARD: { label: "Hard", variant: "danger" },
} as const satisfies Record<
  Difficulty,
  { label: string; variant: ComponentProps<typeof Badge>["variant"] }
>;

type SkillDifficultyBadgeProps = Omit<ComponentProps<typeof Badge>, "variant"> & {
  difficulty: Difficulty;
};

export function SkillDifficultyBadge({
  children,
  difficulty,
  ...props
}: SkillDifficultyBadgeProps) {
  const style = difficulties[difficulty];

  return (
    <Badge variant={style?.variant ?? "neutral"} {...props}>
      {children ?? style?.label ?? "Unknown"}
    </Badge>
  );
}
