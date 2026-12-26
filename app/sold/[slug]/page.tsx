import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readStore } from "@/lib/store";
import { formatCrore } from "@/lib/listing-schema";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sold Residence Archive",
  robots: { index: true, follow: true },
};

export default async function SoldListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await readStore();
  const listing = store.listings.find((l) => l.slug === slug && l.status === "SOLD" && !l.deletedAt);
  if (!listing) notFound();

  return (
    <main className="section-wrap" style={{ maxWidth: 860, margin: "0 auto" }}>
      <p className="eyebrow">SOLD ARCHIVE · {listing.city.toUpperCase()}</p>
      <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(32px, 4vw, 52px)", margin: "10px 0" }}>{listing.title}</h1>
      <p style={{ color: "var(--muted)", marginBottom: 24 }}>
        {listing.locality}, {listing.city} · {listing.bedrooms} beds · {listing.carpetArea.toLocaleString("en-IN")} sq ft ·{" "}
        {listing.priceOnRequest ? "Sold (Price undisclosed)" : `Last listed at ${formatCrore(listing.price)}`}
      </p>
      <div style={{ padding: 24, background: "#eceae2", borderRadius: 8, marginBottom: 28 }}>
        <strong>This residence has been sold.</strong>
        <p style={{ marginTop: 8, color: "var(--muted)" }}>
          Explore similar verified homes currently available in {listing.city} or speak with an advisor for off-market opportunities.
        </p>
      </div>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        <Link className="button button-dark" href={`/residences/${listing.city.toLowerCase()}`}>
          Browse {listing.city} residences <span>↗</span>
        </Link>
        <Link className="button button-outline" href="/private-circle">
          Discover Private Circle <span>↗</span>
        </Link>
      </div>
    </main>
  );
}
