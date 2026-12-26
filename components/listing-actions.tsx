"use client";
import { useEffect, useState } from "react";

export function ListingActions({ url, title, listingId }: { url: string; title: string; listingId: string }) {
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    setSaved(localStorage.getItem(`good-saved:${listingId}`) === "1");
  }, [listingId]);

  async function share() {
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => null);
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setNote("Link copied to clipboard.");
    }
  }

  async function toggleSaved() {
    const next = !saved;
    setSaved(next);
    localStorage.setItem(`good-saved:${listingId}`, next ? "1" : "0");
    const response = await fetch("/api/v1/buyer/saved-homes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId, saved: next }),
    }).catch(() => null);

    if (response?.status === 401) {
      setNote("Saved in browser. Sign in to sync to your Buyer account.");
    } else if (response?.ok) {
      setNote(next ? "Saved to your buyer account." : "Removed from saved homes.");
    }
  }

  return (
    <div>
      <div className="listing-actions">
        <button type="button" onClick={toggleSaved}>
          {saved ? "Saved ✓" : "Save ♡"}
        </button>
        <button type="button" onClick={share}>
          Share ↗
        </button>
      </div>
      {note && <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>{note}</p>}
    </div>
  );
}
