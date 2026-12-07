"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";

import { useTheme } from "@/providers/theme-provider";
import { BorderBeam } from "@/components/ui/border-beam";
import { RainbowButton } from "@/components/ui/rainbow-button";
import { notifications } from "@/lib/notifications";
import { useSignUp } from "@/features/auth/hooks/use-auth-actions";
import { savePendingVerificationEmail } from "@/features/auth/utils/pending-verification-email";

const signUpSchema = z
  .object({
    name: z.string().trim().min(1, { error: "Enter your name." }),
    email: z.email({ error: "Enter a valid email address." }),
    password: z
      .string()
      .min(8, { error: "Use at least 8 characters." })
      .max(128, { error: "Use no more than 128 characters." }),
    confirmPassword: z.string().min(1, { error: "Confirm your password." }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    error: "Passwords do not match.",
  });

type SignUpFormValues = z.infer<typeof signUpSchema>;

function getErrorMessage(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "Registration could not be completed.";
}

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

export function SignUpForm() {
  const router = useRouter();
  const signUp = useSignUp();
  const { resolvedTheme } = useTheme();
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [needsVerificationRecovery, setNeedsVerificationRecovery] =
    useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: SignUpFormValues) {
    try {
      const result = await signUp.mutateAsync({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });

      if ("error" in result && result.error) {
        notifications.error("Sign-up failed", {
          description: getErrorMessage(result.error),
        });
        return;
      }

      const emailSaved = savePendingVerificationEmail(values.email.trim());
      if (!emailSaved) {
        setNeedsVerificationRecovery(true);
        notifications.warning("Account created", {
          description:
            "We could not remember your email in this browser. Continue to verification or use the sign-in link to recover.",
        });
        return;
      }

      notifications.success("Account created", {
        description: "Check your inbox for a verification link.",
      });
      router.replace("/verify-email");
    } catch (error) {
      notifications.error("Sign-up failed", {
        description: getErrorMessage(error),
      });
    }
  }

  const inputClassName =
    "relative z-10 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/30";
  const passwordInputClassName = `${inputClassName} pr-11`;

  if (needsVerificationRecovery) {
    return (
      <div className="space-y-5" role="status">
        <div className="rounded-lg border border-border bg-muted/40 p-4">
          <p className="text-sm font-medium text-foreground">
            Account created
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            We could not remember your email in this browser, so resend details
            may be unavailable. Continue to verification or use the sign-in
            link below to recover.
          </p>
        </div>
        <RainbowButton
          type="button"
          size="lg"
          className="w-full rounded-lg"
          onClick={() => router.replace("/verify-email")}
        >
          Continue to verification
        </RainbowButton>
      </div>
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
            htmlFor="sign-up-name"
          >
            Name
          </label>
          <div className="relative rounded-lg">
            <input
              id="sign-up-name"
              autoComplete="name"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "sign-up-name-error" : undefined}
              className={inputClassName}
              {...register("name")}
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
          {errors.name ? (
            <p
              id="sign-up-name-error"
              className="text-sm text-destructive"
              role="alert"
            >
              {errors.name.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-foreground"
            htmlFor="sign-up-email"
          >
            Email
          </label>
          <div className="relative rounded-lg">
            <input
              id="sign-up-email"
              type="email"
              autoComplete="email"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "sign-up-email-error" : undefined}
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
                initialOffset={35}
                reverse
                className="rounded-lg"
              />
            ) : null}
          </div>
          {errors.email ? (
            <p
              id="sign-up-email-error"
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
            htmlFor="sign-up-password"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="sign-up-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "sign-up-password-error" : undefined
              }
              className={passwordInputClassName}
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
                className="rounded-lg"
              />
            ) : null}
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              disabled={isSubmitting}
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
              id="sign-up-password-error"
              className="text-sm text-destructive"
              role="alert"
            >
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-foreground"
            htmlFor="sign-up-confirm-password"
          >
            Confirm password
          </label>
          <div className="relative">
            <input
              id="sign-up-confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={
                errors.confirmPassword
                  ? "sign-up-confirm-password-error"
                  : undefined
              }
              className={passwordInputClassName}
              {...register("confirmPassword")}
            />
            {!prefersReducedMotion ? (
              <BorderBeam
                duration={8}
                size={44}
                borderWidth={1}
                colorFrom={resolvedTheme === "dark" ? "#525252" : "#d4d4d4"}
                colorTo={resolvedTheme === "dark" ? "#fafafa" : "#737373"}
                initialOffset={75}
                reverse
                className="rounded-lg"
              />
            ) : null}
            <button
              type="button"
              onClick={() => setShowConfirmPassword((visible) => !visible)}
              disabled={isSubmitting}
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
              aria-pressed={showConfirmPassword}
              className="absolute inset-y-0 right-0 z-20 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {showConfirmPassword ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.confirmPassword ? (
            <p
              id="sign-up-confirm-password-error"
              className="text-sm text-destructive"
              role="alert"
            >
              {errors.confirmPassword.message}
            </p>
          ) : null}
        </div>

        <RainbowButton
          type="submit"
          size="lg"
          className="w-full rounded-lg"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              Creating account
            </>
          ) : (
            "Create account"
          )}
        </RainbowButton>
    </form>
  );
}
