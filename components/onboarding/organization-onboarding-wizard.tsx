"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";

import { APP_ROUTES } from "@/constants/routes";
import { useCompleteOnboarding, useUploadOrgLogo } from "@/hooks/use-auth";
import {
  useCreateOrganization,
  useInviteMember,
  useSetActiveOrganization,
  useUpdateOrgBranding,
} from "@/hooks/use-organization";
import { DotPattern } from "@/components/ui/dot-pattern";
import { Card, CardContent } from "@/components/ui/card";
import { SetupProgress } from "@/components/onboarding/onboarding-progress";
import { WorkspaceStep } from "@/components/onboarding/workspace-step";
import {
  InviteStep,
  type InviteDraft,
} from "@/components/onboarding/invite-step";
import { CompletionStep } from "@/components/onboarding/completion-step";
import type {
  OrganizationInviteRole,
  OrganizationSummary,
  WorkspaceSetupValues,
} from "@/types/organization";

const emailSchema = z.email("Enter a valid email address.");

function isSlugConflict(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message === "Organization already exists" ||
    error.message === "Organization slug already taken"
  );
}

export function OrganizationOnboardingWizard() {
  const router = useRouter();
  const { mutateAsync: uploadOrgLogo } = useUploadOrgLogo();
  const { mutateAsync: createOrganization } = useCreateOrganization();
  const { mutateAsync: setActiveOrganization } = useSetActiveOrganization();
  const { mutate: updateOrgBranding, isPending: isUpdatingBrandColor } =
    useUpdateOrgBranding();
  const { mutateAsync: inviteMember } = useInviteMember();
  const { mutate: completeOnboarding, isPending: isCompleting } =
    useCompleteOnboarding();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [organization, setOrganization] =
    useState<OrganizationSummary | null>(null);
  const [isSettingUp, setIsSettingUp] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [brandColorUpdateError, setBrandColorUpdateError] = useState<
    string | null
  >(null);
  const [invites, setInvites] = useState<InviteDraft[]>([]);
  const [isSendingInvites, setIsSendingInvites] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);

  async function handleSetupWorkspace(
    values: WorkspaceSetupValues,
    logoFile: File | null,
  ) {
    if (organization) {
      setStep(2);
      return;
    }

    setIsSettingUp(true);
    setSetupError(null);

    try {
      let logoUrl: string | undefined;
      if (logoFile) {
        logoUrl = await uploadOrgLogo(logoFile);
      }

      let created: OrganizationSummary;
      try {
        created = await createOrganization({
          ...values,
          ...(logoUrl ? { logo: logoUrl } : {}),
        });
      } catch (error) {
        if (!isSlugConflict(error)) {
          throw error;
        }
        toast.info("Organisation URL adjusted", {
          description:
            "That URL was already in use, so a unique URL was generated.",
        });
        created = await createOrganization({
          ...values,
          slug: `${values.slug}-${crypto.randomUUID().slice(0, 8)}`,
          ...(logoUrl ? { logo: logoUrl } : {}),
        });
      }

      await setActiveOrganization({ organizationId: created.id });
      setOrganization(created);
      toast.success("Organisation created");
      setStep(2);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Organisation setup could not be completed.";
      setSetupError(message);
      toast.error("Organisation setup failed", { description: message });
    } finally {
      setIsSettingUp(false);
    }
  }

  function handleSaveBrandColor(brandColor: string) {
    setBrandColorUpdateError(null);
    updateOrgBranding(
      { brandColor },
      {
        onSuccess: (updated) => {
          setOrganization((current) =>
            current ? { ...current, brandColor: updated.brandColor } : current,
          );
          toast.success("Organisation colour saved");
        },
        onError: (error: Error) => {
          setBrandColorUpdateError(error.message);
          toast.error("Organisation colour could not be saved", {
            description: error.message,
          });
        },
      },
    );
  }

  function addInvite() {
    setInvites((current) => {
      if (current.length >= 5) {
        return current;
      }

      return [
        ...current,
        {
          id: crypto.randomUUID(),
          email: "",
          role: "member",
          state: "idle",
        },
      ];
    });
  }

  function updateInvite(id: string, field: "email" | "role", value: string) {
    setInvites((current) =>
      current.map((invite) =>
        invite.id === id
          ? {
              ...invite,
              [field]:
                field === "role" ? (value as OrganizationInviteRole) : value,
              state: invite.state === "sent" ? "sent" : "idle",
              error: undefined,
            }
          : invite,
      ),
    );
  }

  function removeInvite(id: string) {
    setInvites((current) => current.filter((invite) => invite.id !== id));
  }

  async function handleContinueInvites(skip = false) {
    if (isSendingInvites || !organization) {
      return;
    }

    if (skip) {
      toast.info("Invitations skipped", {
        description: "You can invite teammates later from your organisation.",
      });
      setStep(3);
      return;
    }

    setIsSendingInvites(true);
    try {
      const pending = invites.filter(
        (invite) => invite.email.trim() && invite.state !== "sent",
      );

      for (const invite of pending) {
        const email = invite.email.trim();
        const parsedEmail = emailSchema.safeParse(email);
        if (!parsedEmail.success) {
          toast.error("Invitation email is invalid", {
            description: `${email}: Enter a valid email address.`,
          });
          setInvites((current) =>
            current.map((item) =>
              item.id === invite.id
                ? {
                    ...item,
                    state: "error",
                    error: "Enter a valid email address.",
                  }
                : item,
            ),
          );
          continue;
        }

        setInvites((current) =>
          current.map((item) =>
            item.id === invite.id
              ? { ...item, state: "sending", error: undefined }
              : item,
          ),
        );

        try {
          await inviteMember({
            email,
            role: invite.role,
            organizationId: organization.id,
          });
          toast.success("Invitation sent", { description: email });
          setInvites((current) =>
            current.map((item) =>
              item.id === invite.id
                ? { ...item, state: "sent", error: undefined }
                : item,
            ),
          );
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : "This invitation could not be sent.";
          toast.error("Invitation failed", {
            description: `${email}: ${message}`,
          });
          setInvites((current) =>
            current.map((item) =>
              item.id === invite.id
                ? { ...item, state: "error", error: message }
                : item,
            ),
          );
        }
      }

      setStep(3);
    } finally {
      setIsSendingInvites(false);
    }
  }

  function handleFinishOnboarding() {
    setCompletionError(null);
    completeOnboarding(undefined, {
      onSuccess: () => {
        toast.success("Onboarding complete", {
          description: "Your organisation is ready.",
        });
        router.replace(APP_ROUTES.DASHBOARD);
      },
      onError: (error: Error) => {
        setCompletionError(error.message);
        toast.error("Onboarding could not be completed", {
          description: error.message,
        });
      },
    });
  }

  const sentCount = invites.filter((invite) => invite.state === "sent").length;
  const failedCount = invites.filter(
    (invite) => invite.state === "error",
  ).length;

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-muted/40 px-4 py-8 text-foreground sm:px-8">
      <div className="pointer-events-none absolute -left-40 -top-40 size-136 rounded-full bg-brand/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 right-0 size-128 rounded-full bg-indigo-400/10 blur-[120px]" />
      <DotPattern
        width={34}
        height={34}
        className="pointer-events-none absolute inset-0 text-brand/15 opacity-50 mask-[linear-gradient(to_bottom,black,transparent_72%)]"
      />
      <div className="relative z-10 w-full max-w-190">
        <header className="mb-6 flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-brand text-brand-foreground">
              <Building2 className="size-4" aria-hidden="true" />
            </span>
            <span className="font-semibold tracking-tight">TeamOS</span>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Organisation setup
          </span>
        </header>

        <Card className="overflow-hidden rounded-[2rem] border-border/70 bg-card/95 py-0 shadow-[0_32px_100px_-48px_rgba(15,23,42,0.32)] backdrop-blur-xl">
          <CardContent className="p-6 sm:p-8 lg:p-10">
            <SetupProgress step={step} />
            <section
              aria-labelledby="onboarding-title"
              className="mt-9 space-y-7"
            >
              {step === 1 ? (
                <WorkspaceStep
                  organization={organization}
                  isSettingUp={isSettingUp}
                  setupError={setupError}
                  isUpdatingBrandColor={isUpdatingBrandColor}
                  brandColorUpdateError={brandColorUpdateError}
                  onSetupWorkspace={handleSetupWorkspace}
                  onSaveBrandColor={handleSaveBrandColor}
                />
              ) : null}

              {step === 2 && organization ? (
                <InviteStep
                  organization={organization}
                  invites={invites}
                  isSendingInvites={isSendingInvites}
                  onAddInvite={addInvite}
                  onUpdateInvite={updateInvite}
                  onRemoveInvite={removeInvite}
                  onBack={() => setStep(1)}
                  onContinue={handleContinueInvites}
                />
              ) : null}

              {step === 3 && organization ? (
                <CompletionStep
                  organization={organization}
                  sentCount={sentCount}
                  failedCount={failedCount}
                  isCompleting={isCompleting}
                  completionError={completionError}
                  onBack={() => setStep(2)}
                  onFinish={handleFinishOnboarding}
                />
              ) : null}
            </section>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
