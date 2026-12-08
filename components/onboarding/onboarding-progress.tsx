import { Building2, Check, Rocket, UsersRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AnimatedCircularProgressBar } from "@/components/ui/animated-circular-progress-bar";
import { cn } from "@/lib/utils";
import type { OrganizationSummary } from "@/types/organization";

export const ONBOARDING_STEPS = [
  { label: "Organisation", icon: Building2 },
  { label: "Invite team", icon: UsersRound },
  { label: "Finish", icon: Rocket },
] as const;

function orgInitials(name: string) {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
}

export function FormError({ children }: { children: string }) {
  return (
    <p className="text-sm text-destructive" role="alert">
      {children}
    </p>
  );
}

export function StepHeading({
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

export function SetupProgress({ step }: { step: 1 | 2 | 3 }) {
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
              of 0{ONBOARDING_STEPS.length}
            </span>
          </p>
        </div>
        <AnimatedCircularProgressBar
          ariaLabel="Organisation setup progress"
          ariaValueText={`Step ${step} of ${ONBOARDING_STEPS.length}`}
          className="size-19 shrink-0"
          gaugePrimaryColor="var(--brand)"
          gaugeSecondaryColor="var(--border)"
          max={ONBOARDING_STEPS.length}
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
              width: `${((step - 1) / (ONBOARDING_STEPS.length - 1)) * 100}%`,
            }}
          />
        </div>
        <ol
          className="relative grid grid-cols-3 gap-2"
          aria-label="Onboarding steps"
        >
          {ONBOARDING_STEPS.map(({ label, icon: Icon }, index) => {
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
                    className={cn(
                      "relative z-10 grid size-9 place-items-center rounded-full border transition-colors motion-reduce:transition-none",
                      isComplete
                        ? "border-brand bg-brand text-brand-foreground"
                        : isCurrent
                          ? "border-brand/30 bg-brand/10 text-brand"
                          : "border-border bg-muted/60 text-muted-foreground",
                    )}
                  >
                    {isComplete ? (
                      <Check className="size-4" aria-hidden="true" />
                    ) : (
                      <Icon className="size-4" aria-hidden="true" />
                    )}
                  </span>
                  <span
                    className={cn(
                      "truncate text-[11px] font-medium sm:text-xs",
                      isCurrent ? "text-foreground" : "text-muted-foreground",
                    )}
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

export function OrganizationSummaryCard({
  organization,
}: {
  organization: OrganizationSummary;
}) {
  const brandColor = organization.brandColor ?? "#2563EB";

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-brand/20 bg-brand/5 p-4">
      <span className="shrink-0 place-items-center rounded-2xl text-brand">
        <Avatar className="size-14 rounded-full">
          <AvatarImage src={organization.logo ?? undefined} alt={organization.name} />
          <AvatarFallback className="rounded-xl text-base font-bold bg-primary text-primary-foreground">
            {orgInitials(organization.name)}
          </AvatarFallback>
        </Avatar>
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
        style={{ backgroundColor: brandColor }}
        aria-label={`Organisation brand color ${brandColor}`}
      />
    </div>
  );
}
