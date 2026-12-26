"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";

export function PrivateCircleApplication({ isSignedIn }: { isSignedIn: boolean }) {
  const [tier, setTier] = useState("Private Circle Annual");
  const [budget, setBudget] = useState("₹10–25 Cr");
  const [cities, setCities] = useState<string[]>(["Gurugram", "Delhi"]);
  const [purpose, setPurpose] = useState("");
  const [timeline, setTimeline] = useState("3–6 months");
  const [referralSource, setReferralSource] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  function toggleCity(c: string) {
    setCities((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!cities.length) {
      setStatus("Select at least one NCR city.");
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/v1/memberships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, budget, cities, purpose, timeline, referralSource }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Application failed.");
      setStatus("Application received. Track your review and payment link in your Member Portal.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Unable to submit application.");
    } finally {
      setBusy(false);
    }
  }

  if (!isSignedIn) {
    return (
      <div className="dashboard-form" style={{ marginTop: 32 }}>
        <h3>Apply for Private Circle</h3>
        <p>Sign in or create an account to submit your Private Circle membership brief and return here automatically.</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 14 }}>
          <Link className="button button-dark" href="/login?next=%2Fprivate-circle">
            Sign in to apply <span>↗</span>
          </Link>
          <Link className="button button-outline" href="/signup?role=member&next=%2Fprivate-circle">
            Create member account <span>↗</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="dashboard-form" style={{ marginTop: 32 }} onSubmit={submit}>
      <h3>Submit your Private Circle brief</h3>
      <div className="dashboard-grid">
        <label>
          Membership tier
          <select value={tier} onChange={(e) => setTier(e.target.value)}>
            <option>Private Circle Annual</option>
            <option>Founding Circle</option>
            <option>Family Office Advisory</option>
          </select>
        </label>
        <label>
          Target budget band
          <select value={budget} onChange={(e) => setBudget(e.target.value)}>
            <option>₹5–10 Cr</option>
            <option>₹10–25 Cr</option>
            <option>₹25–50 Cr</option>
            <option>₹50 Cr+</option>
          </select>
        </label>
        <label>
          Acquisition timeline
          <select value={timeline} onChange={(e) => setTimeline(e.target.value)}>
            <option>Immediate (0–3 months)</option>
            <option>3–6 months</option>
            <option>6–12 months</option>
            <option>Exploratory</option>
          </select>
        </label>
        <label>
          How did you hear about us?
          <input value={referralSource} onChange={(e) => setReferralSource(e.target.value)} placeholder="Referral, advisor, press..." />
        </label>
      </div>
      <fieldset style={{ border: "1px solid #cccbc2", padding: 12, marginBottom: 16 }}>
        <legend style={{ fontSize: 12, padding: "0 6px" }}>Preferred NCR cities</legend>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          {["Gurugram", "Delhi", "Noida"].map((c) => (
            <label key={c} className="checkbox-label" style={{ margin: 0 }}>
              <input type="checkbox" checked={cities.includes(c)} onChange={() => toggleCity(c)} />
              {c}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Purpose & brief
        <textarea
          rows={3}
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder="Primary home, multi-generational estate, or architectural preference..."
        />
      </label>
      <button className="button button-dark" type="submit" disabled={busy}>
        {busy ? "Submitting..." : "Submit membership application"} <span>↗</span>
      </button>
      {status && (
        <p role="status" style={{ marginTop: 12 }}>
          {status}{" "}
          <Link href="/buyer#membership" style={{ textDecoration: "underline" }}>
            View status in portal
          </Link>
        </p>
      )}
    </form>
  );
}
