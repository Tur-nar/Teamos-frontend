"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent,
} from "react";
import Image from "next/image";
import {
  ArrowRight,
  Check,
  Crop,
  Expand,
  Eye,
  ImageUp,
  LoaderCircle,
  X,
} from "lucide-react";
import { toast } from "sonner";

import {
  getOrganizationLogoValidationError,
  prepareOrganizationLogo,
  type OrganizationLogoCropPosition,
  type OrganizationLogoMode,
} from "@/lib/logo-image";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PixelImage } from "@/components/ui/pixel-image";
import {
  FormError,
  StepHeading,
} from "@/components/onboarding/onboarding-progress";
import {
  workspaceSetupSchema,
  type OrganizationSummary,
  type WorkspaceSetupValues,
} from "@/types/organization";

type LogoCropDrag = {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startPosition: OrganizationLogoCropPosition;
  overflowX: number;
  overflowY: number;
};

type WorkspaceStepProps = {
  organization: OrganizationSummary | null;
  isSettingUp: boolean;
  setupError: string | null;
  isUpdatingBrandColor: boolean;
  brandColorUpdateError: string | null;
  onSetupWorkspace: (
    values: WorkspaceSetupValues,
    logoFile: File | null,
  ) => Promise<void>;
  onSaveBrandColor: (brandColor: string) => void;
};

const inputClassName =
  "h-12 w-full rounded-xl border border-input/80 bg-background px-4 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/60 focus-visible:border-brand/50 focus-visible:ring-4 focus-visible:ring-brand/10 disabled:cursor-not-allowed disabled:opacity-60";

