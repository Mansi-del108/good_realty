"use client";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type PublicCommunity = {
  id: string;
  name: string;
  slug: string;
  description: string;
  coverImage: string | null;
  ownerName: string;
  isOwner: boolean;
  approvedMemberCount: number;
  myStatus: "PENDING" | "APPROVED" | "REJECTED" | null;
};

type DetailedCommunity = {
  id: string;
  name: string;
  description: string;
  privateNotes: string;
  members: Array<{ id: string; buyerId: string; buyerName: string; buyerEmail?: string; status: string }>;
};

export function CommunitiesPanel({ mode }: { mode: "buyer" | "owner" }) {
  const router = useRouter();
  const [communities, setCommunities] = useState<PublicCommunity[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<DetailedCommunity | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [privateNotes, setPrivateNotes] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/v1/communities");
    const json = await res.json();
    if (res.ok) setCommunities(json.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createCommunity(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/v1/communities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, coverImage, privateNotes }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not create community.");
      setName("");
      setDescription("");
      setCoverImage("");
      setPrivateNotes("");
      setMsg("Private Circle community created.");
      await load();
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed.");
    } finally {
      setBusy(false);
    }
  }

  async function requestJoin(id: string) {
    setMsg("");
    const res = await fetch(`/api/v1/communities/${id}/join`, { method: "POST" });
    const json = await res.json();
    setMsg(res.ok ? "Join request sent (PENDING owner approval)." : json.message || "Unable to request.");
    await load();
  }

  async function openPrivate(id: string) {
    setMsg("");
    const res = await fetch(`/api/v1/communities/${id}`);
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.message || "Access denied.");
      setSelectedDetail(null);
      return;
    }
    setSelectedDetail(json.data);
  }

  async function manageMember(communityId: string, memberId: string, action: "APPROVE" | "REJECT" | "REMOVE") {
    const res = await fetch(`/api/v1/communities/${communityId}/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      setMsg(`Member ${action.toLowerCase()}d.`);
      await openPrivate(communityId);
      await load();
    }
  }

  return (
    <section id="communities" className="dashboard-section">
      <p className="eyebrow">PRIVATE CIRCLES & COMMUNITIES</p>
      <h2>{mode === "owner" ? "My Private Circle communities" : "Explore Private Circle communities"}</h2>
      {msg && <p role="status">{msg}</p>}

      {mode === "owner" && (
        <form onSubmit={createCommunity} className="dashboard-form" style={{ marginBottom: 20 }}>
          <h3>Create a Private Circle community</h3>
          <div className="dashboard-grid">
            <label>
              Community name
              <input value={name} onChange={(e) => setName(e.target.value)} required minLength={3} placeholder="e.g. Golf Course Road Estates Circle" />
            </label>
            <label>
              Optional cover image URL
              <input value={coverImage} onChange={(e) => setCoverImage(e.target.value)} placeholder="https://..." />
            </label>
          </div>
          <label>
            Public description
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} required minLength={10} />
          </label>
          <label>
            Private member-only notes (hidden until approved)
            <textarea rows={2} value={privateNotes} onChange={(e) => setPrivateNotes(e.target.value)} placeholder="Off-market mandate details, viewing calendar, advisor contact..." />
          </label>
          <button type="submit" className="button button-dark" disabled={busy}>
            {busy ? "Creating..." : "Create community"}
          </button>
        </form>
      )}

      <div style={{ display: "grid", gap: 12 }}>
        {communities.length ? (
          communities
            .filter((c) => (mode === "owner" ? c.isOwner : true))
            .map((c) => (
              <article key={c.id} className="dashboard-card" style={{ padding: 14, border: "1px solid var(--line)", borderRadius: 10 }}>
                <div>
                  <strong>{c.name}</strong>
                  <p style={{ margin: "4px 0", fontSize: 13 }}>{c.description}</p>
                  <small style={{ color: "var(--muted)" }}>
                    Owner: {c.ownerName} · {c.approvedMemberCount} approved members
                    {c.myStatus ? ` · Your status: ${c.myStatus}` : ""}
                  </small>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {mode === "buyer" && !c.isOwner && (!c.myStatus || c.myStatus === "REJECTED") && (
                    <button type="button" className="small-button" onClick={() => requestJoin(c.id)}>
                      Request to Join
                    </button>
                  )}
                  {(c.isOwner || c.myStatus === "APPROVED") && (
                    <button type="button" className="small-button" onClick={() => openPrivate(c.id)}>
                      {c.isOwner ? "Manage & Requests" : "Open Private Circle"}
                    </button>
                  )}
                </div>
              </article>
            ))
        ) : (
          <p style={{ color: "var(--muted)" }}>No communities created yet.</p>
        )}
      </div>

      {selectedDetail && (
        <div style={{ marginTop: 20, padding: 16, border: "1px solid var(--line)", borderRadius: 10, background: "#f7f9fc" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>{selectedDetail.name} — Private Area</h3>
            <button type="button" className="small-button" onClick={() => setSelectedDetail(null)}>
              Close
            </button>
          </div>
          <p style={{ marginTop: 8 }}>{selectedDetail.privateNotes || "No private notes added yet."}</p>
          <h4>Members & Join Requests ({selectedDetail.members.length})</h4>
          {selectedDetail.members.map((m) => (
            <div key={m.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderTop: "1px solid var(--line)" }}>
              <span>
                <strong>{m.buyerName}</strong> {m.buyerEmail ? `(${m.buyerEmail})` : ""} · <strong>{m.status}</strong>
              </span>
              {mode === "owner" && (
                <div style={{ display: "flex", gap: 6 }}>
                  {m.status === "PENDING" && (
                    <>
                      <button type="button" className="small-button" onClick={() => manageMember(selectedDetail.id, m.id, "APPROVE")}>
                        Approve
                      </button>
                      <button type="button" className="small-button" onClick={() => manageMember(selectedDetail.id, m.id, "REJECT")}>
                        Reject
                      </button>
                    </>
                  )}
                  {m.status === "APPROVED" && (
                    <button type="button" className="small-button" onClick={() => manageMember(selectedDetail.id, m.id, "REMOVE")}>
                      Remove
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
