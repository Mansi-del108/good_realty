import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: false } };
export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string; role?: string }> }) { const query = await searchParams; const role = ["buyer", "lister", "member"].includes(query.role ?? "") ? query.role! : "buyer"; return <AuthForm mode="signup" next={query.next ?? "/"} role={role} />; }
