"use client";
import { useEffect, useState } from "react";

export function SavedSearch({ title = "Save this search" }: { title?: string }) {
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    const searches = JSON.parse(localStorage.getItem("good-saved-searches") || "[]") as string[];
    setSaved(searches.includes(window.location.search));
  }, []);

  async function toggle() {
    const searches = JSON.parse(localStorage.getItem("good-saved-searches") || "[]") as string[];
    const query = window.location.search || "?budget=5";
    const exists = searches.includes(query);
    const next = exists ? searches.filter((value) => value !== query) : [query, ...searches].slice(0, 20);
    localStorage.setItem("good-saved-searches", JSON.stringify(next));
    setSaved(!exists);

    if (!exists) {
      const res = await fetch("/api/v1/buyer/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, frequency: "daily" }),
      }).catch(() => null);
      if (res?.ok) {
        setNote("Saved to your buyer account.");
      } else {
        setNote("Saved in browser (sign in to receive email/WhatsApp alerts).");
      }
    } else {
      setNote("");
    }
  }

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      <button type="button" className="saved-search-button" onClick={toggle}>
        {saved ? "Search saved ✓" : title}
      </button>
      {note && <small style={{ color: "var(--muted)" }}>{note}</small>}
    </div>
  );
}
