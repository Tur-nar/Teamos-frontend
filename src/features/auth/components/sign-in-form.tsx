"use client";

import {
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";

import { useTheme } from "@/providers/theme-provider";
import { BorderBeam } from "@/components/ui/border-beam";
import { RainbowButton } from "@/components/ui/rainbow-button";
import { useSignInFlow } from "@/features/auth/hooks/use-sign-in-flow";
import { notifications } from "@/lib/notifications";

type SignInFormProps = {
  orgSlug?: string;
  nextDestination?: string;
};

type FormState = "idle" | "loading" | "auth-error" | "network-error";

function getErrorMessage(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "Sign-in could not be completed.";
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

export function SignInForm({
  orgSlug,
  nextDestination,
}: SignInFormProps) {
  const signInFlow = useSignInFlow({
    orgSlug,
    nextDestination,
    onCredentialsAuthenticated: () => {
      notifications.success("Signed in successfully");
    },
  });
  const { resolvedTheme } = useTheme();
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formState, setFormState] = useState<FormState>("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (!email.trim() || !password) {
      setFormState("auth-error");
      setMessage("Enter both your email and password.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormState("auth-error");
      setMessage("Enter a valid email address.");
      return;
    }

    setFormState("loading");

    try {
      await signInFlow.execute({
        email: email.trim(),
        password,
      });
    } catch (error) {
      const message = getErrorMessage(error);
      if (
        message.includes("sign-in succeeded") ||
        message.includes("session could") ||
        message.includes("organization context")
      ) {
        setFormState("network-error");
        setMessage(message);
      } else {
        setFormState("idle");
        notifications.error("Sign-in failed", {
          description: message,
        });
      }
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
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
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={formState === "loading"}
            placeholder="name@company.com"
            className="relative z-10 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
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
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={formState === "loading"}
            className="relative z-10 h-11 w-full rounded-lg border border-input bg-background px-3 pr-11 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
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
            disabled={formState === "loading"}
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
      </div>

      {message ? (
        <p
          className={
            formState === "network-error"
              ? "rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              : "rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          }
          role="alert"
        >
          {message}
        </p>
      ) : null}

      <RainbowButton
        type="submit"
        size="lg"
        className="w-full rounded-lg"
        disabled={formState === "loading"}
      >
        {formState === "loading" ? (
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
