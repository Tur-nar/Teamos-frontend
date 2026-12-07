"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent,
} from "react";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Crop,
  Expand,
  Eye,
  ImageUp,
  LoaderCircle,
  Plus,
  Rocket,
  Sparkles,
  Trash2,
  UsersRound,
  X,
} from "lucide-react";
import Image from "next/image";

import { DotPattern } from "@/components/ui/dot-pattern";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedCircularProgressBar } from "@/components/ui/animated-circular-progress-bar";
import { PixelImage } from "@/components/ui/pixel-image";
import {
  getOnboardingErrorMessage,
  useOrganizationOnboarding,
  type OnboardingOrganization,
} from "@/features/onboarding/hooks/use-organization-onboarding";
import type { OrganizationInviteRole } from "@/features/auth/services/auth.service";
import {
  getOrganizationLogoValidationError,
} from "@/features/onboarding/services/onboarding.service";
import {
  prepareOrganizationLogo,
  type OrganizationLogoCropPosition,
  type OrganizationLogoMode,
} from "@/features/onboarding/services/organization-logo-image.service";
import { notifications } from "@/lib/notifications";

const workspaceSchema = z.object({
  name: z.string().trim().min(1, "Enter an organisation name."),
  slug: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "The organisation name must include letters or numbers to generate its URL.",
    ),
  brandColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Choose a valid six-digit hex color."),
});

const emailSchema = z.email("Enter a valid email address.");

type InviteDraft = {
  id: string;
  email: string;
  role: OrganizationInviteRole;
  state: "idle" | "sending" | "sent" | "error";
  error?: string;
};

type WorkspaceValues = {
  name: string;
  slug: string;
  brandColor: string;
};

type EditableOrganisationField = "name" | "brandColor";

type LogoCropDrag = {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startPosition: OrganizationLogoCropPosition;
  overflowX: number;
  overflowY: number;
};

const inputClassName =
  "h-12 w-full rounded-xl border border-input/80 bg-background px-4 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/60 focus-visible:border-brand/50 focus-visible:ring-4 focus-visible:ring-brand/10 disabled:cursor-not-allowed disabled:opacity-60";

const setupSteps = [
  { label: "Organisation", icon: Building2 },
  { label: "Invite team", icon: UsersRound },
  { label: "Finish", icon: Rocket },
] as const;

const organisationColorPresets = [
  { name: "Blue", value: "#2563EB" },
  { name: "Violet", value: "#7C3AED" },
  { name: "Teal", value: "#0F766E" },
  { name: "Amber", value: "#D97706" },
  { name: "Rose", value: "#E11D48" },
] as const;

function makeSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function clampUnit(value: number) {
  return Math.min(1, Math.max(0, value));
}

function FormError({ children }: { children: string }) {
  return (
    <p className="text-sm text-destructive" role="alert">
      {children}
    </p>
  );
}

function StepHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
        Your organisation
      </p>
      <h1
        id="onboarding-title"
        className="text-3xl font-semibold tracking-tight sm:text-[2rem]"
      >
        {title}
      </h1>
      <p className="max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
        {description}
      </p>
    </header>
  );
}

