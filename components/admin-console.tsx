"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import type { Listing, MembershipRecord, User } from "@/lib/store";

export function AdminChecklistDecision({ listingId }: { listingId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  const [checks, setChecks] = useState({
    priceFloor: true,
    reraChecked: true,
    photosSharp: true,
    authorityConfirmed: true,
    addressMatchesPin: true,
  });

  const allChecked = Object.values(checks).every(Boolean);

  async function decide(decision: "APPROVE" | "REQUEST_CHANGES" | "REJECT") {
    if (decision === "APPROVE" && !allChecked) {
      setMessage("Complete all 5 moderation checklist items before approving.");
      return;
    }
    if (decision !== "APPROVE" && !reason.trim()) {
      setMessage("Enter a reason for this decision.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/v1/admin/listings/" + encodeURIComponent(listingId) + "/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reason: reason.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Decision failed.");
      setMessage("Updated to " + result.data.status);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Decision failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-actions" style={{ flexDirection: "column", alignItems: "stretch" }}>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12 }}>
        {[
          ["priceFloor", "Price ≥ ₹5 Cr"],
          ["reraChecked", "RERA ID / reason verified"],
          ["photosSharp", "8+ sharp real photos & floor plan"],
          ["authorityConfirmed", "Seller authority confirmed"],
          ["addressMatchesPin", "Address matches map pin"],
        ].map(([key, label]) => (
          <label key={key} style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: "0 0 auto", margin: 0 }}>
            <input
              type="checkbox"
              checked={checks[key as keyof typeof checks]}
              onChange={(e) => setChecks((c) => ({ ...c, [key]: e.target.checked }))}
            />
            {label}
          </label>
        ))}
      </div>
      <label>
        Review reason (required for rejection or changes)
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} />
      </label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" disabled={busy} onClick={() => decide("APPROVE")}>
          Approve & Publish
        </button>
        <button type="button" disabled={busy} onClick={() => decide("REQUEST_CHANGES")}>
          Request changes
        </button>
        <button type="button" disabled={busy} onClick={() => decide("REJECT")}>
          Reject
        </button>
        <span role="status">{message}</span>
      </div>
    </div>
  );
}

export function AdminMembershipBoard({
  memberships,
  users,
  advisors,
}: {
  memberships: MembershipRecord[];
  users: User[];
  advisors: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState("");

  async function updateMembership(e: FormEvent<HTMLFormElement>, membershipId: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const res = await fetch("/api/v1/admin/memberships", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        membershipId,
        status: f.get("status"),
        relationshipManagerId: f.get("rmId") || undefined,
        generatePaymentLink: f.has("generatePaymentLink"),
      }),
    });
    const j = await res.json();
    setMsg(res.ok ? `Membership updated (${j.data.status}).` : j.message || "Update failed.");
    if (res.ok) router.refresh();
  }

  return (
    <div>
      {msg && <p role="status">{msg}</p>}
      {memberships.length ? (
        memberships.map((m) => {
          const u = users.find((x) => x.id === m.userId);
          return (
            <article className="admin-row" key={m.id}>
              <div>
                <strong>
                  {u?.name || m.userId} · {m.tier}
                </strong>
                <p>
                  Status: <strong>{m.status}</strong> · {m.budget || "Budget N/A"} · {(m.cities || []).join(", ")}
                </p>
                {m.paymentLinkUrl && (
                  <p style={{ fontSize: 12 }}>
                    Payment link: <code>{m.paymentLinkUrl}</code>
                  </p>
                )}
              </div>
              <form onSubmit={(e) => updateMembership(e, m.id)} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <select name="status" defaultValue={m.status}>
                  {["APPLICATION", "CALL_BOOKED", "APPROVED", "PAYMENT_LINK_SENT", "PAID", "ACTIVE", "RENEWAL_DUE", "REJECTED"].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select name="rmId" defaultValue={m.relationshipManagerId || ""}>
                  <option value="">Assign RM</option>
                  {advisors.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12 }}>
                  <input type="checkbox" name="generatePaymentLink" /> Razorpay link
                </label>
                <button type="submit" className="small-button">
                  Save
                </button>
              </form>
            </article>
          );
        })
      ) : (
        <div className="admin-empty">No membership applications yet.</div>
      )}
    </div>
  );
}

