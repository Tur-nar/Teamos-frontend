import type { Metadata } from "next";

import { AuthShell } from "@/components/common/auth-shell";
import { SignInForm } from "@/components/forms/sign-in-form";

type OrganizationSignInPageProps = {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
};

export async function generateMetadata({
  params,
}: OrganizationSignInPageProps): Promise<Metadata> {
  const { orgSlug } = await params;

  return {
    title: `Sign in to ${orgSlug} | TeamOS`,
  };
}

export default async function OrganizationSignInPage({
  params,
  searchParams,
}: OrganizationSignInPageProps) {
  const { orgSlug } = await params;
  const search = await searchParams;
  const nextDestination =
    typeof search.next === "string" ? search.next : undefined;

  return (
    <AuthShell organizationSlug={orgSlug}>
      <SignInForm orgSlug={orgSlug} nextDestination={nextDestination} />
    </AuthShell>
  );
}
