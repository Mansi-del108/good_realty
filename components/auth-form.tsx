"use client";
import { BrandLogo } from "@/components/brand-logo";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

async function syncBrowserSavedData() {
  try {
    const searches = JSON.parse(localStorage.getItem("good-saved-searches") || "[]") as string[];
    for (const q of searches.slice(0, 5)) {
      await fetch("/api/v1/buyer/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, frequency: "daily" }),
      });
    }
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("good-saved:") && localStorage.getItem(key) === "1") {
        const listingId = key.replace("good-saved:", "");
        if (listingId) {
          await fetch("/api/v1/buyer/saved-homes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ listingId, saved: true }),
          });
        }
      }
    }
  } catch {
    // Non-blocking sync
  }
}

export function AuthForm({
  mode,
  next = "/",
  role = "buyer",
  resetToken = "",
}: {
  mode: "login" | "signup";
  next?: string;
  role?: string;
  resetToken?: string;
}) {
  const signup = mode === "signup";
  const [loginMethod, setLoginMethod] = useState<"password" | "otp" | "forgot">(resetToken ? "forgot" : "password");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [code, setCode] = useState("");
  const [devCodeHint, setDevCodeHint] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [selectedRole, setSelectedRole] = useState(role);
  const [city, setCity] = useState("Gurugram");
  const [sellerType, setSellerType] = useState<"agent" | "owner">("owner");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(300);

  useEffect(() => {
    if (step !== "code") return;
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [step]);

  function safeRedirect(fallback: string) {
    const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
    window.location.assign(dest);
  }

  async function sendSignup() {
    const response = await fetch("/api/v1/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        phone: phone.replace(/\D/g, ""),
        email: email.trim(),
        password,
        role: selectedRole,
        city,
        sellerType,
        consent: true,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Unable to send code.");
    if (result.devPreviewCode) {
      setDevCodeHint(`Dev preview OTP: ${result.devPreviewCode}`);
    }
  }

  async function submitPhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      if (!signup) {
        if (loginMethod === "password") {
          const response = await fetch("/api/v1/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.message || "Sign in failed.");
          await syncBrowserSavedData();
          const roles: string[] = result.data?.roles || [];
          const defaultDest = roles.includes("lister") ? "/seller" : "/buyer";
          safeRedirect(next !== "/" ? next : defaultDest);
        } else if (loginMethod === "otp") {
          const response = await fetch("/api/v1/auth/otp/request", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ identifier: email.trim(), channel: email.includes("@") ? "email" : "sms" }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.message || "Unable to send OTP.");
          if (result.devPreviewCode) setDevCodeHint(`Dev preview OTP: ${result.devPreviewCode}`);
          setStep("code");
          setSeconds(300);
          setCode("");
        } else {
          if (resetToken) {
            const response = await fetch("/api/v1/auth/password-reset/confirm", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token: resetToken, newPassword }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Reset failed.");
            setInfo("Password updated. You can now sign in.");
            setLoginMethod("password");
          } else {
            const response = await fetch("/api/v1/auth/password-reset/request", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: email.trim() }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Reset request failed.");
            setInfo(result.message || "Check your email for a 30-minute reset link.");
            if (result.devPreviewToken) {
              setDevCodeHint(`Dev reset link: /login?resetToken=${result.devPreviewToken}`);
            }
          }
        }
      } else {
        if (phone.replace(/\D/g, "").length !== 10 || name.trim().length < 2 || !email || password.length < 10) {
          throw new Error("Check your name, 10-digit mobile, email and password (10+ characters).");
        }
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        await sendSignup();
        setStep("code");
        setSeconds(300);
        setCode("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const endpoint = signup ? "/api/v1/auth/verify-email" : "/api/v1/auth/otp/verify";
      const payload = signup ? { email: email.trim(), code } : { identifier: email.trim(), code };
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Verification failed.");
      await syncBrowserSavedData();
      const defaultDest = selectedRole === "lister" ? "/seller" : "/buyer";
      safeRedirect(next !== "/" ? next : defaultDest);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError("");
    setBusy(true);
    try {
      if (signup) await sendSignup();
      else {
        const res = await fetch("/api/v1/auth/otp/request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier: email.trim(), channel: email.includes("@") ? "email" : "sms" }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.message);
        if (j.devPreviewCode) setDevCodeHint(`Dev preview OTP: ${j.devPreviewCode}`);
      }
      setCode("");
      setSeconds(300);
      setInfo("A new verification code was sent.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to resend.");
    } finally {
      setBusy(false);
    }
  }

  if (signup && step === "phone") {
    return (
      <main className="signup-page">
        <section className="signup-panel">
          <p className="eyebrow">JOIN GOODREALTY</p>
          <h1>Create your account</h1>
          <p className="signup-intro">First, tell us who you are.</p>
          <form onSubmit={submitPhone}>
            <div className="signup-roles">
              {[
                { key: "buyer", icon: "⌂", title: "I WANT TO BUY", detail: "Find and enquire about homes" },
                { key: "agent", icon: "⚖", title: "I'M AN AGENT", detail: "Represent buyers and sellers" },
                { key: "owner", icon: "⌑", title: "I'M AN OWNER", detail: "List my property for sale" },
              ].map((item) => (
                <button
                  type="button"
                  key={item.key}
                  aria-pressed={item.key === (selectedRole === "buyer" ? "buyer" : sellerType)}
                  onClick={() => {
                    setSelectedRole(item.key === "buyer" ? "buyer" : "lister");
                    if (item.key !== "buyer") setSellerType(item.key as "agent" | "owner");
                  }}
                >
                  <span className="role-icon">{item.icon}</span>
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </button>
              ))}
            </div>
            <div className="signup-fields">
              <label className="signup-full">
                FULL NAME
                <input required minLength={2} placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </label>
              <label>
                EMAIL
                <input required type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              </label>
              <label>
                PHONE (10-DIGIT)
                <input required type="tel" placeholder="9876543210" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>
              <label>
                PASSWORD (10+ CHARS)
                <div className="signup-password">
                  <input
                    required
                    minLength={10}
                    type={showPassword ? "text" : "password"}
                    placeholder="At least 10 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? "HIDE" : "SHOW"}
                  </button>
                </div>
              </label>
              <label>
                CONFIRM PASSWORD
                <input
                  required
                  minLength={10}
                  type={showPassword ? "text" : "password"}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </label>
              <label>
                CITY
                <select value={city} onChange={(e) => setCity(e.target.value)}>
                  <option value="Gurugram">Gurugram</option>
                  <option value="Delhi">Delhi</option>
                  <option value="Noida">Noida</option>
                </select>
              </label>
            </div>
            <p style={{ fontSize: 12, color: "var(--muted)", margin: "10px 0 14px" }}>
              By creating an account you consent to Good Realty processing your contact details for property enquiries and verification (DPDP Act, 2023).
            </p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="signup-submit" disabled={busy}>
              {busy ? "SENDING CODE..." : "CREATE ACCOUNT"}
            </button>
          </form>
          <p className="auth-switch">
            Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link>
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand auth-brand" href="/">
          <BrandLogo />
        </Link>
        <p className="eyebrow">{signup ? "VERIFY YOUR EMAIL" : "WELCOME BACK"}</p>
        <h1>{signup ? "Enter your verification code." : "Sign in to Good Realty."}</h1>
        <p className="auth-intro">
          {signup
            ? "Confirm your 6-digit code to activate your Good Realty account."
            : "Access your saved homes, viewings, listings or Private Circle portal."}
        </p>

        {!signup && step === "phone" && (
          <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
            <button
              type="button"
              className="small-button"
              style={{ fontWeight: loginMethod === "password" ? 700 : 400 }}
              onClick={() => {
                setLoginMethod("password");
                setError("");
              }}
            >
              Password
            </button>
            <button
              type="button"
              className="small-button"
              style={{ fontWeight: loginMethod === "otp" ? 700 : 400 }}
              onClick={() => {
                setLoginMethod("otp");
                setError("");
              }}
            >
              One-time code (OTP)
            </button>
            <button
              type="button"
              className="small-button"
              style={{ fontWeight: loginMethod === "forgot" ? 700 : 400 }}
              onClick={() => {
                setLoginMethod("forgot");
                setError("");
              }}
            >
              Reset password
            </button>
          </div>
        )}

        {step === "phone" ? (
          <form onSubmit={submitPhone} noValidate>
            {loginMethod === "forgot" && resetToken ? (
              <label>
                New password (10+ characters)
                <input
                  name="newPassword"
                  type="password"
                  required
                  minLength={10}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </label>
            ) : (
              <>
                <label>
                  {loginMethod === "otp" ? "Mobile number or email" : "Email or mobile number"}
                  <input
                    name="email"
                    type="text"
                    placeholder="you@example.com or 9876543210"
                    autoComplete="username"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                {loginMethod === "password" && (
                  <label>
                    Password
                    <input
                      name="password"
                      type="password"
                      placeholder="Your password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                  </label>
                )}
              </>
            )}
            {info && (
              <p role="status" style={{ color: "#28583b", fontSize: 13 }}>
                {info}
              </p>
            )}
            {devCodeHint && (
              <p role="note" style={{ background: "#eef3fa", padding: "8px 10px", borderRadius: 6, fontSize: 12 }}>
                {devCodeHint}
              </p>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="button button-dark auth-submit" type="submit" disabled={busy}>
              {loginMethod === "password"
                ? "Sign in"
                : loginMethod === "otp"
                  ? "Send 6-digit OTP"
                  : resetToken
                    ? "Save new password"
                    : "Send reset link"}
              <span>↗</span>
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} noValidate>
            <div className="otp-heading">
              <button type="button" onClick={() => setStep("phone")} aria-label="Change contact">
                ←
              </button>
              <div>
                <strong>Enter the 6-digit code</strong>
                <span>Sent to {email}</span>
              </div>
            </div>
            {devCodeHint && (
              <p role="note" style={{ background: "#eef3fa", padding: "8px 10px", borderRadius: 6, fontSize: 12 }}>
                {devCodeHint}
              </p>
            )}
            <label className="otp-label">
              <span className="sr-only">Verification code</span>
              <input
                className="otp-input"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                pattern="[0-9]*"
                placeholder="• • • • • •"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              />
            </label>
            <p>Code expires in 5 minutes (locks after 5 wrong tries).</p>
            {info && <p role="status">{info}</p>}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="button button-dark auth-submit" type="submit" disabled={busy}>
              Verify and continue <span>↗</span>
            </button>
            <div className="otp-footer">
              <span>
                {seconds ? "Code expires in " + Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0") : "Code expired"}
              </span>
              <button type="button" disabled={busy || seconds > 240} onClick={resend}>
                Resend code
              </button>
            </div>
          </form>
        )}

        <p className="auth-switch">
          {signup ? "Already have an account?" : "New to Good Realty?"}{" "}
          <Link href={signup ? `/login?next=${encodeURIComponent(next)}` : `/signup?next=${encodeURIComponent(next)}`}>
            {signup ? "Sign in" : "Create an account"}
          </Link>
        </p>
        <p className="auth-switch" style={{ marginTop: 6, fontSize: 12 }}>
          Administrator? <Link href="/admin/login">Sign in to Admin Console (2FA)</Link>
        </p>
        <p className="auth-terms">
          By continuing, you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Notice</Link>.
        </p>
      </section>
      <aside className="auth-aside">
        <div className="auth-aside-photo"></div>
        <div className="auth-aside-copy">
          <p className="eyebrow">GOOD REALTY · DELHI NCR</p>
          <p>
            Find a home
            <br />
            that feels like <em>you.</em>
          </p>
        </div>
      </aside>
    </main>
  );
}
