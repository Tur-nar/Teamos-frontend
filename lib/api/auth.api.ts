import { z } from "zod";

import { client } from "@/lib/api/client";
import { authClient, type TeamOSSession } from "@/lib/auth/auth-client";
import type { SignInValues, SignUpValues } from "@/types/auth";

const uploadLogoEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    url: z.string().min(1),
  }),
});

const completeOnboardingEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    onboarded: z.literal(true),
  }),
});

export async function GetSessionApi(): Promise<TeamOSSession | null> {
  const { data, error } = await authClient.getSession();

  if (error) {
    throw new Error(error.message ?? "Could not confirm your session.");
  }

  return data ?? null;
}

export async function SignUpApi(form: SignUpValues) {
  const { data, error } = await authClient.signUp.email({
    name: form.name,
    email: form.email,
    password: form.password,
  });

  if (error) {
    throw new Error(error.message ?? "Failed to create account.");
  }

  if (!data) {
    throw new Error("Failed to create account.");
  }

  return data;
}

export async function SignInApi(form: SignInValues) {
  const { data, error } = await authClient.signIn.email({
    email: form.email,
    password: form.password,
  });

  if (error) {
    throw new Error(error.message ?? "Failed to sign in.");
  }

  if (!data) {
    throw new Error("Failed to sign in.");
  }

  return data;
}

export async function SignOutApi() {
  const { data, error } = await authClient.signOut();

  if (error) {
    throw new Error(error.message ?? "Failed to sign out.");
  }

  return data;
}

export async function VerifyEmailApi(token: string) {
  const { data, error } = await authClient.verifyEmail({
    query: { token },
  });

  if (error) {
    throw new Error(error.message ?? "Verification failed.");
  }

  return data;
}

export async function SendVerificationEmailApi(email: string) {
  const { data, error } = await authClient.sendVerificationEmail({
    email,
  });

  if (error) {
    throw new Error(error.message ?? "Failed to send verification email.");
  }

  return data;
}

export async function UploadOrgLogoApi(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("logo", file);

  const raw = await client.post<unknown>("/upload/org-logo", formData);
  const parsed = uploadLogoEnvelopeSchema.safeParse(raw);

  if (!parsed.success) {
    throw new Error(
      "The organization logo upload response did not match the expected shape.",
    );
  }

  return parsed.data.data.url;
}

export async function CompleteOnboardingApi(): Promise<{ onboarded: true }> {
  const raw = await client.patch<unknown>("/users/me/complete-onboarding");
  const parsed = completeOnboardingEnvelopeSchema.safeParse(raw);

  if (!parsed.success) {
    throw new Error(
      "The onboarding completion response did not confirm onboarded status.",
    );
  }

  return parsed.data.data;
}
