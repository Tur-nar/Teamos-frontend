"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  LoaderCircle,
  Plus,
  Trash2,
  UsersRound,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  OrganizationSummaryCard,
  StepHeading,
} from "@/components/onboarding/onboarding-progress";
import type {
  OrganizationInviteRole,
  OrganizationSummary,
} from "@/types/organization";

export type InviteDraft = {
  id: string;
  email: string;
  role: OrganizationInviteRole;
  state: "idle" | "sending" | "sent" | "error";
  error?: string;
};

type InviteStepProps = {
  organization: OrganizationSummary;
  invites: InviteDraft[];
  isSendingInvites: boolean;
  onAddInvite: () => void;
  onUpdateInvite: (id: string, field: "email" | "role", value: string) => void;
  onRemoveInvite: (id: string) => void;
  onBack: () => void;
  onContinue: (skip?: boolean) => void;
};

const inputClassName =
  "h-12 w-full rounded-xl border border-input/80 bg-background px-4 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/60 focus-visible:border-brand/50 focus-visible:ring-4 focus-visible:ring-brand/10 disabled:cursor-not-allowed disabled:opacity-60";

export function InviteStep({
  organization,
  invites,
  isSendingInvites,
  onAddInvite,
  onUpdateInvite,
  onRemoveInvite,
  onBack,
  onContinue,
}: InviteStepProps) {
  return (
    <>
      <StepHeading
        title="Invite your team"
        description="Add up to five teammates now, or skip this step and invite them later."
      />
      <OrganizationSummaryCard organization={organization} />

      <div className="space-y-4">
        {invites.map((invite, index) => (
          <fieldset
            className="grid gap-4 rounded-2xl border border-border/70 bg-background/75 p-4 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:p-5"
            key={invite.id}
          >
            <legend className="sr-only">Invitation {index + 1}</legend>
            <div className="flex items-center gap-2 sm:col-span-3">
              <span className="grid size-8 place-items-center rounded-lg bg-brand/10 text-brand">
                <UsersRound className="size-4" aria-hidden="true" />
              </span>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Teammate {String(index + 1).padStart(2, "0")}
              </p>
              {invite.state === "sent" ? (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                  <Check className="size-3" aria-hidden="true" />
                  Sent
                </span>
              ) : null}
            </div>
            <div className="space-y-2">
              <label
                className="text-xs font-medium text-muted-foreground"
                htmlFor={`invite-email-${invite.id}`}
              >
                Email address
              </label>
              <input
                id={`invite-email-${invite.id}`}
                className={inputClassName}
                type="email"
                autoComplete="email"
                placeholder="name@company.com"
                disabled={isSendingInvites || invite.state === "sent"}
                value={invite.email}
                onChange={(event) =>
                  onUpdateInvite(
                    invite.id,
                    "email",
                    event.currentTarget.value,
                  )
                }
                aria-invalid={Boolean(invite.error)}
              />
              {invite.error ? (
                <p className="text-sm text-destructive" role="alert">
                  {invite.error}
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              <label
                className="text-xs font-medium text-muted-foreground"
                htmlFor={`invite-role-${invite.id}`}
              >
                Role
              </label>
              <select
                id={`invite-role-${invite.id}`}
                className={inputClassName}
                disabled={isSendingInvites || invite.state === "sent"}
                value={invite.role}
                onChange={(event) =>
                  onUpdateInvite(invite.id, "role", event.currentTarget.value)
                }
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
                <option value="supervisor">Supervisor</option>
              </select>
            </div>
            <Button
              className="size-12 self-end rounded-xl text-muted-foreground"
              variant="outline"
              size="icon"
              type="button"
              aria-label={`Remove invitation ${index + 1}`}
              disabled={isSendingInvites || invite.state === "sent"}
              onClick={() => onRemoveInvite(invite.id)}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </fieldset>
        ))}
      </div>

      {invites.length < 5 ? (
        <Button
          className="h-10 rounded-xl border-dashed px-4 text-sm"
          variant="outline"
          type="button"
          disabled={isSendingInvites}
          onClick={onAddInvite}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add teammate
        </Button>
      ) : null}

      <div className="flex flex-col-reverse gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button
          className="h-11 rounded-xl px-4"
          variant="outline"
          type="button"
          disabled={isSendingInvites}
          onClick={onBack}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back
        </Button>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button
            className="h-11 rounded-xl px-4 text-muted-foreground"
            variant="ghost"
            type="button"
            disabled={isSendingInvites}
            onClick={() => onContinue(true)}
          >
            Skip for now
          </Button>
          <Button
            className="h-11 justify-between rounded-xl bg-brand px-5 text-brand-foreground hover:bg-brand-hover"
            type="button"
            disabled={isSendingInvites}
            onClick={() => onContinue(false)}
          >
            {isSendingInvites ? (
              <>
                <LoaderCircle
                  className="size-4 animate-spin"
                  aria-hidden="true"
                />
                Sending invitations
              </>
            ) : (
              <>
                Continue
                <ArrowRight className="size-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </div>
      </div>
    </>
  );
}
