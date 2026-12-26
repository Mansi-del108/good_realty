import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicProperties, mapListingToProperty } from "@/lib/public-properties";
import { readStore } from "@/lib/store";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";
import { formatCrore } from "@/lib/listing-schema";
import { ListingActions } from "@/components/listing-actions";
import { LeadForm } from "@/components/lead-form";
import { ListingMap } from "@/components/listing-map";
import { PropertyCard } from "@/components/property-card";

export const dynamic = "force-dynamic";

async function resolveListing(city: string, slug: string) {
  const publicMatch = (await getPublicProperties()).find(
    (item) => item.city.toLowerCase() === city.toLowerCase() && item.slug === slug
  );
  if (publicMatch) return { property: publicMatch, isPrivate: false };

  // Allow authorized Private Circle members, owner, or admin to view private listing
  const store = await readStore();
  const raw = store.listings.find(
    (l) => l.city.toLowerCase() === city.toLowerCase() && l.slug === slug && l.status === "LIVE" && !l.deletedAt
  );
  if (!raw) return null;
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return null;
  if (user.roles.includes("admin") || raw.ownerId === user.id) {
    return { property: mapListingToProperty(raw, raw.privateListing), isPrivate: raw.privateListing };
  }
  const activeMembership = store.memberships.find(
    (m) => m.userId === user.id && ["ACTIVE", "PAID"].includes(m.status)
  );
  const hasGrant =
    activeMembership &&
    (store.privateAccess || []).some(
      (pa) => pa.membershipId === activeMembership.id && pa.listingId === raw.id && pa.status === "granted"
    );
  if (!hasGrant) return null;
  return { property: mapListingToProperty(raw, true), isPrivate: true };
}

export async function generateMetadata({ params }: { params: Promise<{ city: string; slug: string }> }): Promise<Metadata> {
  const { city, slug } = await params;
  const resolved = await resolveListing(city, slug);
  if (!resolved) return {};
  const { property, isPrivate } = resolved;
  const l = property.listing;
  const priceTag = l.priceOnRequest ? "Price on request" : formatCrore(l.price);
  const title = `${l.bedrooms} BHK ${l.propertyType} in ${l.locality}, ${l.city} · ${priceTag}`;
  return {
    title,
    description: `${property.details} in ${l.locality}, ${l.city}. Verified luxury listing on Good Realty.`,
    alternates: { canonical: `/residences/${city}/${slug}` },
    ...(isPrivate ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title,
      description: l.description.slice(0, 155),
      images: property.image ? [property.image] : [],
    },
  };
}

