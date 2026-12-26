import { z } from "zod";

export const MIN_PRICE_INR = 50_000_000; // ₹5 Crore

const mediaUrl = z
  .string()
  .refine((v) => /^\/api\/v1\/media\/media-[a-f0-9-]+$/.test(v) || /^https?:\/\//i.test(v), "Invalid media URL");

export const listingSchema = z
  .object({
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    title: z.string().trim().min(5).max(160),
    description: z.string().trim().min(20).max(5000),
    propertyType: z.enum(["villa", "penthouse", "apartment", "floor", "plot"]),
    city: z.enum(["Gurugram", "Delhi", "Noida"]),
    locality: z.string().trim().min(2).max(120),
    address: z.string().trim().min(5).max(300),
    price: z.number().int().min(MIN_PRICE_INR, "Property price must be at least ₹5 Crore (₹5,00,00,000)."),
    priceOnRequest: z.boolean().default(false),
    privateListing: z.boolean().default(false),
    privateConsent: z.boolean().default(false),
    bedrooms: z.number().int().min(0).max(20),
    bathrooms: z.number().int().min(0).max(20),
    configuration: z.string().trim().max(80).default(""),
    carpetArea: z.number().positive(),
    superArea: z.number().nonnegative().default(0),
    furnishing: z.string().trim().max(60).default("Semi-furnished"),
    amenities: z.array(z.string().trim().min(1)).max(30).default([]),
    possessionStatus: z.string().trim().min(2).max(100),
    reraId: z.string().trim().max(100).default(""),
    noReraReason: z.string().trim().max(500).default(""),
    floorPlans: z.array(mediaUrl).max(20).default([]),
    videos: z.array(mediaUrl).max(10).default([]),
    images: z.array(mediaUrl).min(1, "Add at least one photograph to save a draft.").max(30),
  })
  .refine((data) => !data.superArea || data.superArea >= data.carpetArea, {
    message: "Super area cannot be smaller than carpet area.",
    path: ["superArea"],
  });

export function validateListingForSubmission(listing: {
  price: number;
  images: string[];
  floorPlans: string[];
  reraId: string;
  noReraReason?: string;
  privateListing: boolean;
  privateConsent?: boolean;
  address: string;
  city: string;
}): string[] {
  const errors: string[] = [];
  if (!Number.isSafeInteger(listing.price) || listing.price < MIN_PRICE_INR) {
    errors.push("Property price must be at least ₹5 Crore (₹5,00,00,000).");
  }
  if (!["Gurugram", "Delhi", "Noida"].includes(listing.city)) {
    errors.push("City must be Gurugram, Delhi, or Noida.");
  }
  if (listing.images.length < 8) {
    errors.push(`At least 8 photographs are required for submission (currently ${listing.images.length}).`);
  }
  if (listing.floorPlans.length < 1) {
    errors.push("At least 1 floor plan is required before submitting for review.");
  }
  if (!listing.reraId?.trim() && (!listing.noReraReason || listing.noReraReason.trim().length < 10)) {
    errors.push("Provide a RERA registration ID or an explanation (at least 10 characters) for its absence.");
  }
  if (listing.privateListing && !listing.privateConsent) {
    errors.push("Seller consent is required to list as a Private Circle residence.");
  }
  if (!listing.address || listing.address.trim().length < 5) {
    errors.push("Complete property address is required.");
  }
  return errors;
}

export function slugifyListingTitle(title: string, suffix: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 64);
  return `${base || "residence"}-${suffix}`;
}

export function formatCrore(priceInr: number): string {
  return `₹${(priceInr / 10_000_000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`;
}
