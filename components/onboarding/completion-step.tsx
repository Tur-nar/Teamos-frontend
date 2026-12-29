"use client";

import { ArrowLeft, ArrowRight, LoaderCircle, Sparkles, UsersRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  FormError,
  OrganizationSummaryCard,
  StepHeading,
} from "@/components/onboarding/onboarding-progress";
import { cn } from "@/lib/utils";
import type { OrganizationSummary } from "@/types/organization";

type CompletionStepProps = {
  organization: OrganizationSummary;
  sentCount: number;
  failedCount: number;
  isCompleting: boolean;
  completionError: string | null;
  onBack: () => void;
  onFinish: () => void;
};

export function CompletionStep({
  organization,
  sentCount,
  failedCount,
  isCompleting,
  completionError,
  onBack,
  onFinish,
}: CompletionStepProps) {
  return (
    <>
      <StepHeading
        title="You’re ready to get started"
        description="Review your organisation, then finish setup to open your organisation dashboard."
      />
      <OrganizationSummaryCard organization={organization} />

      <div
        className={cn(
          "flex items-start gap-4 rounded-2xl border p-4 sm:p-5",
          failedCount > 0
            ? "border-destructive/20 bg-destructive/5"
            : "border-brand/20 bg-brand/5",
        )}
        role="status"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-background/80 text-brand">
          {failedCount > 0 ? (
            <UsersRound className="size-5" aria-hidden="true" />
          ) : (
            <Sparkles className="size-5" aria-hidden="true" />
          )}
        </span>
        <div>
          <p className="text-sm font-semibold">
            {failedCount > 0
              ? "A couple of invites need attention"
              : "Your organisation is ready"}
          </p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {failedCount > 0
              ? `${failedCount} invitation${failedCount === 1 ? "" : "s"} could not be sent. Review them to retry, or finish without them.`
              : sentCount > 0
                ? `${sentCount} invitation${sentCount === 1 ? "" : "s"} sent. You can invite more teammates later.`
                : "You can invite teammates at any time from your organisation."}
          </p>
        </div>
      </div>

      {completionError ? <FormError>{completionError}</FormError> : null}

      <div className="flex flex-col-reverse gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button
          className="h-11 rounded-xl px-4"
          variant="outline"
          type="button"
          disabled={isCompleting}
          onClick={onBack}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Review invitations
        </Button>
        <Button
          className="h-11 justify-between rounded-xl bg-brand px-5 text-brand-foreground hover:bg-brand-hover"
          type="button"
          disabled={isCompleting}
          onClick={onFinish}
        >
          {isCompleting ? (
            <>
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
              Finishing setup
            </>
          ) : (
            <>
              Finish setup
              <ArrowRight className="size-4" aria-hidden="true" />
            </>
          )}
        </Button>
      </div>
    </>
  );
}