const COLOR_PRESETS = [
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

export function WorkspaceStep({
  organization,
  isSettingUp,
  setupError,
  isUpdatingBrandColor,
  brandColorUpdateError,
  onSetupWorkspace,
  onSaveBrandColor,
}: WorkspaceStepProps) {
  const [workspace, setWorkspace] = useState<WorkspaceSetupValues>({
    name: organization?.name ?? "",
    slug: organization?.slug ?? "",
    brandColor: organization?.brandColor ?? "#2563EB",
  });
  const [workspaceErrors, setWorkspaceErrors] = useState<
    Partial<Record<keyof WorkspaceSetupValues, string>>
  >({});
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

  function updateField(field: "name" | "brandColor", value: string) {
    setWorkspace((current) =>
      field === "name"
        ? { ...current, name: value, slug: makeSlug(value) }
        : { ...current, brandColor: value },
    );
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
      toast.error("Logo file is not supported", {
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSettingUp || isPreparingLogo) {
      return;
    }

    const result = workspaceSetupSchema.safeParse(workspace);
    if (!result.success) {
      const fieldErrors: Partial<Record<keyof WorkspaceSetupValues, string>> =
        {};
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
      toast.error("Check the organisation details", {
        description: result.error.issues.map((i) => i.message).join(" "),
      });
      return;
    }

    let preparedLogo: File | null = null;
    if (logoFile && !organization) {
      setIsPreparingLogo(true);
      setLogoError(null);
      try {
        preparedLogo = await prepareOrganizationLogo(
          logoFile,
          logoDisplayMode,
          logoCropPosition,
        );
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "The selected logo could not be prepared for upload.";
        setLogoError(message);
        toast.error("Logo could not be prepared", { description: message });
        return;
      } finally {
        setIsPreparingLogo(false);
      }
    }

    await onSetupWorkspace(result.data, preparedLogo);
  }

  const isLocked = isSettingUp || isPreparingLogo || Boolean(organization);

  return (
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
          Continue below to invite teammates or finish setup.
        </div>
      ) : null}
      {setupError ? <FormError>{setupError}</FormError> : null}

      <form className="space-y-6" onSubmit={handleSubmit}>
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
              disabled={isLocked}
              value={workspace.name}
              onChange={(event) => updateField("name", event.currentTarget.value)}
              aria-invalid={Boolean(workspaceErrors.name)}
              aria-describedby={
                workspaceErrors.name ? "organisation-name-error" : undefined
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
              className={cn(
                inputClassName,
                "read-only:bg-muted/50 read-only:text-muted-foreground",
              )}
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
              Generated from the organisation name. The URL must be unique.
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
              {COLOR_PRESETS.map((preset) => {
                const isSelected = workspace.brandColor === preset.value;
                return (
                  <button
                    key={preset.value}
                    className="flex min-w-0 flex-col items-center gap-1 rounded-lg p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    type="button"
                    aria-label={`Choose ${preset.name} (${preset.value})`}
                    aria-pressed={isSelected}
                    disabled={isSettingUp || isUpdatingBrandColor}
                    onClick={() => updateField("brandColor", preset.value)}
                  >
                    <span
                      className={cn(
                        "grid size-8 place-items-center rounded-full border border-background shadow-sm",
                        isSelected &&
                          "ring-2 ring-brand ring-offset-2 ring-offset-background",
                      )}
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
                      className={cn(
                        "truncate text-[10px]",
                        isSelected
                          ? "font-semibold text-foreground"
                          : "font-medium text-muted-foreground",
                      )}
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
                disabled={isSettingUp || isUpdatingBrandColor}
                value={workspace.brandColor}
                onChange={(event) =>
                  updateField("brandColor", event.currentTarget.value)
                }
              />
              <label
                className="min-w-0 flex-1 cursor-pointer"
                htmlFor="brand-color"
              >
                <span className="block text-xs font-medium">Custom colour</span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">
                  Pick any colour
                </span>
              </label>
              <span className="font-mono text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {workspace.brandColor}
              </span>
            </div>
            {organization &&
            workspace.brandColor !== organization.brandColor ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">
                  Unsaved colour change
                </span>
                <Button
                  className="h-9 shrink-0 rounded-lg bg-brand px-3 text-xs font-semibold text-brand-foreground hover:bg-brand-hover"
                  type="button"
                  disabled={isUpdatingBrandColor}
                  onClick={() => onSaveBrandColor(workspace.brandColor)}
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
              <FormError>{workspaceErrors.brandColor}</FormError>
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
              Upload a photo, then crop it to a square or fit the whole image.
            </p>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <div
                className={cn(
                  "relative size-44 shrink-0 touch-none overflow-hidden rounded-2xl border border-border bg-muted/50 sm:size-48",
                  logoFile && logoDisplayMode === "crop"
                    ? "cursor-grab active:cursor-grabbing"
                    : "cursor-default",
                )}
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
                    className={cn(
                      "absolute inset-0 h-full w-full select-none",
                      logoDisplayMode === "crop"
                        ? "object-cover"
                        : "object-contain",
                    )}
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
                    <ImageUp className="size-8" aria-hidden="true" />
                  </div>
                )}
                <input
                  ref={logoInputRef}
                  id="organisation-logo"
                  className="hidden"
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  disabled={isLocked}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file) {
                      handleLogoSelection(file);
                    }
                  }}
                />
                <Button
                  className="absolute left-1/2 top-1/2 h-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-xl border border-brand bg-brand px-3 text-xs font-semibold text-brand-foreground shadow-lg hover:bg-brand-hover"
                  type="button"
                  disabled={isLocked}
                  onPointerDown={(event) => event.stopPropagation()}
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
                        className={cn(
                          "h-9 rounded-lg px-3 text-xs",
                          logoDisplayMode === "crop" &&
                            "bg-brand text-brand-foreground hover:bg-brand-hover",
                        )}
                        type="button"
                        variant={
                          logoDisplayMode === "crop" ? "default" : "outline"
                        }
                        aria-pressed={logoDisplayMode === "crop"}
                        disabled={isLocked}
                        onClick={() => setLogoDisplayMode("crop")}
                      >
                        <Crop className="size-3.5" aria-hidden="true" />
                        Crop square
                      </Button>
                      <Button
                        className={cn(
                          "h-9 rounded-lg px-3 text-xs",
                          logoDisplayMode === "fit" &&
                            "bg-brand text-brand-foreground hover:bg-brand-hover",
                        )}
                        type="button"
                        variant={
                          logoDisplayMode === "fit" ? "default" : "outline"
                        }
                        aria-pressed={logoDisplayMode === "fit"}
                        disabled={isLocked}
                        onClick={() => setLogoDisplayMode("fit")}
                      >
                        <Expand className="size-3.5" aria-hidden="true" />
                        Fit whole image
                      </Button>
                    </div>
                    {logoDisplayMode === "crop" &&
                    logoImageDimensions &&
                    logoImageDimensions.width > logoImageDimensions.height ? (
                      <label className="block space-y-2 text-xs font-medium">
                        <span>Horizontal crop position</span>
                        <input
                          className="w-full accent-brand"
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={Math.round(logoCropPosition.x * 100)}
                          disabled={isLocked}
                          onChange={(event) =>
                            setLogoCropPosition((current) => ({
                              ...current,
                              x: Number(event.currentTarget.value) / 100,
                            }))
                          }
                        />
                      </label>
                    ) : null}
                    {logoDisplayMode === "crop" &&
                    logoImageDimensions &&
                    logoImageDimensions.height > logoImageDimensions.width ? (
                      <label className="block space-y-2 text-xs font-medium">
                        <span>Vertical crop position</span>
                        <input
                          className="w-full accent-brand"
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={Math.round(logoCropPosition.y * 100)}
                          disabled={isLocked}
                          onChange={(event) =>
                            setLogoCropPosition((current) => ({
                              ...current,
                              y: Number(event.currentTarget.value) / 100,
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
                        onClick={() => setIsLogoPreviewOpen(true)}
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        Preview image
                      </Button>
                      <Button
                        className="h-9 rounded-lg px-3 text-xs text-muted-foreground"
                        type="button"
                        variant="ghost"
                        disabled={isLocked}
                        onClick={() => handleLogoSelection(undefined)}
                      >
                        Remove photo
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs leading-5 text-muted-foreground">
                    Choose an image to preview and adjust its framing.
                  </p>
                )}
                {logoError ? <FormError>{logoError}</FormError> : null}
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
                  ? "Setting up organisation"
                  : organization
                    ? "Continue"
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
        onClose={() => setIsLogoPreviewOpen(false)}
      >
        <div className="space-y-4 p-5">
          <header className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 id="logo-preview-title" className="text-sm font-semibold">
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
                objectFit={logoDisplayMode === "crop" ? "cover" : "contain"}
                objectPosition={`${logoCropPosition.x * 100}% ${logoCropPosition.y * 100}%`}
                pixelFadeInDuration={550}
                maxAnimationDelay={450}
                colorRevealDelay={650}
              />
            ) : null}
          </div>
        </div>
      </dialog>
    </>
  );
}
