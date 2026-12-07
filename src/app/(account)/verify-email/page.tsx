import type { Metadata } from "next";

import { VerifyEmailPage } from "@/features/auth/components/verify-email-page";

export const metadata: Metadata = {
  title: "Verify email | TeamOS",
};

export default function VerifyEmailRoute() {
  return <VerifyEmailPage />;
}
