"use client";
import { FormEvent, useState } from "react";

export function LeadForm({
  kind = "Enquiry",
  listing,
  listingId,
}: {
  kind?: string;
  listing?: string;
  listingId?: string;
}) {
  const [mode, setMode] = useState<"Enquiry" | "Viewing">(kind === "Viewing" ? "Viewing" : "Enquiry");
  const [viewingType, setViewingType] = useState<"in_person" | "video">("in_person");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const phone = String(data.get("phone") || "").replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      if (listingId) {
        const endpoint = mode === "Viewing" ? "/api/v1/viewings" : "/api/v1/enquiries";
        const body =
          mode === "Viewing"
            ? {
                listingId,
                name: data.get("name"),
                phone,
                viewingType,
                preferredAt: data.get("preferredAt") || "",
                details: data.get("message") || `${viewingType === "video" ? "Video" : "In-person"} viewing request`,
                consent: true,
              }
            : {
                listingId,
                name: data.get("name"),
                phone,
                email: data.get("email") || "",
                budget: data.get("budget") || "",
                timeline: data.get("timeline") || "",
                message: data.get("message") || "",
                consent: true,
              };

        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || "Request could not be sent.");
        }
      }
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="lead-success" role="status">
        <strong>Thank you. We’ll be in touch.</strong>
        <p>
          Your {mode === "Viewing" ? `${viewingType === "video" ? "video" : "private"} viewing request` : "enquiry"}
          {listing ? ` for ${listing}` : ""} has been recorded and shared with the advisor.
        </p>
        <button type="button" onClick={() => setSent(false)}>
          Send another request
        </button>
      </div>
    );
  }

  return (
    <form className="lead-form" onSubmit={submit}>
      {listingId && (
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            className="small-button"
            style={{ flex: 1, background: mode === "Viewing" ? "var(--ink)" : "transparent", color: mode === "Viewing" ? "#fff" : "inherit" }}
            onClick={() => setMode("Viewing")}
          >
            Book viewing
          </button>
          <button
            type="button"
            className="small-button"
            style={{ flex: 1, background: mode === "Enquiry" ? "var(--ink)" : "transparent", color: mode === "Enquiry" ? "#fff" : "inherit" }}
            onClick={() => setMode("Enquiry")}
          >
            Enquire
          </button>
        </div>
      )}

      {mode === "Viewing" && (
        <div style={{ display: "flex", gap: 12, marginBottom: 10, fontSize: 12 }}>
          <label style={{ flexDirection: "row", alignItems: "center", gap: 6, margin: 0 }}>
            <input
              type="radio"
              name="vt"
              checked={viewingType === "in_person"}
              onChange={() => setViewingType("in_person")}
            />
            Private in-person
          </label>
          <label style={{ flexDirection: "row", alignItems: "center", gap: 6, margin: 0 }}>
            <input type="radio" name="vt" checked={viewingType === "video"} onChange={() => setViewingType("video")} />
            Live video viewing
          </label>
        </div>
      )}

      <label>
        Your name
        <input name="name" required autoComplete="name" placeholder="Full name" />
      </label>
      <label>
        Mobile number
        <div className="lead-phone">
          <span>+91</span>
          <input name="phone" required inputMode="tel" autoComplete="tel" placeholder="98765 43210" />
        </div>
      </label>
      {mode === "Enquiry" ? (
        <>
          <label>
            Email address <span className="optional-label">Optional</span>
            <input name="email" type="email" autoComplete="email" placeholder="you@example.com" />
          </label>
          <label>
            Target timeline <span className="optional-label">Optional</span>
            <select name="timeline" defaultValue="3-6 months">
              <option value="0-3 months">Immediate (0–3 months)</option>
              <option value="3-6 months">3–6 months</option>
              <option value="6+ months">6+ months</option>
            </select>
          </label>
        </>
      ) : (
        <label>
          Preferred date & time
          <input name="preferredAt" type="datetime-local" />
        </label>
      )}
      <label>
        {mode === "Viewing" ? "Preferred viewing details" : "How can we help?"}
        <textarea
          name="message"
          required={mode === "Viewing"}
          rows={3}
          placeholder={
            mode === "Viewing"
              ? "Preferred slot, number of attendees or video call preference."
              : "Tell us what you are looking for."
          }
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <label className="consent-row">
        <input name="consent" type="checkbox" required />
        <span>I consent to Good Realty contacting me regarding this residence (DPDP Notice).</span>
      </label>
      <button className="button button-dark" type="submit" disabled={busy}>
        {busy ? "Sending..." : mode === "Viewing" ? "Request viewing" : "Send enquiry"} <span>↗</span>
      </button>
    </form>
  );
}