export default async function Listing({ params }: { params: Promise<{ city: string; slug: string }> }) {
  const { city, slug } = await params;
  const resolved = await resolveListing(city, slug);
  if (!resolved) notFound();
  const { property, isPrivate } = resolved;
  const l = property.listing;
  const store = await readStore();
  const lister = store.users.find((u) => u.id === l.ownerId);

  const canonical = `https://www.goodrealty.in/residences/${city}/${slug}`;
  const pricePerSqFt =
    !l.priceOnRequest && l.carpetArea > 0
      ? `₹${Math.round(l.price / l.carpetArea).toLocaleString("en-IN")} / sq ft`
      : "Price on request";

  const schema = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: property.title,
    url: canonical,
    image: property.image,
    ...(l.priceOnRequest ? {} : { offers: { "@type": "Offer", price: String(l.price), priceCurrency: "INR" } }),
    address: { "@type": "PostalAddress", addressLocality: l.locality, addressRegion: l.city, addressCountry: "IN" },
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://www.goodrealty.in/" },
      { "@type": "ListItem", position: 2, name: "Residences", item: "https://www.goodrealty.in/residences" },
      { "@type": "ListItem", position: 3, name: l.city, item: `https://www.goodrealty.in/residences/${city}` },
      { "@type": "ListItem", position: 4, name: property.title, item: canonical },
    ],
  };

  const similar = (await getPublicProperties())
    .filter((p) => p.listing.id !== l.id && (p.city === l.city || p.listing.propertyType === l.propertyType))
    .slice(0, 3);

  return (
    <main className="listing-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <div className="breadcrumbs">
        <a href="/">Home</a>
        <span>›</span>
        <a href="/residences">Residences</a>
        <span>›</span>
        <a href={`/residences/${city}`}>{property.city}</a>
        <span>›</span>
        <span>{l.locality}</span>
      </div>

      <div className="listing-gallery">
        <img src={property.image} alt={`${property.title}, ${l.locality}, ${l.city}`} />
        <div className="gallery-side">
          {l.images.slice(1, 5).map((src, i) => (
            <img key={`${src}-${i}`} src={src} alt={`${property.title} interior view ${i + 2}`} />
          ))}
        </div>
      </div>

      <div className="listing-layout">
        <article>
          <p className="eyebrow">
            {isPrivate ? "PRIVATE CIRCLE · OFF-MARKET · " : ""}
            {l.locality} · {l.city}
          </p>
          <h1>{property.title}</h1>
          <p className="listing-subtitle">{l.configuration || `${l.bedrooms} BHK ${l.propertyType}`}</p>
          <div className="listing-facts">
            <span>{l.bedrooms} Bedrooms</span>
            <span>{l.bathrooms} Bathrooms</span>
            <span>{l.carpetArea.toLocaleString("en-IN")} sq ft carpet</span>
            {l.superArea > 0 && <span>{l.superArea.toLocaleString("en-IN")} sq ft super</span>}
          </div>
          <ListingActions url={canonical} title={property.title} listingId={l.id} />
          <hr />
          <h2>About this residence</h2>
          <p className="body-copy">{l.description}</p>
          <div className="listing-detail-grid">
            <div>
              <span className="detail-label">Configuration</span>
              <strong>{l.configuration || `${l.bedrooms} BHK`}</strong>
            </div>
            <div>
              <span className="detail-label">Rate per sq ft</span>
              <strong>{pricePerSqFt}</strong>
            </div>
            <div>
              <span className="detail-label">Possession</span>
              <strong>{l.possessionStatus}</strong>
            </div>
            <div>
              <span className="detail-label">Furnishing</span>
              <strong>{l.furnishing || "Semi-furnished"}</strong>
            </div>
            <div>
              <span className="detail-label">RERA registration</span>
              <strong>{l.reraId || "Exempt (explained)"}</strong>
            </div>
            <div>
              <span className="detail-label">Lister</span>
              <strong>
                {lister?.name || "Verified Advisor"} {lister?.verified ? "· Verified ✓" : ""}
              </strong>
            </div>
          </div>

          {l.noReraReason && !l.reraId && (
            <p className="body-copy" style={{ fontSize: 13, marginTop: 12 }}>
              <strong>RERA note:</strong> {l.noReraReason}
            </p>
          )}

          {l.amenities.length > 0 && (
            <>
              <hr />
              <h2>Amenities & features</h2>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                {l.amenities.map((a) => (
                  <span
                    key={a}
                    style={{
                      border: "1px solid var(--line)",
                      padding: "6px 12px",
                      borderRadius: 99,
                      fontSize: 12,
                      background: "#fffefa",
                    }}
                  >
                    {a}
                  </span>
                ))}
              </div>
            </>
          )}

          {l.floorPlans.length > 0 && (
            <>
              <hr />
              <h2>Floor plans</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, marginTop: 12 }}>
                {l.floorPlans.map((fp, idx) => (
                  <a key={`${fp}-${idx}`} href={fp} target="_blank" rel="noreferrer" style={{ border: "1px solid var(--line)", padding: 10, borderRadius: 8, background: "#fffefa" }}>
                    <img src={fp} alt={`${property.title} floor plan ${idx + 1}`} style={{ width: "100%", height: 180, objectFit: "cover", borderRadius: 6 }} />
                    <span style={{ display: "block", marginTop: 8, fontSize: 12 }}>View full floor plan {idx + 1} ↗</span>
                  </a>
                ))}
              </div>
            </>
          )}

          {l.videos.length > 0 && (
            <>
              <hr />
              <h2>Property film</h2>
              {l.videos.map((vid, idx) => (
                <video key={`${vid}-${idx}`} controls preload="none" style={{ width: "100%", borderRadius: 8, marginTop: 10 }}>
                  <source src={vid} />
                </video>
              ))}
            </>
          )}

          {l.latitude !== undefined && l.longitude !== undefined && (
            <ListingMap
              latitude={l.latitude}
              longitude={l.longitude}
              label={isPrivate ? `${l.locality}, ${l.city} (Approximate area)` : `${l.locality}, ${l.city}`}
            />
          )}
        </article>

        <aside className="enquire-card">
          <p className="eyebrow">A PRIVATE INTRODUCTION</p>
          <span className="enquire-price">{property.price}</span>
          <span className="price-note">{pricePerSqFt} · Indicative asking price</span>
          <LeadForm kind="Viewing" listing={property.title} listingId={l.id} />
          <a
            className="whatsapp-link"
            href={`https://wa.me/?text=${encodeURIComponent(`I am interested in ${property.title} at ${l.locality}, ${l.city}: ${canonical}`)}`}
            target="_blank"
            rel="noreferrer"
          >
            Speak on WhatsApp about this home ↗
          </a>
          <p className="privacy-note">Your enquiry is shared only with the verified lister and Good Realty advisor.</p>
        </aside>
      </div>

      {similar.length > 0 && (
        <section style={{ marginTop: 64 }}>
          <h2 style={{ fontFamily: "var(--serif)", fontSize: 28, marginBottom: 20 }}>Similar residences in NCR</h2>
          <div className="property-grid">
            {similar.map((p) => (
              <PropertyCard key={p.slug} property={p} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
