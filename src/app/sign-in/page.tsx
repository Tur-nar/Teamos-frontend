import type { Metadata } from "next";

import { SignInForm } from "@/features/auth/components/sign-in-form";
import { AuthShell } from "@/features/auth/components/auth-shell";

export const metadata: Metadata = {
  title: "Sign in | TeamOS",
};

type SignInPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default async function SignInPage({
  searchParams,
}: SignInPageProps) {
  const params = await searchParams;
  const nextDestination =
    typeof params.next === "string" ? params.next : undefined;

  return (
    <AuthShell>
      <SignInForm nextDestination={nextDestination} />
    </AuthShell>
  );
}
