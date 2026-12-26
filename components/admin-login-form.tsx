"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";

export function AdminLoginForm({ next = "/admin" }: { next?: string }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/v1/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password, totpCode: totpCode.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Admin authentication failed.");
      const safeNext = next.startsWith("/admin") ? next : "/admin";
      window.location.assign(safeNext);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand auth-brand" href="/">
          <BrandLogo />
        </Link>
        <p className="eyebrow">RESTRICTED STAFF PORTAL</p>
        <h1>Administrator Console</h1>
        <p className="auth-intro">
          Two-factor authentication (TOTP) is mandatory for all administrators. Admin sessions expire after 8 hours.
        </p>
        <form onSubmit={submit}>
          <label>
            Admin email or mobile
            <input
              name="identifier"
              required
              autoComplete="username"
              placeholder="admin@goodrealty.in"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label>
            6-digit authenticator code (2FA)
            <input
              name="totpCode"
              required
              inputMode="numeric"
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="000000"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button button-dark auth-submit" type="submit" disabled={busy}>
            {busy ? "Verifying 2FA..." : "Sign in to Admin Console"} <span>↗</span>
          </button>
        </form>
        <p className="auth-switch">
          Looking for the buyer or seller portal? <Link href="/login">User sign in</Link>
        </p>
      </section>
      <aside className="auth-aside">
        <div className="auth-aside-photo"></div>
        <div className="auth-aside-copy">
          <p className="eyebrow">GOOD REALTY · GOVERNANCE</p>
          <p>
            Every approval & verification
            <br />
            is <em>logged.</em>
          </p>
        </div>
      </aside>
    </main>
  );
}
