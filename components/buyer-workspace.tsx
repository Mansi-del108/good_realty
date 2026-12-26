"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PublicProperty } from "@/lib/public-properties";
import type { MembershipRecord } from "@/lib/store";
import { PropertyCard } from "@/components/property-card";

type SavedSearchItem = { id: string; name?: string; query: string; frequency: string };
type EnquiryItem = { id: string; listingId: string; listingTitle: string; message: string; status: string; replyNote?: string; createdAt: string };
type ViewingItem = { id: string; listingId: string; listingTitle: string; viewingType?: string; preferredAt?: string; details: string; status: string; createdAt: string };
type BriefItem = { id: string; title: string; summary: string; city: string; tag: string; publishedAt: string };
type EventItem = { id: string; title: string; date: string; location: string; description: string };

export function BuyerWorkspace({
  savedProperties,
  recommendedProperties,
  savedSearches,
  enquiries,
  viewings,
  membership,
  relationshipManager,
  privateListings,
  launchBriefs,
  events,
  rsvps,
}: {
  savedProperties: PublicProperty[];
  recommendedProperties: PublicProperty[];
  savedSearches: SavedSearchItem[];
  enquiries: EnquiryItem[];
  viewings: ViewingItem[];
  membership: MembershipRecord | null;
  relationshipManager: { name: string; phone: string; email: string } | null;
  privateListings: PublicProperty[];
  launchBriefs: BriefItem[];
  events: EventItem[];
  rsvps: Array<{ eventId: string; response: string }>;
}) {
  const router = useRouter();
  const [statusMsg, setStatusMsg] = useState("");
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [newSlot, setNewSlot] = useState("");

  async function removeSavedHome(listingId: string) {
    await fetch("/api/v1/buyer/saved-homes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId, saved: false }),
    });
    router.refresh();
  }

  async function removeSearch(id: string) {
    await fetch(`/api/v1/buyer/saved-searches?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    router.refresh();
  }

  async function updateViewing(id: string, payload: { status?: string; preferredAt?: string; details?: string; cancelReason?: string }) {
    const res = await fetch(`/api/v1/viewings/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const j = await res.json();
    setStatusMsg(res.ok ? "Viewing updated." : j.message || "Update failed.");
    setRescheduleId(null);
    if (res.ok) router.refresh();
  }

  async function rsvp(eventId: string, response: "attending" | "declined") {
    const res = await fetch("/api/v1/events/rsvp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, response }),
    });
    if (res.ok) {
      setStatusMsg(`RSVP saved: ${response}`);
      router.refresh();
    }
  }

  return (
    <>
      <section id="saved" className="dashboard-section">
        <h2>Saved homes ({savedProperties.length})</h2>
        {savedProperties.length ? (
          <div className="property-grid">
            {savedProperties.map((p) => (
              <div key={p.listing.id}>
                <PropertyCard property={p} />
                <button
                  type="button"
                  className="small-button"
                  style={{ marginTop: 8 }}
                  onClick={() => removeSavedHome(p.listing.id)}
                >
                  Remove from saved
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--muted)" }}>
            No saved homes yet. <Link href="/residences" style={{ textDecoration: "underline" }}>Browse residences</Link>.
          </p>
        )}

        <h3 style={{ marginTop: 28 }}>Saved searches ({savedSearches.length})</h3>
        {savedSearches.length ? (
          <div style={{ display: "grid", gap: 10 }}>
            {savedSearches.map((s) => (
              <div
                key={s.id}
                className="dashboard-card"
                style={{ alignItems: "center", padding: "12px 14px", border: "1px solid var(--line)", borderRadius: 10 }}
              >
                <div>
                  <strong>{s.name || s.query}</strong>
                  <p style={{ margin: "4px 0 0", fontSize: 12 }}>Alert frequency: {s.frequency}</p>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Link className="small-button" href={`/residences${s.query.startsWith("?") ? s.query : `?${s.query}`}`}>
                    Open search
                  </Link>
                  <button type="button" className="small-button" onClick={() => removeSearch(s.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--muted)" }}>Save a filter set on the Residences page to receive new match digests.</p>
        )}
      </section>

      {recommendedProperties.length > 0 && (
        <section className="dashboard-section">
          <p className="eyebrow">JUST FOR YOU</p>
          <h2>Recommended residences in NCR</h2>
          <div className="property-grid">
            {recommendedProperties.map((p) => (
              <PropertyCard key={p.listing.id} property={p} />
            ))}
          </div>
        </section>
      )}

      <section id="activity" className="dashboard-section">
        <h2>My enquiries ({enquiries.length})</h2>
        {enquiries.length ? (
          <div style={{ display: "grid", gap: 10, marginBottom: 24 }}>
            {enquiries.map((e) => (
              <article key={e.id} className="dashboard-card" style={{ padding: 14, border: "1px solid var(--line)", borderRadius: 10 }}>
                <div>
                  <strong>{e.listingTitle}</strong>
                  <p style={{ margin: "4px 0", fontSize: 13 }}>{e.message || "Enquiry submitted"}</p>
                  <small style={{ color: "var(--muted)" }}>
                    Status: <strong>{e.status}</strong> · {new Date(e.createdAt).toLocaleDateString("en-IN")}
                    {e.replyNote ? ` · Advisor note: ${e.replyNote}` : ""}
                  </small>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--muted)", marginBottom: 24 }}>No enquiries sent yet.</p>
        )}

        <h2>My viewings ({viewings.length})</h2>
        {statusMsg && <p role="status">{statusMsg}</p>}
        {viewings.length ? (
          <div style={{ display: "grid", gap: 10 }}>
            {viewings.map((v) => (
              <article key={v.id} className="dashboard-card" style={{ padding: 14, border: "1px solid var(--line)", borderRadius: 10 }}>
                <div>
                  <strong>
                    {v.listingTitle} ({v.viewingType === "video" ? "Video viewing" : "In-person"})
                  </strong>
                  <p style={{ margin: "4px 0", fontSize: 13 }}>{v.details}</p>
                  <small style={{ color: "var(--muted)" }}>
                    Status: <strong>{v.status}</strong>
                    {v.preferredAt ? ` · Slot: ${v.preferredAt}` : ""}
                  </small>
                  {rescheduleId === v.id && (
                    <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                      <input
                        type="datetime-local"
                        value={newSlot}
                        onChange={(e) => setNewSlot(e.target.value)}
                      />
                      <button
                        type="button"
                        className="small-button"
                        onClick={() => updateViewing(v.id, { status: "REQUESTED", preferredAt: newSlot })}
                      >
                        Confirm new time
                      </button>
                      <button type="button" className="small-button" onClick={() => setRescheduleId(null)}>
                        Close
                      </button>
                    </div>
                  )}
                </div>
                {v.status !== "CANCELLED" && v.status !== "COMPLETED" && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="small-button"
                      onClick={() => {
                        setRescheduleId(v.id);
                        setNewSlot(v.preferredAt || "");
                      }}
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      className="small-button"
                      onClick={() => {
                        if (window.confirm("Cancel this viewing request?")) {
                          updateViewing(v.id, { status: "CANCELLED", cancelReason: "Cancelled by buyer" });
                        }
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--muted)" }}>No viewing requests yet.</p>
        )}
      </section>

      <section id="membership" className="dashboard-section">
        <p className="eyebrow">PRIVATE CIRCLE</p>
        <h2>Membership & off-market access</h2>
        {!membership ? (
          <div>
            <p style={{ color: "var(--muted)" }}>
              You have not applied for Private Circle membership yet. Apply to unlock off-market estates, launch briefs, and private viewings.
            </p>
            <Link className="button button-dark" href="/private-circle">
              Apply for Private Circle <span>↗</span>
            </Link>
          </div>
        ) : (
          <div>
            <div style={{ padding: 16, background: "#f5f7fa", borderRadius: 10, border: "1px solid var(--line)", marginBottom: 18 }}>
              <strong>
                {membership.tier} · Status: {membership.status}
              </strong>
              {membership.renewalDate && (
                <p style={{ margin: "6px 0 0", fontSize: 13 }}>
                  Renewal date: {new Date(membership.renewalDate).toLocaleDateString("en-IN")}
                </p>
              )}
              {membership.paymentLinkUrl && membership.status === "PAYMENT_LINK_SENT" && (
                <p style={{ marginTop: 8 }}>
                  <a className="button button-dark" href={membership.paymentLinkUrl} target="_blank" rel="noreferrer">
                    Complete Razorpay membership payment ↗
                  </a>
                </p>
              )}
              {relationshipManager && (
                <p style={{ margin: "8px 0 0", fontSize: 13 }}>
                  Relationship manager: <strong>{relationshipManager.name}</strong> ·{" "}
                  <a
                    href={`https://wa.me/91${relationshipManager.phone}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ textDecoration: "underline" }}
                  >
                    Message on WhatsApp ↗
                  </a>
                </p>
              )}
            </div>

            {["ACTIVE", "PAID"].includes(membership.status) && (
              <>
                <h3>Off-market residences shared with you ({privateListings.length})</h3>
                {privateListings.length ? (
                  <div className="property-grid" style={{ marginBottom: 24 }}>
                    {privateListings.map((p) => (
                      <PropertyCard key={p.listing.id} property={p} />
                    ))}
                  </div>
                ) : (
                  <p style={{ color: "var(--muted)", marginBottom: 20 }}>
                    Your advisor has not assigned off-market residences to your profile yet.
                  </p>
                )}

                <h3>Launch briefs & deal notes</h3>
                <div style={{ display: "grid", gap: 10, marginBottom: 22 }}>
                  {launchBriefs.map((b) => (
                    <article key={b.id} style={{ padding: 14, border: "1px solid var(--line)", borderRadius: 10 }}>
                      <small style={{ color: "var(--blue)", fontWeight: 700 }}>
                        {b.tag} · {b.city}
                      </small>
                      <h4 style={{ margin: "4px 0" }}>{b.title}</h4>
                      <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>{b.summary}</p>
                    </article>
                  ))}
                </div>

                <h3>Member events & invitations</h3>
                <div style={{ display: "grid", gap: 10 }}>
                  {events.map((evt) => {
                    const current = rsvps.find((r) => r.eventId === evt.id)?.response;
                    return (
                      <article key={evt.id} className="dashboard-card" style={{ padding: 14, border: "1px solid var(--line)", borderRadius: 10 }}>
                        <div>
                          <strong>{evt.title}</strong>
                          <p style={{ margin: "4px 0", fontSize: 13 }}>
                            {new Date(evt.date).toLocaleString("en-IN")} · {evt.location}
                          </p>
                          <p style={{ margin: 0, fontSize: 13 }}>{evt.description}</p>
                          {current && <small>Your RSVP: <strong>{current}</strong></small>}
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button type="button" className="small-button" onClick={() => rsvp(evt.id, "attending")}>
                            Attend
                          </button>
                          <button type="button" className="small-button" onClick={() => rsvp(evt.id, "declined")}>
                            Decline
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </>
  );
}
