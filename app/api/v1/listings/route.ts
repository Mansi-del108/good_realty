import { NextRequest, NextResponse } from "next/server";
import { listingSchema, slugifyListingTitle } from "@/lib/listing-schema";
import { readStore, writeStore, uid, recordListingStatusHistory, type ListingStatus } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export async function GET(request: NextRequest) {
  const store = await readStore();
  const search = request.nextUrl.searchParams;
  const city = search.get("city")?.toLowerCase();
  const locality = search.get("locality")?.toLowerCase();
  const q = search.get("q")?.toLowerCase();
  const type = search.get("type");
  const bedrooms = Number(search.get("beds") || 0);
  const minPrice = Number(search.get("minPrice") || 0);
  const maxPrice = Number(search.get("maxPrice") || 0);
  const sort = search.get("sort") || "latest";
  const page = Math.max(1, Number(search.get("page") || 1));
  const pageSize = Math.min(50, Math.max(1, Number(search.get("pageSize") || 12)));

  let listings = store.listings.filter((l) => l.status === "LIVE" && !l.privateListing && !l.deletedAt);
  if (city) listings = listings.filter((l) => l.city.toLowerCase().includes(city));
  if (locality) listings = listings.filter((l) => l.locality.toLowerCase().includes(locality));
  if (q) listings = listings.filter((l) => `${l.title} ${l.locality} ${l.city} ${l.description}`.toLowerCase().includes(q));
  if (type) listings = listings.filter((l) => l.propertyType === type);
  if (bedrooms) listings = listings.filter((l) => l.bedrooms >= bedrooms);
  if (minPrice) listings = listings.filter((l) => l.price >= minPrice);
  if (maxPrice) listings = listings.filter((l) => l.price <= maxPrice);

  if (sort === "price_asc") {
    listings = [...listings].sort((a, b) => a.price - b.price);
  } else if (sort === "price_desc") {
    listings = [...listings].sort((a, b) => b.price - a.price);
  } else {
    listings = [...listings].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  const total = listings.length;
  const start = (page - 1) * pageSize;
  const paged = listings.slice(start, start + pageSize);

  return NextResponse.json({
    code: "OK",
    data: paged.map((l) => ({
      ...l,
      priceDisplay: l.priceOnRequest ? "Price on request" : `₹${(l.price / 10000000).toLocaleString("en-IN")} Cr`,
      price: l.priceOnRequest ? null : l.price,
    })),
    pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user || (!user.roles.includes("lister") && !user.roles.includes("admin"))) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Seller access is required." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = listingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_ERROR", message: "Please check the listing details.", errors: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const data = parsed.data;
  const now = new Date().toISOString();
  const id = uid("listing");
  const listing = {
    id,
    ownerId: user.id,
    slug: slugifyListingTitle(data.title, id.slice(-6)),
    ...data,
    status: "DRAFT" as ListingStatus,
    adminFeedback: "",
    rejectionReason: "",
    viewCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  const store = await readStore();
  if (
    [...listing.images, ...listing.floorPlans, ...listing.videos].some(
      (url) =>
        url.startsWith("/api/v1/media/") &&
        !store.media?.some((m) => m.id === url.split("/").pop() && m.purpose !== "verification" && m.ownerId === user.id)
    )
  ) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Invalid media ownership" }, { status: 403 });
  }
  store.listings.push(listing);
  recordListingStatusHistory(store, {
    listingId: listing.id,
    actorId: user.id,
    oldStatus: null,
    newStatus: "DRAFT",
    reason: "Draft created",
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: listing }, { status: 201 });
}
