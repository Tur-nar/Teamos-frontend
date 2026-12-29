import type { Metadata } from "next";

import { AuthShell } from "@/components/common/auth-shell";
import { SignUpForm } from "@/components/forms/sign-up-form";

export const metadata: Metadata = {
  title: "Sign up | TM-Management",
};

export default function SignUpPage() {
  return (
    <AuthShell
      authMode="sign-up"
      formTitle="Create your account"
      formDescription="Set up your account to start working with your team."
    >
      <SignUpForm />
    </AuthShell>
  );
}
