"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { APP_ROUTES, AUTH_ROUTES } from "@/constants/routes";
import { useSignIn } from "@/hooks/use-auth";
import { useSetActiveOrganization } from "@/hooks/use-organization";
import { ListOrganizationsApi } from "@/lib/api/organization.api";
import { asSessionUser } from "@/lib/auth/auth-client";
import { getSafeInternalDestination } from "@/lib/auth/safe-next";
import { cn } from "@/lib/utils";
import { useTheme } from "@/providers/theme-provider";
import { BorderBeam } from "@/components/ui/border-beam";
import { RainbowButton } from "@/components/ui/rainbow-button";
import { signInSchema, type SignInValues } from "@/types/auth";

type SignInFormProps = {
  orgSlug?: string;
  nextDestination?: string;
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

const inputClassName =
  "relative z-10 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/30";

export function SignInForm({ orgSlug, nextDestination }: SignInFormProps) {
  const router = useRouter();
  const { mutate: signIn, isPending } = useSignIn();
  const { mutateAsync: setActiveOrganization } = useSetActiveOrganization();
  const { resolvedTheme } = useTheme();
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  function onSubmit(values: SignInValues) {
    signIn(
      { email: values.email.trim(), password: values.password },
      {
        onSuccess: async (data) => {
          const user = asSessionUser(data.user);

          if (user && !user.emailVerified) {
            toast.success("Signed in successfully");
            router.replace(AUTH_ROUTES.VERIFY_EMAIL);
            return;
          }

          if (!user?.onboarded) {
            toast.success("Signed in successfully");
            router.replace(APP_ROUTES.ONBOARDING);
            return;
          }

          if (orgSlug) {
            try {
              const orgs = await ListOrganizationsApi();
              const matchedOrg = orgs.find((org) => org.slug === orgSlug);
              if (matchedOrg) {
                await setActiveOrganization({ organizationId: matchedOrg.id });
              }
            } catch {
              // Fall back to /dashboard where OrgPicker lets the user select an org.
            }
          }

          toast.success("Signed in successfully");
          const safeDestination = getSafeInternalDestination(
            nextDestination,
            window.location.origin,
          );
          router.replace(safeDestination ?? APP_ROUTES.DASHBOARD);
        },
        onError: (error: Error) => {
          toast.error("Sign-in failed", {
            description: error.message || "Sign-in could not be completed.",
          });
        },
      },
    );
  }

  return (
    <form
      className="space-y-5"
      onSubmit={handleSubmit(onSubmit)}
      noValidate
    >
      <div className="space-y-2">
        <label
          className="text-sm font-medium text-foreground"
          htmlFor="sign-in-email"
        >
          Email
        </label>
        <div className="relative rounded-lg">
          <input
            id="sign-in-email"
            type="email"
            autoComplete="email"
            disabled={isPending}
            placeholder="name@company.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "sign-in-email-error" : undefined}
            className={inputClassName}
            {...register("email")}
          />
          {!prefersReducedMotion ? (
            <BorderBeam
              duration={8}
              size={44}
              borderWidth={1}
              colorFrom={resolvedTheme === "dark" ? "#525252" : "#d4d4d4"}
              colorTo={resolvedTheme === "dark" ? "#fafafa" : "#737373"}
              initialOffset={10}
              className="rounded-lg"
            />
          ) : null}
        </div>
        {errors.email ? (
          <p
            id="sign-in-email-error"
            className="text-sm text-destructive"
            role="alert"
          >
            {errors.email.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <label
          className="text-sm font-medium text-foreground"
          htmlFor="sign-in-password"
        >
          Password
        </label>
        <div className="relative">
          <input
            id="sign-in-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            disabled={isPending}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password ? "sign-in-password-error" : undefined
            }
            className={cn(inputClassName, "pr-11")}
            {...register("password")}
          />
          {!prefersReducedMotion ? (
            <BorderBeam
              duration={8}
              size={44}
              borderWidth={1}
              colorFrom={resolvedTheme === "dark" ? "#525252" : "#d4d4d4"}
              colorTo={resolvedTheme === "dark" ? "#fafafa" : "#737373"}
              initialOffset={55}
              reverse
              className="rounded-lg"
            />
          ) : null}
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            disabled={isPending}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 z-20 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {showPassword ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {errors.password ? (
          <p
            id="sign-in-password-error"
            className="text-sm text-destructive"
            role="alert"
          >
            {errors.password.message}
          </p>
        ) : null}
      </div>

      <RainbowButton
        type="submit"
        size="lg"
        className="w-full rounded-lg"
        disabled={isPending}
      >
        {isPending ? (
          <>
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            Signing in
          </>
        ) : (
          "Sign in"
        )}
      </RainbowButton>
    </form>
  );
}
