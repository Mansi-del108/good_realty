import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/page-intro";
import { getSessionUser } from "@/lib/auth";
import { getMemberPrivateProperties } from "@/lib/public-properties";
import { PropertyCard } from "@/components/property-card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Off-market & Private Listings",
  description: "Discreet off-market residences across Delhi NCR, accessible exclusively to approved Private Circle members.",
  alternates: { canonical: "/private" },
};

export default async function PrivateListingsPage() {
  const user = await getSessionUser();
  const memberListings = user ? await getMemberPrivateProperties(user.id) : [];

  return (
    <main>
      <PageIntro
        eyebrow="OFF-MARKET COLLECTION"
        title="Exceptional homes shared in confidence."
        description="Selected residences in Lutyens-fringe Delhi, Golf Course Road, and Noida are held privately for verified Private Circle members."
      />
      <section className="section-wrap" style={{ paddingTop: 24 }}>
        {memberListings.length > 0 ? (
          <>
            <div className="results-count">
              <span>{memberListings.length} private residences granted to your membership</span>
              <Link className="text-link" href="/buyer#membership">
                Open member portal <span>↗</span>
              </Link>
            </div>
            <div className="property-grid">
              {memberListings.map((p) => (
                <PropertyCard key={p.slug} property={p} />
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="property-grid">
              {[
                { area: "Jor Bagh · New Delhi", spec: "6 BHK Heritage Bungalow · ₹50 Cr+", note: "Private Circle Members Only" },
                { area: "Golf Course Road · Gurugram", spec: "5 BHK Sky Residence · ₹35 Cr+", note: "Private Circle Members Only" },
                { area: "Amrita Shergill Marg · Delhi", spec: "Freehold Estate · Price on Request", note: "Private Circle Members Only" },
              ].map((card) => (
                <article
                  key={card.area}
                  className="property-card"
                  style={{ padding: 28, background: "#ece9df", minHeight: 280, display: "flex", flexDirection: "column", justifyContent: "space-between" }}
                >
                  <div>
                    <p className="eyebrow">{card.area}</p>
                    <h2 style={{ fontFamily: "var(--serif)", fontSize: 24, margin: "8px 0" }}>{card.spec}</h2>
                    <p style={{ color: "var(--muted)", filter: "blur(3px)", userSelect: "none" }}>
                      Exact address, architectural dossier, floor plans and private viewing calendar withheld.
                    </p>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                    <span className="property-tag" style={{ position: "static" }}>{card.note}</span>
                    <Link className="text-link" href="/private-circle">
                      Apply for access <span>↗</span>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
            <div style={{ marginTop: 40, textAlign: "center" }}>
              <Link className="button button-dark" href="/private-circle">
                Apply for Private Circle Membership <span>↗</span>
              </Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
