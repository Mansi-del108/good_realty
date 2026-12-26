import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { readStore } from "@/lib/store";
import { getMemberPrivateProperties, getPublicProperties } from "@/lib/public-properties";
import { DashboardShell } from "@/components/dashboard-shell";
import { BuyerWorkspace } from "@/components/buyer-workspace";
import { CommunitiesPanel } from "@/components/communities-panel";
import { AccountPrivacyPanel } from "@/components/account-privacy-panel";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Buyer & Member Portal",
  robots: { index: false, follow: false },
};

export default async function BuyerDashboard() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/buyer");

  const store = await readStore();
  const publicProps = await getPublicProperties();
  const savedIds = new Set(store.savedHomes.filter((item) => item.userId === user.id).map((item) => item.listingId));
  const savedProperties = publicProps.filter((p) => savedIds.has(p.listing.id));

  const recommendedProperties = publicProps
    .filter((p) => !savedIds.has(p.listing.id) && (!user.city || p.city.toLowerCase() === user.city.toLowerCase()))
    .slice(0, 3);

  const savedSearches = store.savedSearches.filter((s) => s.userId === user.id);
  const enquiries = store.enquiries
    .filter((item) => item.buyerId === user.id)
    .map((e) => ({
      ...e,
      listingTitle: store.listings.find((l) => l.id === e.listingId)?.title || "Residence",
    }));
  const viewings = store.viewings
    .filter((item) => item.buyerId === user.id)
    .map((v) => ({
      ...v,
      listingTitle: store.listings.find((l) => l.id === v.listingId)?.title || "Residence",
    }));

  const membership = store.memberships.find((m) => m.userId === user.id) || null;
  const rmUser = membership?.relationshipManagerId
    ? store.users.find((u) => u.id === membership.relationshipManagerId)
    : null;
  const privateListings = await getMemberPrivateProperties(user.id);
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
    <DashboardShell role="buyer" name={user.name}>
      <main className="dashboard-page">
        <p className="eyebrow">BUYER & MEMBER ACCOUNT</p>
        <h1>Welcome, {user.name}</h1>

        <section className="buyer-search-panel">
          <p className="eyebrow">PROPERTY DISCOVERY</p>
          <h2>Find your next home</h2>
          <form action="/residences">
            <input name="location" placeholder="Gurugram, Delhi or Noida" aria-label="Location" />
            <select name="type" aria-label="Property type">
              <option value="">Any property type</option>
              <option value="villa">Villa</option>
              <option value="penthouse">Penthouse</option>
              <option value="apartment">Apartment</option>
              <option value="floor">Builder floor</option>
              <option value="plot">Plot</option>
            </select>
            <select name="budget" aria-label="Minimum budget">
              <option value="5">₹5 Cr+</option>
              <option value="10">₹10 Cr+</option>
              <option value="25">₹25 Cr+</option>
              <option value="50">₹50 Cr+</option>
            </select>
            <button className="button button-dark">Search homes</button>
          </form>
        </section>

        <BuyerWorkspace
          savedProperties={savedProperties}
          recommendedProperties={recommendedProperties}
          savedSearches={savedSearches}
          enquiries={enquiries}
          viewings={viewings}
          membership={membership}
          relationshipManager={rmUser ? { name: rmUser.name, phone: rmUser.phone, email: rmUser.email } : null}
          privateListings={privateListings}
          launchBriefs={store.launchBriefs || []}
          events={store.events || []}
          rsvps={(store.rsvps || []).filter((r) => r.userId === user.id)}
        />

        <CommunitiesPanel mode="buyer" />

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
