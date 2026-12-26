import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { readStore } from "@/lib/store";

export async function GET(request: NextRequest) {
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access required." }, { status: 403 });
  const store = await readStore();
  const slaHours = store.platformSettings?.slaResponseHours ?? 2;
  const slaCutoffMs = slaHours * 60 * 60 * 1000;
  const now = Date.now();

  const slaBreachedEnquiries = store.enquiries.filter(
    (e) => e.status === "NEW" && !e.firstResponseAt && now - new Date(e.createdAt).getTime() > slaCutoffMs
  );
  const slaBreachedViewings = store.viewings.filter(
    (v) => v.status === "REQUESTED" && now - new Date(v.createdAt).getTime() > slaCutoffMs
  );

  const byCity = ["Gurugram", "Delhi", "Noida"].map((city) => {
    const cityListings = store.listings.filter((l) => l.city === city && !l.deletedAt);
    return {
      city,
      total: cityListings.length,
      live: cityListings.filter((l) => l.status === "LIVE").length,
      inReview: cityListings.filter((l) => l.status === "IN_REVIEW").length,
      sold: cityListings.filter((l) => l.status === "SOLD").length,
    };
  });

  const format = request.nextUrl.searchParams.get("format");
  if (format === "csv") {
    const rows = [
      ["ID", "Title", "City", "Locality", "Type", "Price_INR", "Status", "Private", "Views"].join(","),
      ...store.listings
        .filter((l) => !l.deletedAt)
        .map((l) =>
          [
            l.id,
            `"${l.title.replace(/"/g, '""')}"`,
            l.city,
            `"${l.locality.replace(/"/g, '""')}"`,
            l.propertyType,
            l.price,
            l.status,
            l.privateListing,
            l.viewCount || 0,
          ].join(",")
        ),
    ];
    return new NextResponse(rows.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="good-realty-report.csv"',
      },
    });
  }

  return NextResponse.json({
    code: "OK",
    data: {
      byCity,
      slaHours,
      slaBreachedEnquiries: slaBreachedEnquiries.length,
      slaBreachedViewings: slaBreachedViewings.length,
      membershipsByStage: store.memberships.reduce<Record<string, number>>((acc, m) => {
        acc[m.status] = (acc[m.status] || 0) + 1;
        return acc;
      }, {}),
      totalViews: store.listings.reduce((sum, l) => sum + (l.viewCount || 0), 0),
    },
  });
}
