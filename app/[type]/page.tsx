import { getPublicProperties } from "@/lib/public-properties";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PropertyCard } from "@/components/property-card";
import { PageIntro } from "@/components/page-intro";

export const dynamic = "force-dynamic";

const types: Record<string, { title: string; description: string; key: string }> = {
  villas: {
    title: "Villas with room to be yourself.",
    description: "Independent homes across Delhi NCR, chosen for their character, craft and sense of space.",
    key: "villa",
  },
  penthouses: {
    title: "Penthouses above the everyday.",
    description: "Distinctive homes with a little more light, outlook and room to make your own.",
    key: "penthouse",
  },
  apartments: {
    title: "Apartments, thoughtfully found.",
    description: "Considered residences in the neighbourhoods that shape life across Delhi NCR.",
    key: "apartment",
  },
  "builder-floors": {
    title: "Builder floors with a sense of place.",
    description: "Independent living with the ease of a considered urban address.",
    key: "floor",
  },
  plots: {
    title: "Residential plots across NCR.",
    description: "Rare freehold residential plots from ₹5 Cr in Gurugram, Delhi, and Noida.",
    key: "plot",
  },
};

export function generateStaticParams() {
  return Object.keys(types).map((type) => ({ type }));
}

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }): Promise<Metadata> {
  const { type } = await params;
  const data = types[type];
  return data
    ? {
        title: data.title,
        description: data.description,
        alternates: { canonical: `/${type}` },
      }
    : {};
}

export default async function ResidenceType({
  params,
  searchParams,
}: {
  params: Promise<{ type: string }>;
  searchParams: Promise<{ city?: string }>;
}) {
  const { type } = await params;
  const { city } = await searchParams;
  const data = types[type];
  if (!data) notFound();
  const cityFilter = city?.toLowerCase() || "";
  const listings = (await getPublicProperties()).filter(
    (p) => p.listing.propertyType === data.key && (!cityFilter || p.city.toLowerCase() === cityFilter)
  );
  return (
    <main>
      <PageIntro eyebrow="THE GOOD COLLECTION · BY TYPE" title={data.title} description={data.description} />
      <section className="results-section">
        <div className="results-count">
          <span>{listings.length} selected residences</span>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
            {["", "gurugram", "delhi", "noida"].map((c) => (
              <a
                key={c || "all"}
                className="text-link"
                href={c ? `/${type}?city=${c}` : `/${type}`}
                style={{ opacity: cityFilter === c ? 1 : 0.65 }}
              >
                {c ? c.charAt(0).toUpperCase() + c.slice(1) : "All NCR"}
              </a>
            ))}
          </div>
        </div>
        {listings.length ? (
          <div className="property-grid">
            {listings.map((p) => (
              <PropertyCard key={p.slug} property={p} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h2>We’re making room for the right one.</h2>
            <p>Our collection changes as homes are carefully reviewed. Speak with our team to share what you’re looking for.</p>
            <a className="text-link" href="/contact">
              Start a private search <span>↗</span>
            </a>
          </div>
        )}
      </section>
    </main>
  );
}
