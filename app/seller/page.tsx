import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { readStore } from "@/lib/store";
import { DashboardShell } from "@/components/dashboard-shell";
import { SellerWorkspace } from "@/components/seller-workspace";
import { CommunitiesPanel } from "@/components/communities-panel";
import { AccountPrivacyPanel } from "@/components/account-privacy-panel";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Seller & Lister Workspace",
  robots: { index: false, follow: false },
};

export default async function SellerDashboard() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/seller");
  if (!user.roles.includes("lister") && !user.roles.includes("admin")) redirect("/");

  const store = await readStore();
  const listings = store.listings.filter((listing) => listing.ownerId === user.id && !listing.deletedAt);
  const listingIds = new Set(listings.map((listing) => listing.id));

  const stats = listings.map((l) => ({
    listingId: l.id,
    title: l.title,
    status: l.status,
    views: l.viewCount || 0,
    saves: store.savedHomes.filter((s) => s.listingId === l.id).length,
    enquiries: store.enquiries.filter((e) => e.listingId === l.id).length,
    viewings: store.viewings.filter((v) => v.listingId === l.id).length,
  }));

  const enquiries = store.enquiries
    .filter((item) => listingIds.has(item.listingId))
    .map((e) => ({
      ...e,
      listingTitle: listings.find((l) => l.id === e.listingId)?.title || "Residence",
    }));

  const viewings = store.viewings
    .filter((item) => listingIds.has(item.listingId))
    .map((v) => ({
      ...v,
      listingTitle: listings.find((l) => l.id === v.listingId)?.title || "Residence",
    }));

  const notifications = (store.notifications || [])
    .filter((n) => n.userId === user.id && n.channel === "in_app")
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const prefs = store.notificationPreferences?.find((p) => p.userId === user.id) ?? {
    userId: user.id,
    emailEnabled: true,
    whatsappEnabled: true,
    smsEnabled: true,
    savedSearchFrequency: "daily" as const,
    updatedAt: new Date().toISOString(),
  };

  return (
    <DashboardShell role="seller" name={user.name}>
      <main className="dashboard-page">
        <p className="eyebrow">{user.sellerType === "agent" ? "BROKER / AGENT WORKSPACE" : "PROPERTY OWNER WORKSPACE"}</p>
        <h1>Good homes start here, {user.name}</h1>

        <SellerWorkspace
          listings={listings}
          sellerVerified={user.verified}
          verifications={store.verifications.filter((v) => v.userId === user.id)}
          stats={stats}
          enquiries={enquiries}
          viewings={viewings}
        />

        <CommunitiesPanel mode="owner" />

        <AccountPrivacyPanel
          name={user.name}
          phone={user.phone}
          city={user.city}
          initialNotifications={notifications}
          initialPreferences={prefs}
        />
      </main>
    </DashboardShell>
  );
}