export function AdminPrivateAccessManager({
  privateListings,
  memberships,
  users,
  grants,
}: {
  privateListings: Listing[];
  memberships: MembershipRecord[];
  users: User[];
  grants: Array<{ id: string; membershipId: string; listingId: string; status: string }>;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState("");

  async function submitGrant(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const res = await fetch("/api/v1/admin/private-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        membershipId: f.get("membershipId"),
        listingId: f.get("listingId"),
        status: f.get("status"),
      }),
    });
    const j = await res.json();
    setMsg(res.ok ? "Private access updated." : j.message || "Failed.");
    if (res.ok) router.refresh();
  }

  return (
    <div>
      <form onSubmit={submitGrant} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <select name="membershipId" required>
          <option value="">Select active member</option>
          {memberships
            .filter((m) => ["ACTIVE", "PAID"].includes(m.status))
            .map((m) => {
              const u = users.find((x) => x.id === m.userId);
              return (
                <option key={m.id} value={m.id}>
                  {u?.name || m.userId} ({m.tier})
                </option>
              );
            })}
        </select>
        <select name="listingId" required>
          <option value="">Select private listing</option>
          {privateListings.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title} ({l.city})
            </option>
          ))}
        </select>
        <select name="status" defaultValue="granted">
          <option value="granted">Grant access</option>
          <option value="revoked">Revoke access</option>
        </select>
        <button type="submit" className="small-button">
          Apply
        </button>
        {msg && <span role="status">{msg}</span>}
      </form>
      <div style={{ fontSize: 13 }}>
        {grants.map((g) => {
          const l = privateListings.find((x) => x.id === g.listingId);
          const m = memberships.find((x) => x.id === g.membershipId);
          const u = m ? users.find((x) => x.id === m.userId) : null;
          return (
            <p key={g.id} style={{ margin: "4px 0" }}>
              {u?.name || g.membershipId} → {l?.title || g.listingId}: <strong>{g.status}</strong>
            </p>
          );
        })}
      </div>
    </div>
  );
}

export function AdminSettingsForm({
  settings,
}: {
  settings: { minPriceInr: number; minListingPhotos: number; slaResponseHours: number; maintenanceMode: boolean };
}) {
  const router = useRouter();
  const [msg, setMsg] = useState("");

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const res = await fetch("/api/v1/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        minPriceInr: Number(f.get("minPriceInr")),
        minListingPhotos: Number(f.get("minListingPhotos")),
        slaResponseHours: Number(f.get("slaResponseHours")),
        maintenanceMode: f.has("maintenanceMode"),
      }),
    });
    const j = await res.json();
    setMsg(res.ok ? "Platform settings saved." : j.message || "Update failed.");
    if (res.ok) router.refresh();
  }

  return (
    <form onSubmit={save} className="dashboard-form" style={{ margin: 0 }}>
      <div className="dashboard-grid">
        <label>
          Minimum price floor (INR, ≥ 50,000,000)
          <input name="minPriceInr" type="number" min={50000000} defaultValue={settings.minPriceInr} required />
        </label>
        <label>
          Minimum listing photos (≥ 8)
          <input name="minListingPhotos" type="number" min={8} max={30} defaultValue={settings.minListingPhotos} required />
        </label>
        <label>
          Lead SLA threshold (hours)
          <input name="slaResponseHours" type="number" min={1} max={72} defaultValue={settings.slaResponseHours} required />
        </label>
      </div>
      <label className="checkbox-label">
        <input type="checkbox" name="maintenanceMode" defaultChecked={settings.maintenanceMode} />
        Maintenance mode
      </label>
      <button type="submit" className="small-button">
        Save platform settings
      </button>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}
