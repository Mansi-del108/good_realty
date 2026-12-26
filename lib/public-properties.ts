import "server-only";
import { readStore, type Listing } from "./store";
import type { Property } from "@/components/property-card";

export type PublicProperty = Property & { listing: Listing };

const TYPE_LABELS: Record<Listing["propertyType"], string> = {
  villa: "Villa",
  penthouse: "Penthouse",
  apartment: "Apartment",
  floor: "Builder floor",
  plot: "Plot",
};

export function mapListingToProperty(l: Listing, maskAddress = false): PublicProperty {
  return {
    title: l.title,
    location: maskAddress ? `${l.locality} (Off-market)` : l.locality,
    city: l.city,
    slug: l.slug,
    price: l.priceOnRequest ? "Price on request" : `₹${(l.price / 10000000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`,
    details: `${l.bedrooms} beds · ${l.carpetArea.toLocaleString("en-IN")} sq ft · ${TYPE_LABELS[l.propertyType] || l.propertyType}`,
    image: l.images[0] || "",
    tag: l.privateListing ? "Private Circle" : undefined,
    listing: l,
  };
}

export async function getPublicProperties(): Promise<PublicProperty[]> {
  return (await readStore())
    .listings.filter((l) => l.status === "LIVE" && !l.privateListing && !l.deletedAt)
    .map((l) => mapListingToProperty(l));
}

export async function getMemberPrivateProperties(userId: string): Promise<PublicProperty[]> {
  const store = await readStore();
  const activeMembership = store.memberships.find(
    (m) =>
      m.userId === userId &&
      ["ACTIVE", "PAID"].includes(m.status) &&
      (!m.renewalDate || new Date(m.renewalDate).getTime() > Date.now())
  );
  if (!activeMembership) return [];
  const grantedIds = new Set(
    (store.privateAccess || [])
      .filter((pa) => pa.membershipId === activeMembership.id && pa.status === "granted")
      .map((pa) => pa.listingId)
  );
  return store.listings
    .filter((l) => l.status === "LIVE" && l.privateListing && !l.deletedAt && grantedIds.has(l.id))
    .map((l) => mapListingToProperty(l, true));
}
