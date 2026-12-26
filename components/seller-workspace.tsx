"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import type { Listing } from "@/lib/store";
import { SellerWizard } from "@/components/seller-wizard";

type SellerStat = {
  listingId: string;
  title: string;
  status: string;
  views: number;
  saves: number;
  enquiries: number;
  viewings: number;
};

type SellerEnquiry = {
  id: string;
  listingId: string;
  listingTitle: string;
  name: string;
  phone: string;
  email: string;
  message: string;
  status: string;
  replyNote?: string;
  createdAt: string;
};

type SellerViewing = {
  id: string;
  listingId: string;
  listingTitle: string;
  name: string;
  phone: string;
  viewingType?: string;
  preferredAt?: string;
  details: string;
  status: string;
  createdAt: string;
};

export function SellerWorkspace({
  listings,
  sellerVerified,
  verifications,
  stats,
  enquiries,
  viewings,
}: {
  listings: Listing[];
  sellerVerified: boolean;
  verifications: Array<{ id: string; kind: string; reraId: string; status: string; reason: string }>;
  stats: SellerStat[];
  enquiries: SellerEnquiry[];
  viewings: SellerViewing[];
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [verifyMsg, setVerifyMsg] = useState("");
  const [inboxMsg, setInboxMsg] = useState("");

  async function submitVerification(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const file = f.get("document");
    if (!(file instanceof File) || !file.size) return;
    const upload = new FormData();
    upload.set("file", file);
    upload.set("purpose", "verification");
    const u = await fetch("/api/v1/media", { method: "POST", body: upload });
    const media = await u.json();
    if (!u.ok) {
      setVerifyMsg(media.message || "Document upload failed.");
      return;
    }
    const r = await fetch("/api/v1/seller/verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: f.get("kind"), reraId: f.get("reraId"), documents: [media.url] }),
    });
    const result = await r.json();
    setVerifyMsg(r.ok ? "Verification documents submitted for review." : result.message);
    if (r.ok) router.refresh();
  }

  async function changeLifecycle(id: string, nextStatus: "SOLD" | "WITHDRAWN") {
    if (!window.confirm(`Change listing status to ${nextStatus}?`)) return;
    const r = await fetch(`/api/v1/listings/${id}/lifecycle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (r.ok) router.refresh();
  }

  async function updateEnquiry(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = await fetch(`/api/v1/enquiries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: f.get("status"), replyNote: f.get("replyNote") }),
    });
    setInboxMsg(r.ok ? "Enquiry status updated." : "Unable to update enquiry.");
    if (r.ok) router.refresh();
  }

  async function updateViewing(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = await fetch(`/api/v1/viewings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: f.get("status") }),
    });
    setInboxMsg(r.ok ? "Viewing status updated." : "Unable to update viewing.");
    if (r.ok) router.refresh();
  }

  return (
    <>
      <section id="verification" className="dashboard-section">
        <form className="dashboard-form" onSubmit={submitVerification} style={{ margin: 0 }}>
          <h2>Seller verification ({sellerVerified ? "Verified ✓" : "Unverified"})</h2>
          <p style={{ color: "var(--muted)", fontSize: 13 }}>
            Brokers must provide their RERA agent registration number and ID; owners must provide ID and ownership/authority proof.
          </p>
          <div className="dashboard-grid">
            <label>
              Seller type
              <select name="kind">
                <option value="owner">Property owner</option>
                <option value="broker">RERA-registered broker</option>
              </select>
            </label>
            <label>
              RERA registration number (required for brokers)
              <input name="reraId" placeholder="RERA-HR-..." />
            </label>
            <label style={{ gridColumn: "1 / -1" }}>
              ID / Ownership / Authority document (PDF, JPEG, PNG)
              <input name="document" type="file" accept="application/pdf,image/jpeg,image/png" required />
            </label>
          </div>
          <button className="small-button" type="submit">
            Submit verification
          </button>
          {verifyMsg && <p role="status">{verifyMsg}</p>}
        </form>
        {verifications.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <strong>Verification history</strong>
            {verifications.map((v) => (
              <p key={v.id} style={{ fontSize: 13, margin: "6px 0" }}>
                {v.kind.toUpperCase()} · <strong>{v.status}</strong> {v.reraId ? `· RERA ${v.reraId}` : ""}{" "}
                {v.reason ? `· ${v.reason}` : ""}
              </p>
            ))}
          </div>
        )}
      </section>

      <section id="create" className="dashboard-section">
        <SellerWizard sellerVerified={sellerVerified} />
      </section>

      <section id="listings" className="dashboard-section">
        <h2>My properties ({listings.length})</h2>
        {listings.length ? (
          listings.map((listing) => (
            <article className="dashboard-card" key={listing.id} style={{ flexDirection: "column", alignItems: "stretch" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                <div>
                  <strong>{listing.title}</strong>
                  <p>
                    {listing.locality}, {listing.city} · ₹{(listing.price / 10000000).toFixed(2)} Cr · Status:{" "}
                    <strong>{listing.status}</strong> {listing.privateListing ? "· Private Circle" : ""}
                  </p>
                  {listing.adminFeedback && (
                    <p style={{ color: "#8a5a12" }}>
                      <strong>Changes requested:</strong> {listing.adminFeedback}
                    </p>
                  )}
                  {listing.rejectionReason && (
                    <p style={{ color: "#9e302c" }}>
                      <strong>Rejection reason:</strong> {listing.rejectionReason}
                    </p>
                  )}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
                  {["DRAFT", "CHANGES_REQUESTED", "REJECTED"].includes(listing.status) && (
                    <button
                      type="button"
                      className="small-button"
                      onClick={() => setEditingId(editingId === listing.id ? null : listing.id)}
                    >
                      {editingId === listing.id ? "Close editor" : "Edit & Resubmit"}
                    </button>
                  )}
                  {listing.status === "LIVE" && (
                    <button type="button" className="small-button" onClick={() => changeLifecycle(listing.id, "SOLD")}>
                      Mark sold
                    </button>
                  )}
                  {["LIVE", "DRAFT", "IN_REVIEW", "CHANGES_REQUESTED", "REJECTED"].includes(listing.status) && (
                    <button type="button" className="small-button" onClick={() => changeLifecycle(listing.id, "WITHDRAWN")}>
                      Withdraw
                    </button>
                  )}
                </div>
              </div>
              {editingId === listing.id && (
                <div style={{ marginTop: 16 }}>
                  <SellerWizard listing={listing} sellerVerified={sellerVerified} onDone={() => setEditingId(null)} />
                </div>
              )}
            </article>
          ))
        ) : (
          <p style={{ color: "var(--muted)" }}>No properties listed yet.</p>
        )}
      </section>

      <section id="stats" className="dashboard-section">
        <h2>Listing statistics</h2>
        {stats.length ? (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--line)", textAlign: "left" }}>
                  <th style={{ padding: 10 }}>Listing</th>
                  <th style={{ padding: 10 }}>Status</th>
                  <th style={{ padding: 10 }}>Views</th>
                  <th style={{ padding: 10 }}>Saves</th>
                  <th style={{ padding: 10 }}>Enquiries</th>
                  <th style={{ padding: 10 }}>Viewings</th>
                </tr>
              </thead>
              <tbody>
                {stats.map((s) => (
                  <tr key={s.listingId} style={{ borderBottom: "1px solid var(--line)" }}>
                    <td style={{ padding: 10, fontWeight: 600 }}>{s.title}</td>
                    <td style={{ padding: 10 }}>{s.status}</td>
                    <td style={{ padding: 10 }}>{s.views}</td>
                    <td style={{ padding: 10 }}>{s.saves}</td>
                    <td style={{ padding: 10 }}>{s.enquiries}</td>
                    <td style={{ padding: 10 }}>{s.viewings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ color: "var(--muted)" }}>Statistics appear once you create a listing.</p>
        )}
      </section>

      <section id="activity" className="dashboard-section">
        <h2>Enquiry & viewing inbox</h2>
        {inboxMsg && <p role="status">{inboxMsg}</p>}
        <h3>Enquiries ({enquiries.length})</h3>
        {enquiries.length ? (
          enquiries.map((item) => (
            <article key={item.id} className="dashboard-card" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <div>
                <strong>
                  {item.name} (+91{item.phone}) — {item.listingTitle}
                </strong>
                <p>{item.message || "General enquiry"}</p>
              </div>
              <form onSubmit={(e) => updateEnquiry(e, item.id)} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <select name="status" defaultValue={item.status}>
                  <option value="NEW">NEW</option>
                  <option value="CONTACTED">CONTACTED</option>
                  <option value="VISIT_DONE">VISIT_DONE</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
                <input name="replyNote" defaultValue={item.replyNote || ""} placeholder="Advisor/seller note" />
                <button type="submit" className="small-button">
                  Update
                </button>
              </form>
            </article>
          ))
        ) : (
          <p style={{ color: "var(--muted)" }}>No enquiries yet.</p>
        )}

        <h3 style={{ marginTop: 22 }}>Viewing requests ({viewings.length})</h3>
        {viewings.length ? (
          viewings.map((item) => (
            <article key={item.id} className="dashboard-card" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <div>
                <strong>
                  {item.name} (+91{item.phone}) — {item.listingTitle} ({item.viewingType === "video" ? "Video" : "In-person"})
                </strong>
                <p>
                  {item.details} {item.preferredAt ? `· Preferred: ${item.preferredAt}` : ""}
                </p>
              </div>
              <form onSubmit={(e) => updateViewing(e, item.id)} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <select name="status" defaultValue={item.status}>
                  <option value="REQUESTED">REQUESTED</option>
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
                <button type="submit" className="small-button">
                  Update
                </button>
              </form>
            </article>
          ))
        ) : (
          <p style={{ color: "var(--muted)" }}>No viewing requests yet.</p>
        )}
      </section>
    </>
  );
}
