"use client";
import { useState } from "react";

export function ListingMap({
  latitude,
  longitude,
  label,
}: {
  latitude: number;
  longitude: number;
  label: string;
}) {
  const [interactive, setInteractive] = useState(false);
  const delta = 0.012;
  const bbox = `${longitude - delta},${latitude - delta},${longitude + delta},${latitude + delta}`;
  const osmLink = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
  const embedSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${latitude},${longitude}`;

  return (
    <div style={{ marginTop: 20, border: "1px solid var(--line)", borderRadius: 10, padding: 16, background: "#f7f5ee" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <strong style={{ fontSize: 13 }}>Location pin · {label}</strong>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--muted)" }}>
            Coordinates: {latitude.toFixed(4)}, {longitude.toFixed(4)}
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button type="button" className="small-button" onClick={() => setInteractive((v) => !v)}>
            {interactive ? "Hide interactive map" : "Load interactive map"}
          </button>
          <a className="text-link" href={osmLink} target="_blank" rel="noreferrer">
            Open map ↗
          </a>
        </div>
      </div>
      {interactive && (
        <div style={{ marginTop: 12 }}>
          <iframe
            title={`Map for ${label}`}
            src={embedSrc}
            style={{ width: "100%", height: 280, border: 0, borderRadius: 8 }}
            loading="lazy"
          />
        </div>
      )}
    </div>
  );
}
