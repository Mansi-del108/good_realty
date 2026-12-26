import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; resetToken?: string }>;
}) {
  const { next, resetToken } = await searchParams;
  return <AuthForm mode="login" next={next || "/"} resetToken={resetToken || ""} />;
}
