import type { Metadata } from "next";

import { OrganizationOnboardingWizard } from "@/components/onboarding/organization-onboarding-wizard";

export const metadata: Metadata = {
  title: "Set up your workspace | TeamOS",
};

export default function OnboardingPage() {
  return <OrganizationOnboardingWizard />;
}
