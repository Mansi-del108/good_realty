import { z } from "zod";
export const MIN_PRICE_INR = 50_000_000;
export const listingCreateSchema = z.object({
    title: z.string().trim().min(5).max(160),
    description: z.string().trim().min(20).max(5000),
    propertyType: z.enum(["villa", "penthouse", "apartment", "floor", "plot"]),
    city: z.enum(["Gurugram", "Delhi", "Noida"]),
    locality: z.string().trim().min(2).max(120),
    address: z.string().trim().min(5).max(300),
    price: z.number().int().min(MIN_PRICE_INR, "Property price must be at least ₹5 Crore."),
    priceOnRequest: z.boolean().default(false),
    privateListing: z.boolean().default(false),
    privateConsent: z.boolean().default(false),
    bedrooms: z.number().int().min(0).max(20),
    bathrooms: z.number().int().min(0).max(20),
    carpetArea: z.number().positive(),
    superArea: z.number().nonnegative().default(0),
    possessionStatus: z.string().trim().min(2).max(100),
    reraId: z.string().trim().max(100).default(""),
    noReraReason: z.string().trim().max(500).default(""),
    images: z.array(z.string()).min(1).max(30),
    floorPlans: z.array(z.string()).max(20).default([]),
});
