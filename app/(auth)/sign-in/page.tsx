import type { Metadata } from "next";

import { AuthShell } from "@/components/common/auth-shell";
import { SignInForm } from "@/components/forms/sign-in-form";

export const metadata: Metadata = {
  title: "Sign in | TeamOS",
};

type SignInPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const nextDestination =
    typeof params.next === "string" ? params.next : undefined;

  return (
    <AuthShell>
      <SignInForm nextDestination={nextDestination} />
    </AuthShell>
  );
}
