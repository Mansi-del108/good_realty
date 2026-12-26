"use client";
import { useState } from "react";
import Link from "next/link";

export type ComparableListing = {
  id: string;
  title: string;
  slug: string;
  city: string;
  locality: string;
  propertyType: string;
  priceDisplay: string;
  pricePerSqFt: string;
  bedrooms: number;
  bathrooms: number;
  carpetArea: number;
  superArea: number;
  possessionStatus: string;
  reraId: string;
};

export function ResidencesCompare({ items }: { items: ComparableListing[] }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  function toggle(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  const chosen = items.filter((item) => selectedIds.includes(item.id));
  if (items.length < 2) return null;

  return (
    <div style={{ margin: "18px 0 26px", padding: "14px 18px", background: "#eceae2", borderRadius: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <strong style={{ fontSize: 13 }}>Compare residences ({selectedIds.length}/3 selected)</strong>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
            {items.slice(0, 8).map((item) => (
              <label key={item.id} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={selectedIds.includes(item.id)}
                  onChange={() => toggle(item.id)}
                />
                {item.title}
              </label>
            ))}
          </div>
        </div>
        {chosen.length >= 2 && (
          <button type="button" className="small-button" onClick={() => setOpen((v) => !v)}>
            {open ? "Hide comparison" : `Compare ${chosen.length} homes`}
          </button>
        )}
      </div>

      {open && chosen.length >= 2 && (
        <div style={{ overflowX: "auto", marginTop: 16 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "#fffefa", fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--line)", textAlign: "left" }}>
                <th style={{ padding: 10 }}>Attribute</th>
                {chosen.map((c) => (
                  <th key={c.id} style={{ padding: 10 }}>
                    <Link href={`/residences/${c.city.toLowerCase()}/${c.slug}`} style={{ textDecoration: "underline" }}>
                      {c.title}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["Location", (c: ComparableListing) => `${c.locality}, ${c.city}`],
                  ["Type", (c: ComparableListing) => c.propertyType],
                  ["Price", (c: ComparableListing) => c.priceDisplay],
                  ["Price / sq ft", (c: ComparableListing) => c.pricePerSqFt],
                  ["Configuration", (c: ComparableListing) => `${c.bedrooms} beds · ${c.bathrooms} baths`],
                  ["Carpet area", (c: ComparableListing) => `${c.carpetArea.toLocaleString("en-IN")} sq ft`],
                  ["Super area", (c: ComparableListing) => (c.superArea ? `${c.superArea.toLocaleString("en-IN")} sq ft` : "—")],
                  ["Possession", (c: ComparableListing) => c.possessionStatus],
                  ["RERA", (c: ComparableListing) => c.reraId || "Exempt / explained"],
                ] as const
              ).map(([label, getter]) => (
                <tr key={label} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: 10, color: "var(--muted)", fontWeight: 600 }}>{label}</td>
                  {chosen.map((c) => (
                    <td key={c.id} style={{ padding: 10 }}>
                      {getter(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
