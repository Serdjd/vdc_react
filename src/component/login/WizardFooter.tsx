"use client";

import { Button, SubmitButton } from "@/component/ui/button";

/**
 * The footer of a wizard step (S5): one primary action, plus «Atrás» from the second step on.
 *
 * Step 1 has nothing to go back to, so `onBack` is absent and the primary action takes the whole
 * row. The last step passes `submitLabel` instead of `onNext`, so the primary becomes the submit of
 * the form the footer lives in and `SubmitButton` paints the pending label while the account is
 * being created. The buttons are the shared primitives (S8); this file only owns the arrangement.
 */
export function WizardFooter({
  backLabel,
  onBack,
  nextLabel,
  onNext,
  submitLabel,
  pendingLabel,
}: {
  backLabel: string;
  onBack?: () => void;
  nextLabel?: string;
  onNext?: () => void;
  submitLabel?: string;
  pendingLabel: string;
}) {
  return (
    <div className="mt-auto flex items-center gap-2.5 border-t border-border pt-3">
      {onBack && (
        <Button type="button" variant="tint" onClick={onBack}>
          {backLabel}
        </Button>
      )}
      {submitLabel ? (
        <SubmitButton
          label={submitLabel}
          pendingLabel={pendingLabel}
          variant="solid"
          className="flex-1"
        />
      ) : (
        <Button
          type="button"
          variant="solid"
          className="flex-1"
          onClick={onNext}
        >
          {nextLabel}
        </Button>
      )}
    </div>
  );
}
