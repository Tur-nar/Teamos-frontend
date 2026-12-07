"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  Mail,
  RotateCcw,
} from "lucide-react";

import { AuthShell } from "@/features/auth/components/auth-shell";
import { RainbowButton } from "@/components/ui/rainbow-button";
import {
  useSendVerificationEmail,
  useVerifyEmail,
} from "@/features/auth/hooks/use-auth-actions";
import { getPendingVerificationEmail } from "@/features/auth/utils/pending-verification-email";
import { notifications } from "@/lib/notifications";

type VerificationState =
  | "waiting"
  | "verifying"
  | "success"
  | "invalid"
  | "expired"
  | "error";

function getErrorMessage(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "The verification request could not be completed.";
}

function VerificationContent() {
  const router = useRouter();
  const { mutateAsync: verifyEmail } = useVerifyEmail();
  const { mutateAsync: sendVerificationEmail } =
    useSendVerificationEmail();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const verificationStarted = useRef(false);
  const registeredEmail = useSyncExternalStore(
    () => () => {},
    getPendingVerificationEmail,
    () => "",
  );
  const [resending, setResending] = useState(false);
  const [verificationState, setVerificationState] =
    useState<VerificationState>(token ? "verifying" : "waiting");
  const [verificationMessage, setVerificationMessage] = useState("");

  useEffect(() => {
    if (!token || verificationStarted.current) {
      return;
    }

    verificationStarted.current = true;
    const verificationToken = token;

    async function completeVerification() {
      try {
        const result = await verifyEmail(verificationToken);

        if ("error" in result && result.error) {
          const message = getErrorMessage(result.error);
          const lowerMessage = message.toLowerCase();

          if (
            lowerMessage.includes("expired") ||
            lowerMessage.includes("expir")
          ) {
            setVerificationState("expired");
          } else if (
            lowerMessage.includes("invalid") ||
            lowerMessage.includes("not found")
          ) {
            setVerificationState("invalid");
          } else {
            setVerificationState("error");
          }
          setVerificationMessage(message);
          return;
        }

        setVerificationState("success");
        notifications.success("Email verified", {
          description: "Your email address has been verified.",
        });
      } catch (error) {
        setVerificationState("error");
        setVerificationMessage(getErrorMessage(error));
      }
    }

    void completeVerification();
  }, [token, verifyEmail]);

  async function handleResend() {
    if (!registeredEmail || resending) {
      return;
    }

    setResending(true);
    try {
      const result = await sendVerificationEmail(registeredEmail);

      if ("error" in result && result.error) {
        notifications.error("Verification email not sent", {
          description: getErrorMessage(result.error),
        });
        return;
      }

      notifications.success("Request received", {
        description: "Your verification email request was accepted.",
      });
    } catch (error) {
      notifications.error("Verification email not sent", {
        description: getErrorMessage(error),
      });
    } finally {
      setResending(false);
    }
  }

  const isWaiting = verificationState === "waiting";

  return (
    <AuthShell
      authMode="sign-up"
      formTitle={
        verificationState === "success"
          ? "Email verified"
          : verificationState === "verifying"
            ? "Verifying your email"
            : verificationState === "expired"
              ? "Verification link expired"
              : verificationState === "invalid"
                ? "Invalid verification link"
                : verificationState === "error"
                  ? "Verification unavailable"
                  : "Check your inbox"
      }
      formDescription={
        verificationState === "success"
          ? "Your email address has been successfully verified."
          : verificationState === "verifying"
            ? "We are checking the verification link."
            : verificationState === "expired"
              ? "Request a new link and try again."
              : verificationState === "invalid"
                ? "This link could not be verified."
                : verificationState === "error"
                  ? "The verification link could not be processed."
                  : "We sent verification instructions to the email address you registered."
      }
    >
      {isWaiting ? (
        <div className="space-y-5">
          <div className="flex size-12 items-center justify-center rounded-full border border-border bg-muted text-foreground">
            <Mail className="size-5" aria-hidden="true" />
          </div>

          {registeredEmail ? (
            <p className="text-sm text-muted-foreground">
              Verification email:{" "}
              <span className="font-medium text-foreground">
                {registeredEmail}
              </span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Open your inbox and click the verification link in the email.
            </p>
          )}

          <p className="text-sm leading-6 text-muted-foreground">
            Check your inbox and spam folder, then open the link to verify your
            account.
          </p>

          <RainbowButton
            type="button"
            size="lg"
            className="w-full rounded-lg"
            disabled={!registeredEmail || resending}
            onClick={handleResend}
          >
            {resending ? (
              <>
                <LoaderCircle
                  className="size-4 animate-spin"
                  aria-hidden="true"
                />
                Sending verification email
              </>
            ) : (
              <>
                <RotateCcw className="size-4" aria-hidden="true" />
                Resend verification email
              </>
            )}
          </RainbowButton>

          {!registeredEmail ? (
            <p className="text-xs text-muted-foreground">
              The registered email address is unavailable. Sign up again or
              continue from the sign-in flow.
            </p>
          ) : null}
        </div>
      ) : verificationState === "verifying" ? (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-muted/40 px-6 py-10 text-center">
          <LoaderCircle
            className="size-7 animate-spin text-foreground"
            aria-hidden="true"
          />
          <p className="text-sm text-muted-foreground">
            Verifying your email address...
          </p>
        </div>
      ) : verificationState === "success" ? (
        <div className="space-y-5">
          <div
            className="flex gap-3 rounded-lg border border-border bg-muted/40 p-4"
            role="status"
          >
            <CheckCircle2
              className="mt-0.5 size-5 shrink-0 text-foreground"
              aria-hidden="true"
            />
            <p className="text-sm leading-6 text-muted-foreground">
              Email verification completed. Continue when you are ready.
            </p>
          </div>

          <RainbowButton
            type="button"
            size="lg"
            className="w-full rounded-lg"
            onClick={() => router.replace("/onboarding")}
          >
            Continue
          </RainbowButton>
        </div>
      ) : (
        <div className="space-y-5">
          <div
            className="flex gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4"
            role="alert"
          >
            <AlertCircle
              className="mt-0.5 size-5 shrink-0 text-destructive"
              aria-hidden="true"
            />
            <p className="text-sm leading-6 text-muted-foreground">
              {verificationMessage ||
                "This verification link could not be used."}
            </p>
          </div>

          {registeredEmail ? (
            <RainbowButton
              type="button"
              size="lg"
              variant="outline"
              className="w-full rounded-lg"
              disabled={resending}
              onClick={handleResend}
            >
              {resending ? (
                <>
                  <LoaderCircle
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                  Sending verification email
                </>
              ) : (
                "Request a new verification email"
              )}
            </RainbowButton>
          ) : null}
        </div>
      )}
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          formTitle="Verifying your email"
          formDescription="We are checking the verification link."
        >
          <div className="flex justify-center py-10">
            <LoaderCircle
              className="size-7 animate-spin text-foreground"
              aria-hidden="true"
            />
          </div>
        </AuthShell>
      }
    >
      <VerificationContent />
    </Suspense>
  );
}