"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";

import { AUTH_ROUTES } from "@/constants/routes";
import { useTheme } from "@/providers/theme-provider";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { Particles } from "@/components/ui/particles";
import Text3DFlip from "@/components/ui/text-3d-flip";

type AuthShellProps = {
  children: ReactNode;
  authMode?: "sign-in" | "sign-up";
  formTitle?: string;
  formDescription?: string;
  organizationSlug?: string;
};

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
  const mediaQuery = window.matchMedia(reducedMotionQuery);
  mediaQuery.addEventListener("change", onChange);

  return () => mediaQuery.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot() {
  return window.matchMedia(reducedMotionQuery).matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

export function AuthShell({
  children,
  authMode = "sign-in",
  formTitle = "Sign in",
  formDescription = "Enter your account details to continue to TeamOS.",
  organizationSlug,
}: AuthShellProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );

  return (
    <main
      className="grid min-h-dvh overflow-x-hidden bg-background text-foreground lg:grid-cols-[minmax(0,1.15fr)_minmax(420px,0.85fr)]"
      data-branding="fallback"
    >
      <section className="relative hidden overflow-hidden border-r border-border bg-foreground px-12 py-12 text-background lg:flex lg:flex-col lg:justify-between xl:px-16">
        {!prefersReducedMotion ? (
          <Particles
            className="pointer-events-none absolute inset-0"
            quantity={72}
            staticity={65}
            ease={35}
            size={1.1}
            color={resolvedTheme === "dark" ? "#262626" : "#e5e5e5"}
            vx={0.05}
            vy={-0.05}
            aria-hidden="true"
          />
        ) : null}

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg border border-background/25 text-sm font-semibold">
            T
          </div>
          <span className="text-sm font-semibold tracking-wide">
            TM-Management
          </span>
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-background/60">
            {organizationSlug ?? "Organizational workspace"}
          </p>
          <Text3DFlip
            as="h2"
            className="min-h-[1.05em] max-w-xl text-5xl font-sans font-semibold leading-[1.05] tracking-[-0.04em] xl:text-6xl"
            textClassName="font-sans"
            flipTextClassName="font-sans"
            rotateDirection="top"
            staggerDuration={0.07}
            staggerFrom="first"
            autoFlipInterval={prefersReducedMotion ? undefined : 6500}
            lines={["Organize.", "Collaborate.", "Deliver Tasks."]}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 1.15, ease: [0.22, 1, 0.36, 1] }
            }
          >
            Organize.
          </Text3DFlip>
          <p className="text-xl font-sans font-medium leading-7 text-background/80">
            with your team
          </p>
          <p className="max-w-lg text-lg leading-8 text-background/70">
            Coordinate projects, teams, and priorities in one clear workspace
            built for accountable organizations.
          </p>
        </div>

        <p className="relative z-10 text-xs text-background/55">
          Secure access for your organization
        </p>
      </section>

      <section className="relative flex min-h-dvh items-center px-6 py-10 sm:px-10 lg:border-l lg:border-border lg:px-12 xl:px-16">
        <AnimatedThemeToggler
          theme={resolvedTheme}
          onThemeChange={setTheme}
          duration={400}
          variant="circle"
          aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} theme`}
          className="absolute top-6 right-6 flex size-10 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        />

        <div className="mx-auto w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <div className="mb-8 flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-lg border border-foreground/20 text-sm font-semibold">
                T
              </div>
              <span className="text-sm font-semibold tracking-wide">
                TM-Management
              </span>
            </div>
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              {organizationSlug ?? "Organizational workspace"}
            </p>
            <Text3DFlip
              as="h1"
              className="min-h-[1.2em] max-w-md text-3xl font-sans font-semibold tracking-tight sm:text-4xl"
              textClassName="font-sans"
              flipTextClassName="font-sans"
              rotateDirection="top"
              staggerDuration={0.07}
              staggerFrom="first"
              autoFlipInterval={prefersReducedMotion ? undefined : 6500}
              lines={["Organize.", "Collaborate.", "Deliver."]}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 1.15, ease: [0.22, 1, 0.36, 1] }
              }
            >
              Organize.
            </Text3DFlip>
            <p className="mt-2 text-lg font-sans font-medium text-muted-foreground">
              with your team
            </p>
          </div>

          <header className="mb-8 lg:block">
            <h1 className="text-3xl font-semibold tracking-tight">
              {formTitle}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {formDescription}
            </p>
          </header>

          {children}
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {authMode === "sign-up"
              ? "Already have an account? "
              : "Don't have an account? "}
            <Link
              href={
                authMode === "sign-up"
                  ? AUTH_ROUTES.SIGN_IN
                  : AUTH_ROUTES.SIGN_UP
              }
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              {authMode === "sign-up" ? "Sign in" : "Sign up"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
