"use client";

import { InstructorModal } from "@/features/instructor/components/instructor-modal";
import type { ReviewDecisionStatus } from "../types/reviewer";
import {
  getReviewerDecisionDescription,
  getReviewerDecisionLabel,
} from "../utils/reviewer-format";

type ReviewerDecisionModalProps = {
  open: boolean;
  onClose: () => void;
  decision: ReviewDecisionStatus;
  note: string;
  submitting: boolean;
  error: string | null;
  onConfirm: () => void;
};

import {
  primaryReviewButton,
  secondaryReviewButton,
} from "./reviewer-list-controls";

export function ReviewerDecisionModal({
  open,
  onClose,
  decision,
  note,
  submitting,
  error,
  onConfirm,
}: ReviewerDecisionModalProps) {
  if (!open) return null;

  const label = getReviewerDecisionLabel(decision);
  const description = getReviewerDecisionDescription(decision);

  return (
    <InstructorModal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={label}
    >
      <div className="grid min-w-0 gap-4">
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        <div className="min-w-0 rounded-lg border border-border bg-background p-3">
          <p className="mb-1 text-sm font-semibold">Review note</p>
          <p className="max-h-60 overflow-y-auto whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere]">
            {note.trim() || "No note provided."}
          </p>
        </div>
        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-danger/40 bg-danger/5 p-3 text-sm"
          >
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            className={secondaryReviewButton}
            disabled={submitting}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className={primaryReviewButton}
            disabled={submitting}
            onClick={onConfirm}
            type="button"
          >
            {submitting ? "Submitting…" : "Submit decision"}
          </button>
        </div>
      </div>
    </InstructorModal>
  );
}
