import { getPublicProperties } from "@/lib/public-properties";
import type { Metadata } from "next";
import Link from "next/link";
import { PropertyCard } from "@/components/property-card";
import { PageIntro } from "@/components/page-intro";
import { SavedSearch } from "@/components/saved-search";
import { ResidencesCompare } from "@/components/residences-compare";

export const dynamic = "force-dynamic";

type Params = Promise<{
  location?: string;
  locality?: string;
  budget?: string;
  beds?: string;
  type?: string;
  sort?: string;
  page?: string;
}>;

export async function generateMetadata({ searchParams }: { searchParams: Params }): Promise<Metadata> {
  const query = await searchParams;
  const filtered = Boolean(query.location || query.locality || query.budget || query.beds || query.type || query.sort || query.page);
  return {
    title: "Residences across Delhi NCR",
    description: "Explore a considered collection of homes priced from ₹5 Cr across Gurugram, Delhi and Noida.",
    alternates: { canonical: "/residences" },
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function Residences({ searchParams }: { searchParams: Params }) {
  const query = await searchParams;
  const city = query.location?.toLowerCase() ?? "";
  const budget = Math.max(5, Number(query.budget ?? 5));
  const beds = Number(query.beds ?? 0);
  const type = query.type?.toLowerCase() ?? "";
  const sort = query.sort ?? "latest";
  const pageSize = 9;
  const page = Math.max(1, Number(query.page ?? 1));

  let matches = (await getPublicProperties()).filter(
    (p) =>
      (!city || `${p.city} ${p.location} ${p.title}`.toLowerCase().includes(city)) &&
      p.listing.price >= budget * 10000000 &&
      (!query.locality || p.location.toLowerCase().includes(query.locality.toLowerCase())) &&
      (!beds || p.listing.bedrooms >= beds) &&
      (!type || p.listing.propertyType === type)
  );

  if (sort === "price_asc") {
    matches = [...matches].sort((a, b) => a.listing.price - b.listing.price);
  } else if (sort === "price_desc") {
    matches = [...matches].sort((a, b) => b.listing.price - a.listing.price);
  } else {
    matches = [...matches].sort((a, b) => new Date(b.listing.createdAt).getTime() - new Date(a.listing.createdAt).getTime());
  }

  const total = matches.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = matches.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const comparable = paged.map((p) => ({
    id: p.listing.id,
    title: p.title,
    slug: p.slug,
    city: p.city,
    locality: p.location,
    propertyType: p.listing.propertyType,
    priceDisplay: p.price,
    pricePerSqFt: p.listing.priceOnRequest
      ? "On request"
      : `₹${Math.round(p.listing.price / p.listing.carpetArea).toLocaleString("en-IN")}/sq ft`,
    bedrooms: p.listing.bedrooms,
    bathrooms: p.listing.bathrooms,
    carpetArea: p.listing.carpetArea,
    superArea: p.listing.superArea,
    possessionStatus: p.listing.possessionStatus,
    reraId: p.listing.reraId,
  }));

  return (
    <main>
      <PageIntro
        eyebrow="THE GOOD COLLECTION"
        title="Find a place to call yours."
        description="A considered collection of exceptional homes from ₹5 Cr across Gurugram, Delhi and Noida."
      />
      <section className="results-section">
        <form className="filter-bar" action="/residences">
          <label>
            City or neighbourhood
            <input name="location" placeholder="Try Gurugram, Delhi or Noida" defaultValue={query.location} />
          </label>
          <label>
            Locality
            <input name="locality" placeholder="Sector, road or colony" defaultValue={query.locality} />
          </label>
          <label>
            Home type
            <select name="type" defaultValue={query.type ?? ""}>
              <option value="">All residences</option>
              <option value="villa">Villas</option>
              <option value="penthouse">Penthouses</option>
              <option value="apartment">Apartments</option>
              <option value="floor">Builder floors</option>
              <option value="plot">Plots</option>
            </select>
          </label>
          <label>
            Min budget
            <select name="budget" defaultValue={String(budget)}>
              <option value="5">₹5 Cr+</option>
              <option value="10">₹10 Cr+</option>
              <option value="25">₹25 Cr+</option>
              <option value="50">₹50 Cr+</option>
            </select>
          </label>
          <label>
            Bedrooms
            <select name="beds" defaultValue={query.beds ?? ""}>
              <option value="">Any beds</option>
              <option value="3">3+ beds</option>
              <option value="4">4+ beds</option>
              <option value="5">5+ beds</option>
            </select>
          </label>
          <label>
            Sort by
            <select name="sort" defaultValue={sort}>
              <option value="latest">Latest listing</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </label>
          <button className="button button-dark">
            Show homes <span>↗</span>
          </button>
        </form>

        <div className="results-count">
          <span>
            {total} thoughtfully selected {total === 1 ? "home" : "homes"}
          </span>
          <SavedSearch />
        </div>

        <ResidencesCompare items={comparable} />

        {paged.length ? (
          <>
            <div className="property-grid">
              {paged.map((p) => (
                <PropertyCard key={p.slug} property={p} />
              ))}
            </div>
            {totalPages > 1 && (
              <nav aria-label="Pagination" style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 32 }}>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                  <Link
                    key={pg}
                    href={`/residences?${new URLSearchParams({
                      ...(query.location ? { location: query.location } : {}),
                      ...(query.locality ? { locality: query.locality } : {}),
                      ...(query.type ? { type: query.type } : {}),
                      ...(query.budget ? { budget: query.budget } : {}),
                      ...(query.beds ? { beds: query.beds } : {}),
                      ...(query.sort ? { sort: query.sort } : {}),
                      page: String(pg),
                    }).toString()}`}
                    className={pg === currentPage ? "button button-dark" : "button button-outline"}
                  >
                    {pg}
                  </Link>
                ))}
              </nav>
            )}
          </>
        ) : (
          <div className="empty-state">
            <h2>Nothing here just yet.</h2>
            <p>Try another neighbourhood or get in touch and we’ll help with a private search.</p>
            <a className="text-link" href="/contact">
              Ask our team <span>↗</span>
            </a>
          </div>
        )}
      </section>
    </main>
  );
}