function SetupProgress({ step }: { step: 1 | 2 | 3 }) {
  return (
    <div className="space-y-5 border-b border-border/70 pb-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Setup progress
          </p>
          <p className="text-sm font-semibold tracking-tight">
            Step 0{step}{" "}
            <span className="font-normal text-muted-foreground">
              of 0{setupSteps.length}
            </span>
          </p>
        </div>
        <AnimatedCircularProgressBar
          ariaLabel="Organisation setup progress"
          ariaValueText={`Step ${step} of ${setupSteps.length}`}
          className="size-19 shrink-0"
          gaugePrimaryColor="var(--brand)"
          gaugeSecondaryColor="var(--border)"
          max={setupSteps.length}
          value={step}
        />
      </div>
      <div className="relative">
        <div
          className="absolute left-[16.666%] right-[16.666%] top-4.5 h-0.5 bg-border"
          aria-hidden="true"
        >
          <span
            className="block h-full bg-brand transition-[width] duration-700 ease-out motion-reduce:transition-none"
            style={{
              width: `${((step - 1) / (setupSteps.length - 1)) * 100}%`,
            }}
          />
        </div>
        <ol
          className="relative grid grid-cols-3 gap-2"
          aria-label="Onboarding steps"
        >
          {setupSteps.map(({ label, icon: Icon }, index) => {
            const itemStep = index + 1;
            const isComplete = itemStep < step;
            const isCurrent = itemStep === step;

            return (
              <li
                key={label}
                className="min-w-0"
                aria-current={isCurrent ? "step" : undefined}
              >
                <div className="flex flex-col items-center gap-2 text-center">
                  <span
                    className={`relative z-10 grid size-9 place-items-center rounded-full border transition-colors motion-reduce:transition-none ${
                      isComplete
                        ? "border-brand bg-brand text-brand-foreground"
                        : isCurrent
                          ? "border-brand/30 bg-brand/10 text-brand"
                          : "border-border bg-muted/60 text-muted-foreground"
                    }`}
                  >
                    {isComplete ? (
                      <Check className="size-4" aria-hidden="true" />
                    ) : (
                      <Icon className="size-4" aria-hidden="true" />
                    )}
                  </span>
                  <span
                    className={`truncate text-[11px] font-medium sm:text-xs ${
                      isCurrent ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {label}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function OrganizationSummary({
  organization,
}: {
  organization: OnboardingOrganization;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-brand/20 bg-brand/5 p-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand">
        <Building2 className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{organization.name}</p>
        <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
          {organization.slug}
        </p>
      </div>
      <span
        className="size-3 shrink-0 rounded-full border-2 border-background"
        role="img"
        style={{ backgroundColor: organization.brandColor }}
        aria-label={`Organisation brand color ${organization.brandColor}`}
      />
    </div>
  );
}

export function OrganizationOnboardingWizard() {
  const {
    organization,
    isOrganizationContextConfirmed,
    isSettingUp,
    setupError,
    setupWorkspace,
    isUpdatingBrandColor,
    brandColorUpdateError,
    saveOrganizationBrandColor,
    isCompleting,
    completionError,
    finishOnboarding,
    sendInvitation,
  } = useOrganizationOnboarding();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [workspace, setWorkspace] = useState<WorkspaceValues>({
    name: "",
    slug: "",
    brandColor: "#2563EB",
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isPreparingLogo, setIsPreparingLogo] = useState(false);
  const [logoDisplayMode, setLogoDisplayMode] =
    useState<OrganizationLogoMode>("crop");
  const [logoCropPosition, setLogoCropPosition] =
    useState<OrganizationLogoCropPosition>({ x: 0.5, y: 0.5 });
  const [logoImageDimensions, setLogoImageDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [isLogoPreviewOpen, setIsLogoPreviewOpen] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const logoPreviewUrlRef = useRef<string | null>(null);
  const logoPreviewDialogRef = useRef<HTMLDialogElement>(null);
  const logoCropDragRef = useRef<LogoCropDrag | null>(null);
  const [workspaceErrors, setWorkspaceErrors] = useState<
    Partial<Record<keyof WorkspaceValues, string>>
  >({});
  const [invites, setInvites] = useState<InviteDraft[]>([]);
  const [isSendingInvites, setIsSendingInvites] = useState(false);
  const inviteSendInFlight = useRef(false);

  useEffect(() => {
    const dialog = logoPreviewDialogRef.current;
    if (!dialog) {
      return;
    }

    if (isLogoPreviewOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isLogoPreviewOpen && dialog.open) {
      dialog.close();
    }
  }, [isLogoPreviewOpen]);

  useEffect(
    () => () => {
      if (logoPreviewUrlRef.current) {
        URL.revokeObjectURL(logoPreviewUrlRef.current);
      }
    },
    [],
  );

  function replaceLogoPreview(file: File | null) {
    if (logoPreviewUrlRef.current) {
      URL.revokeObjectURL(logoPreviewUrlRef.current);
    }

    const nextUrl = file ? URL.createObjectURL(file) : null;
    logoPreviewUrlRef.current = nextUrl;
    setLogoPreviewUrl(nextUrl);
  }

  function updateWorkspace(field: EditableOrganisationField, value: string) {
    setWorkspace((current) => {
      if (field === "name") {
        return { ...current, name: value, slug: makeSlug(value) };
      }

      return { ...current, [field]: value };
    });
    setWorkspaceErrors((current) => ({
      ...current,
      [field]: undefined,
      ...(field === "name" ? { slug: undefined } : {}),
    }));
  }

  function handleLogoSelection(file: File | undefined) {
    setLogoError(null);
    if (!file) {
      setLogoFile(null);
      replaceLogoPreview(null);
      setLogoImageDimensions(null);
      setLogoCropPosition({ x: 0.5, y: 0.5 });
      setIsLogoPreviewOpen(false);
      if (logoInputRef.current) {
        logoInputRef.current.value = "";
      }
      return;
    }

    const validationError = getOrganizationLogoValidationError(file);
    if (validationError) {
      setLogoFile(null);
      replaceLogoPreview(null);
      setLogoImageDimensions(null);
      setLogoError(validationError);
      notifications.error("Logo file is not supported", {
        description: validationError,
      });
      if (logoInputRef.current) {
        logoInputRef.current.value = "";
      }
      return;
    }

    setLogoFile(file);
    replaceLogoPreview(file);
    setLogoDisplayMode("crop");
    setLogoCropPosition({ x: 0.5, y: 0.5 });
    setLogoImageDimensions(null);
  }

  function handleLogoCropPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (
      !logoFile ||
      logoDisplayMode !== "crop" ||
      !logoImageDimensions ||
      (event.target instanceof Element && event.target.closest("button"))
    ) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const scale = Math.max(
      bounds.width / logoImageDimensions.width,
      bounds.height / logoImageDimensions.height,
    );
    const overflowX = Math.max(
      0,
      logoImageDimensions.width * scale - bounds.width,
    );
    const overflowY = Math.max(
      0,
      logoImageDimensions.height * scale - bounds.height,
    );

    if (overflowX === 0 && overflowY === 0) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    logoCropDragRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startPosition: logoCropPosition,
      overflowX,
      overflowY,
    };
  }

  function handleLogoCropPointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = logoCropDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    setLogoCropPosition({
      x:
        drag.overflowX > 0
          ? clampUnit(
              drag.startPosition.x -
                (event.clientX - drag.startClientX) / drag.overflowX,
            )
          : drag.startPosition.x,
      y:
        drag.overflowY > 0
          ? clampUnit(
              drag.startPosition.y -
                (event.clientY - drag.startClientY) / drag.overflowY,
            )
          : drag.startPosition.y,
    });
  }

  function handleLogoCropPointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (logoCropDragRef.current?.pointerId !== event.pointerId) {
      return;
    }

    logoCropDragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  async function handleWorkspaceSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSettingUp || isPreparingLogo) {
      return;
    }

    const result = workspaceSchema.safeParse(workspace);
    if (!result.success) {
      const fieldErrors: Partial<Record<keyof WorkspaceValues, string>> = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (
          (field === "name" || field === "slug" || field === "brandColor") &&
          !fieldErrors[field]
        ) {
          fieldErrors[field] = issue.message;
        }
      }
      setWorkspaceErrors(fieldErrors);
      notifications.error("Check the organisation details", {
        description: result.error.issues
          .map((issue) => issue.message)
          .join(" "),
      });
      return;
    }

    let preparedLogo: File | null = null;
    if (logoFile) {
      setIsPreparingLogo(true);
      setLogoError(null);
      try {
        preparedLogo = await prepareOrganizationLogo(
          logoFile,
          logoDisplayMode,
          logoCropPosition,
        );
      } catch (error) {
        const message = getOnboardingErrorMessage(
          error,
          "The selected logo could not be prepared for upload.",
        );
        setLogoError(message);
        notifications.error("Logo could not be prepared", {
          description: message,
        });
        return;
      } finally {
        setIsPreparingLogo(false);
      }
    }

    const setupResult = await setupWorkspace(result.data, preparedLogo);
    if (setupResult) {
      setWorkspace((current) => ({
        ...current,
        slug: setupResult.organization.slug,
      }));
      setStep(2);
    }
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
              [field]: value,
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

  async function continueFromInvites(skipInvitations = false) {
    if (inviteSendInFlight.current) {
      return;
    }

    inviteSendInFlight.current = true;
    setIsSendingInvites(true);
    try {
      if (!isOrganizationContextConfirmed) {
        const setupResult = await setupWorkspace(workspace, null);
        if (!setupResult?.contextConfirmed) {
          return;
        }
      }

      if (skipInvitations) {
        notifications.info("Invitations skipped", {
          description:
            "You can invite teammates later from your organisation.",
        });
        setStep(3);
        return;
      }

      const pending = invites.filter(
        (invite) => invite.email.trim() && invite.state !== "sent",
      );

      for (const invite of pending) {
        const email = invite.email.trim();
        const parsedEmail = emailSchema.safeParse(email);
        if (!parsedEmail.success) {
          notifications.error("Invitation email is invalid", {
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
          await sendInvitation({ email, role: invite.role });
          setInvites((current) =>
            current.map((item) =>
              item.id === invite.id
                ? { ...item, state: "sent", error: undefined }
                : item,
            ),
          );
        } catch (error) {
          const message = getOnboardingErrorMessage(
            error,
            "This invitation could not be sent.",
          );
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
      inviteSendInFlight.current = false;
    }
  }

  const sentCount = invites.filter((invite) => invite.state === "sent").length;
  const failedCount = invites.filter(
    (invite) => invite.state === "error",
  ).length;
  const isBrandColorLocked =
    isSettingUp ||
    isUpdatingBrandColor ||
    (Boolean(organization) && !isOrganizationContextConfirmed);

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
                <>
                  <StepHeading
                    title="Set up your organisation"
                    description="Give your organisation a name and identity. You can refine the details later."
                  />
                  {organization ? (
                    <div
                      className="rounded-2xl border border-brand/20 bg-brand/5 p-4 text-sm leading-6 text-muted-foreground"
                      role="status"
                    >
                      <span className="font-medium text-foreground">
                        Organisation created.
                      </span>{" "}
                      Retry below to confirm its active session and membership.
                    </div>
                  ) : null}
                  {setupError ? <FormError>{setupError}</FormError> : null}
                  <form className="space-y-6" onSubmit={handleWorkspaceSubmit}>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="organisation-name"
                        >
                          Organisation name
                        </label>
                        <input
                          id="organisation-name"
                          className={inputClassName}
                          autoComplete="organization"
                          placeholder="e.g. Northstar Studio"
                          disabled={
                            isSettingUp ||
                            isPreparingLogo ||
                            Boolean(organization)
                          }
                          value={workspace.name}
                          onChange={(event) =>
                            updateWorkspace("name", event.currentTarget.value)
                          }
                          aria-invalid={Boolean(workspaceErrors.name)}
                          aria-describedby={
                            workspaceErrors.name
                              ? "organisation-name-error"
                              : undefined
                          }
                        />
                        {workspaceErrors.name ? (
                          <p
                            id="organisation-name-error"
                            className="text-sm text-destructive"
                            role="alert"
                          >
                            {workspaceErrors.name}
                          </p>
                        ) : null}
                      </div>
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="organisation-slug"
                        >
                          Organisation URL
                        </label>
                        <input
                          id="organisation-slug"
                          className={`${inputClassName} read-only:bg-muted/50 read-only:text-muted-foreground`}
                          autoComplete="url"
                          readOnly
                          value={workspace.slug}
                          aria-invalid={Boolean(workspaceErrors.slug)}
                          aria-describedby={
                            workspaceErrors.slug
                              ? "organisation-slug-hint organisation-slug-error"
                              : "organisation-slug-hint"
                          }
                        />
                        <p
                          id="organisation-slug-hint"
                          className="text-xs leading-5 text-muted-foreground"
                        >
                          Generated from the organisation name. The URL must be
                          unique.
                        </p>
                        {workspaceErrors.slug ? (
                          <p
                            id="organisation-slug-error"
                            className="text-sm text-destructive"
                            role="alert"
                          >
                            {workspaceErrors.slug}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="space-y-5">
                      <fieldset className="min-w-0 space-y-4 rounded-2xl border border-border/70 bg-background/70 p-4 sm:p-5">
                        <legend className="text-sm font-medium text-foreground">
                          Organisation colour
                        </legend>
                        <div
                          className="grid grid-cols-5 gap-2"
                          role="group"
                          aria-label="Preset organisation colours"
                        >
                          {organisationColorPresets.map((preset) => {
                            const isSelected =
                              workspace.brandColor === preset.value;

                            return (
                              <button
                                key={preset.value}
                                className="flex min-w-0 flex-col items-center gap-1 rounded-lg p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                                type="button"
                                aria-label={`Choose ${preset.name} (${preset.value})`}
                                aria-pressed={isSelected}
                                disabled={isBrandColorLocked}
                                onClick={() =>
                                  updateWorkspace("brandColor", preset.value)
                                }
                              >
                                <span
                                  className={`grid size-8 place-items-center rounded-full border border-background shadow-sm ${
                                    isSelected
                                      ? "ring-2 ring-brand ring-offset-2 ring-offset-background"
                                      : ""
                                  }`}
                                  style={{ backgroundColor: preset.value }}
                                >
                                  {isSelected ? (
                                    <Check
                                      className="size-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                </span>
                                <span
                                  className={`truncate text-[10px] ${
                                    isSelected
                                      ? "font-semibold text-foreground"
                                      : "font-medium text-muted-foreground"
                                  }`}
                                >
                                  {preset.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex min-h-12 items-center gap-3 rounded-xl border border-input/80 bg-background px-3">
                          <input
                            id="brand-color"
                            className="size-8 cursor-pointer rounded-lg border-0 bg-transparent p-0 disabled:cursor-not-allowed"
                            type="color"
                            disabled={isBrandColorLocked}
                            value={workspace.brandColor}
                            onChange={(event) =>
                              updateWorkspace(
                                "brandColor",
                                event.currentTarget.value,
                              )
                            }
                            aria-describedby={
                              workspaceErrors.brandColor
                                ? "brand-color-error"
                                : undefined
                            }
                          />
                          <label
                            className="min-w-0 flex-1 cursor-pointer"
                            htmlFor="brand-color"
                          >
                            <span className="block text-xs font-medium">
                              Custom colour
                            </span>
                            <span className="mt-0.5 block text-[10px] text-muted-foreground">
                              Pick any colour
                            </span>
                          </label>
                          <span className="font-mono text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            {workspace.brandColor}
                          </span>
                        </div>
                        <p className="text-[11px] leading-5 text-muted-foreground">
                          {organization
                            ? isOrganizationContextConfirmed
                              ? "Choose a new colour, then save it to update the organisation."
                              : "Confirm the organisation before changing its colour."
                            : "Your colour is saved when you create the organisation."}
                        </p>
                        {organization &&
                        isOrganizationContextConfirmed &&
                        workspace.brandColor !== organization.brandColor ? (
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-xs text-muted-foreground">
                              Unsaved colour change
                            </span>
                            <Button
                              className="h-9 shrink-0 rounded-lg bg-brand px-3 text-xs font-semibold text-brand-foreground hover:bg-brand-hover"
                              type="button"
                              disabled={isUpdatingBrandColor}
                              onClick={() =>
                                void saveOrganizationBrandColor(
                                  workspace.brandColor,
                                )
                              }
                            >
                              {isUpdatingBrandColor ? (
                                <>
                                  <LoaderCircle
                                    className="size-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                  Saving
                                </>
                              ) : (
                                "Save colour"
                              )}
                            </Button>
                          </div>
                        ) : null}
                        {brandColorUpdateError ? (
                          <FormError>{brandColorUpdateError}</FormError>
                        ) : null}
                        {workspaceErrors.brandColor ? (
                          <p
                            id="brand-color-error"
                            className="text-sm text-destructive"
                            role="alert"
                          >
                            {workspaceErrors.brandColor}
                          </p>
                        ) : null}
                      </fieldset>

                      <fieldset className="space-y-4 rounded-2xl border border-border/70 bg-background/70 p-4 sm:p-5">
                        <legend className="px-1 text-sm font-medium text-foreground">
                          Organisation logo{" "}
                          <span className="font-normal text-muted-foreground">
                            (optional)
                          </span>
                        </legend>
                        <p
                          id="organisation-logo-help"
                          className="text-xs leading-5 text-muted-foreground"
                        >
                          Upload a photo, then crop it to a square or fit the
                          whole image.
                        </p>
                        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                          <div
                            className={`relative size-44 shrink-0 touch-none overflow-hidden rounded-2xl border border-border bg-muted/50 sm:size-48 ${
                              logoFile && logoDisplayMode === "crop"
                                ? "cursor-grab active:cursor-grabbing"
                                : "cursor-default"
                            }`}
                            role="group"
                            aria-label="Logo crop preview"
                            aria-describedby="organisation-logo-help"
                            onPointerDown={handleLogoCropPointerDown}
                            onPointerMove={handleLogoCropPointerMove}
                            onPointerUp={handleLogoCropPointerEnd}
                            onPointerCancel={handleLogoCropPointerEnd}
                          >
                            {logoPreviewUrl ? (
                              <Image
                                src={logoPreviewUrl}
                                alt="Selected organisation logo"
                                fill
                                unoptimized
                                sizes="192px"
                                className={`absolute inset-0 h-full w-full select-none ${
                                  logoDisplayMode === "crop"
                                    ? "object-cover"
                                    : "object-contain"
                                }`}
                                style={{
                                  objectPosition: `${logoCropPosition.x * 100}% ${logoCropPosition.y * 100}%`,
                                }}
                                draggable={false}
                                onLoad={(event) =>
                                  setLogoImageDimensions({
                                    width: event.currentTarget.naturalWidth,
                                    height: event.currentTarget.naturalHeight,
                                  })
                                }
                              />
                            ) : (
                              <div className="absolute inset-0 grid place-items-center text-muted-foreground">
                                <ImageUp
                                  className="size-8"
                                  aria-hidden="true"
                                />
                              </div>
                            )}
                            <input
                              ref={logoInputRef}
                              id="organisation-logo"
                              className="hidden"
                              type="file"
                              accept="image/jpeg,image/png,image/gif,image/webp"
                              disabled={
                                isSettingUp ||
                                isPreparingLogo ||
                                Boolean(organization)
                              }
                              onChange={(event) => {
                                const file = event.currentTarget.files?.[0];
                                if (file) {
                                  handleLogoSelection(file);
                                }
                              }}
                              aria-invalid={Boolean(logoError)}
                              aria-describedby={
                                logoError
                                  ? "organisation-logo-error"
                                  : "organisation-logo-help"
                              }
                            />
                            <Button
                              className="absolute left-1/2 top-1/2 h-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-xl border border-brand bg-brand px-3 text-xs font-semibold text-brand-foreground shadow-lg hover:bg-brand-hover"
                              type="button"
                              disabled={
                                isSettingUp ||
                                isPreparingLogo ||
                                Boolean(organization)
                              }
                              onPointerDown={(event) =>
                                event.stopPropagation()
                              }
                              onClick={() => {
                                if (logoInputRef.current) {
                                  logoInputRef.current.value = "";
                                  logoInputRef.current.click();
                                }
                              }}
                            >
                              <ImageUp className="size-4" aria-hidden="true" />
                              {logoFile ? "Change photo" : "Upload photo"}
                            </Button>
                          </div>

                          <div className="min-w-0 flex-1 space-y-4">
                            <div className="space-y-1">
                              <p className="text-xs font-medium text-muted-foreground">
                                Selected file
                              </p>
                              <p className="break-all text-sm font-medium">
                                {logoFile?.name ?? "No photo selected"}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {logoFile
                                  ? `${logoFile.type.replace("image/", "").toUpperCase()} · ${(logoFile.size / 1024 / 1024).toFixed(1)} MB`
                                  : "PNG, JPG, GIF, or WEBP · max 5 MB"}
                              </p>
                            </div>

                            {logoFile ? (
                              <>
                                <div
                                  className="flex flex-wrap gap-2"
                                  role="group"
                                  aria-label="Logo image framing"
                                >
                                  <Button
                                    className={`h-9 rounded-lg px-3 text-xs ${
                                      logoDisplayMode === "crop"
                                        ? "bg-brand text-brand-foreground hover:bg-brand-hover"
                                        : ""
                                    }`}
                                    type="button"
                                    variant={
                                      logoDisplayMode === "crop"
                                        ? "default"
                                        : "outline"
                                    }
                                    aria-pressed={logoDisplayMode === "crop"}
                                    disabled={
                                      isSettingUp ||
                                      isPreparingLogo ||
                                      Boolean(organization)
                                    }
                                    onClick={() => setLogoDisplayMode("crop")}
                                  >
                                    <Crop
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                    Crop square
                                  </Button>
                                  <Button
                                    className={`h-9 rounded-lg px-3 text-xs ${
                                      logoDisplayMode === "fit"
                                        ? "bg-brand text-brand-foreground hover:bg-brand-hover"
                                        : ""
                                    }`}
                                    type="button"
                                    variant={
                                      logoDisplayMode === "fit"
                                        ? "default"
                                        : "outline"
                                    }
                                    aria-pressed={logoDisplayMode === "fit"}
                                    disabled={
                                      isSettingUp ||
                                      isPreparingLogo ||
                                      Boolean(organization)
                                    }
                                    onClick={() => setLogoDisplayMode("fit")}
                                  >
                                    <Expand
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                    Fit whole image
                                  </Button>
                                </div>
                                <p className="text-xs leading-5 text-muted-foreground">
                                  {logoDisplayMode === "crop"
                                    ? "Drag the image in the square to choose what appears. Use the slider for precise positioning."
                                    : "The entire image will be kept inside the square, with space around it if needed."}
                                </p>
                                {logoDisplayMode === "crop" &&
                                logoImageDimensions &&
                                logoImageDimensions.width >
                                  logoImageDimensions.height ? (
                                  <label className="block space-y-2 text-xs font-medium">
                                    <span>Horizontal crop position</span>
                                    <input
                                      className="w-full accent-brand"
                                      type="range"
                                      min={0}
                                      max={100}
                                      step={1}
                                      value={Math.round(
                                        logoCropPosition.x * 100,
                                      )}
                                      disabled={
                                        isSettingUp ||
                                        isPreparingLogo ||
                                        Boolean(organization)
                                      }
                                      onChange={(event) =>
                                        setLogoCropPosition((current) => ({
                                          ...current,
                                          x:
                                            Number(event.currentTarget.value) /
                                            100,
                                        }))
                                      }
                                    />
                                  </label>
                                ) : null}
                                {logoDisplayMode === "crop" &&
                                logoImageDimensions &&
                                logoImageDimensions.height >
                                  logoImageDimensions.width ? (
                                  <label className="block space-y-2 text-xs font-medium">
                                    <span>Vertical crop position</span>
                                    <input
                                      className="w-full accent-brand"
                                      type="range"
                                      min={0}
                                      max={100}
                                      step={1}
                                      value={Math.round(
                                        logoCropPosition.y * 100,
                                      )}
                                      disabled={
                                        isSettingUp ||
                                        isPreparingLogo ||
                                        Boolean(organization)
                                      }
                                      onChange={(event) =>
                                        setLogoCropPosition((current) => ({
                                          ...current,
                                          y:
                                            Number(event.currentTarget.value) /
                                            100,
                                        }))
                                      }
                                    />
                                  </label>
                                ) : null}
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    className="h-9 rounded-lg px-3 text-xs"
                                    type="button"
                                    variant="outline"
                                    disabled={isPreparingLogo}
                                    onClick={() =>
                                      setIsLogoPreviewOpen(true)
                                    }
                                  >
                                    <Eye
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                    Preview image
                                  </Button>
                                  <Button
                                    className="h-9 rounded-lg px-3 text-xs text-muted-foreground"
                                    type="button"
                                    variant="ghost"
                                    disabled={
                                      isSettingUp ||
                                      isPreparingLogo ||
                                      Boolean(organization)
                                    }
                                    onClick={() =>
                                      handleLogoSelection(undefined)
                                    }
                                  >
                                    Remove photo
                                  </Button>
                                </div>
                              </>
                            ) : (
                              <p className="text-xs leading-5 text-muted-foreground">
                                Choose an image to preview and adjust its
                                framing.
                              </p>
                            )}
                            {logoError ? (
                              <p
                                id="organisation-logo-error"
                                className="text-sm text-destructive"
                                role="alert"
                              >
                                {logoError}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </fieldset>
                    </div>

                    <div className="flex justify-end border-t border-border/70 pt-5">
                      <Button
                        className="h-11 w-full justify-between rounded-xl bg-brand px-5 text-sm font-semibold text-brand-foreground shadow-sm transition-colors hover:bg-brand-hover sm:w-auto sm:min-w-48"
                        type="submit"
                        disabled={isSettingUp || isPreparingLogo}
                      >
                        <span className="inline-flex items-center gap-2">
                          {isSettingUp || isPreparingLogo ? (
                            <LoaderCircle
                              className="size-4 animate-spin"
                              aria-hidden="true"
                            />
                          ) : null}
                          {isPreparingLogo
                            ? "Preparing logo"
                            : isSettingUp
                            ? organization
                              ? "Confirming organisation"
                              : "Setting up organisation"
                            : organization
                              ? "Retry organisation confirmation"
                              : "Next"}
                        </span>
                        {!isSettingUp && !isPreparingLogo ? (
                          <ArrowRight className="size-4" aria-hidden="true" />
                        ) : null}
                      </Button>
                    </div>
                  </form>
                  <dialog
                    ref={logoPreviewDialogRef}
                    className="m-auto w-[calc(100vw-2rem)] max-w-90 rounded-3xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-950/60"
                    aria-labelledby="logo-preview-title"
                    aria-describedby="logo-preview-description"
                    onClose={() => setIsLogoPreviewOpen(false)}
                  >
                    <div className="space-y-4 p-5">
                      <header className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <h2
                            id="logo-preview-title"
                            className="text-sm font-semibold"
                          >
                            Logo preview
                          </h2>
                          <p className="mt-1 truncate text-xs text-muted-foreground">
                            {logoFile?.name}
                          </p>
                        </div>
                        <Button
                          className="size-8 shrink-0 rounded-lg p-0"
                          type="button"
                          variant="ghost"
                          aria-label="Close logo preview"
                          onClick={() => setIsLogoPreviewOpen(false)}
                        >
                          <X className="size-4" aria-hidden="true" />
                        </Button>
                      </header>
                      <div className="grid place-items-center rounded-2xl bg-muted/40 p-3">
                        {isLogoPreviewOpen && logoPreviewUrl ? (
                          <PixelImage
                            src={logoPreviewUrl}
                            alt={`Preview of ${logoFile?.name ?? "organisation logo"}`}
                            className="h-56 w-56"
                            grid="6x4"
                            objectFit={
                              logoDisplayMode === "crop" ? "cover" : "contain"
                            }
                            objectPosition={`${logoCropPosition.x * 100}% ${logoCropPosition.y * 100}%`}
                            pixelFadeInDuration={550}
                            maxAnimationDelay={450}
                            colorRevealDelay={650}
                          />
                        ) : null}
                      </div>
                      <p
                        id="logo-preview-description"
                        className="text-xs leading-5 text-muted-foreground"
                      >
                        This preview reflects the selected crop or full-image
                        fit.
                      </p>
                    </div>
                  </dialog>
                </>
              ) : null}

              {step === 2 && organization ? (
                <>
                  <StepHeading
                    title="Invite your team"
                    description="Add up to five teammates now, or skip this step and invite them later."
                  />
                  <OrganizationSummary organization={organization} />
                  {setupError ? (
                    <p
                      className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                      role="alert"
                    >
                      {setupError} Continue or skip to retry the organisation
                      check before proceeding.
                    </p>
                  ) : null}

                  <div className="space-y-4">
                    {invites.map((invite, index) => (
                      <fieldset
                        className="grid gap-4 rounded-2xl border border-border/70 bg-background/75 p-4 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:p-5"
                        key={invite.id}
                      >
                        <legend className="sr-only">
                          Invitation {index + 1}
                        </legend>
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
                            disabled={
                              isSendingInvites || invite.state === "sent"
                            }
                            value={invite.email}
                            onChange={(event) =>
                              updateInvite(
                                invite.id,
                                "email",
                                event.currentTarget.value,
                              )
                            }
                            aria-invalid={Boolean(invite.error)}
                            aria-describedby={
                              invite.error
                                ? `invite-error-${invite.id}`
                                : undefined
                            }
                          />
                          {invite.error ? (
                            <p
                              id={`invite-error-${invite.id}`}
                              className="text-sm text-destructive"
                              role="alert"
                            >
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
                            disabled={
                              isSendingInvites || invite.state === "sent"
                            }
                            value={invite.role}
                            onChange={(event) =>
                              updateInvite(
                                invite.id,
                                "role",
                                event.currentTarget.value,
                              )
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
                          onClick={() => removeInvite(invite.id)}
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
                      onClick={addInvite}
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
                      disabled={isSendingInvites || isSettingUp}
                      onClick={() => setStep(1)}
                    >
                      <ArrowLeft className="size-4" aria-hidden="true" />
                      Back
                    </Button>
                    <div className="flex flex-col-reverse gap-2 sm:flex-row">
                      <Button
                        className="h-11 rounded-xl px-4 text-muted-foreground"
                        variant="ghost"
                        type="button"
                        disabled={isSendingInvites || isSettingUp}
                        onClick={() => void continueFromInvites(true)}
                      >
                        Skip for now
                      </Button>
                      <Button
                        className="h-11 justify-between rounded-xl bg-brand px-5 text-brand-foreground hover:bg-brand-hover"
                        type="button"
                        disabled={isSendingInvites || isSettingUp}
                        onClick={() => void continueFromInvites()}
                      >
                        {isSendingInvites ? (
                          <>
                            <LoaderCircle
                              className="size-4 animate-spin"
                              aria-hidden="true"
                            />
                            {isSettingUp
                              ? "Confirming organisation"
                              : "Sending invitations"}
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
              ) : null}

              {step === 3 && organization ? (
                <>
                  <StepHeading
                    title="You’re ready to get started"
                    description="Review your organisation, then finish setup to open your organisation dashboard."
                  />
                  <OrganizationSummary organization={organization} />
                  <div
                    className={`flex items-start gap-4 rounded-2xl border p-4 sm:p-5 ${
                      failedCount > 0
                        ? "border-destructive/20 bg-destructive/5"
                        : "border-brand/20 bg-brand/5"
                    }`}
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
                  {completionError ? (
                    <FormError>{completionError}</FormError>
                  ) : null}
                  <div className="flex flex-col-reverse gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <Button
                      className="h-11 rounded-xl px-4"
                      variant="outline"
                      type="button"
                      disabled={isCompleting}
                      onClick={() => setStep(2)}
                    >
                      <ArrowLeft className="size-4" aria-hidden="true" />
                      Review invitations
                    </Button>
                    <Button
                      className="h-11 justify-between rounded-xl bg-brand px-5 text-brand-foreground hover:bg-brand-hover"
                      type="button"
                      disabled={isCompleting}
                      onClick={() => void finishOnboarding()}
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
              ) : null}
            </section>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
