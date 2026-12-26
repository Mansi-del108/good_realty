import type { MetadataRoute } from "next";
import { getPublicProperties } from "@/lib/public-properties";

export const dynamic = "force-dynamic";

const base = "https://www.goodrealty.in";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = [
    "",
    "/residences",
    "/locations",
    "/new-launches",
    "/private",
    "/private-circle",
    "/list-your-property",
    "/about",
    "/contact",
    "/journal",
    "/journal/golf-course-road",
    "/privacy",
    "/terms",
    "/listing-terms",
    "/membership-terms",
    "/cookies",
    "/residences/gurugram",
    "/residences/delhi",
    "/residences/noida",
    "/villas",
    "/penthouses",
    "/apartments",
    "/builder-floors",
    "/plots",
  ];
  const publicListings = await getPublicProperties();
  return [
    ...routes.map((path) => ({
      url: `${base}${path}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.7,
    })),
    ...publicListings.map((p) => ({
      url: `${base}/residences/${p.city.toLowerCase()}/${p.slug}`,
      lastModified: new Date(p.listing.updatedAt || Date.now()),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
