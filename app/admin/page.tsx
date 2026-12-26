import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { readStore } from "@/lib/store";
import { DashboardShell } from "@/components/dashboard-shell";
import { AdminPropertyReview } from "@/components/admin-property-review";
import { AdminManage, AdminListingControls, UserManage } from "@/components/dashboard-actions";
import {
  AdminChecklistDecision,
  AdminMembershipBoard,
  AdminPrivateAccessManager,
  AdminSettingsForm,
} from "@/components/admin-console";
import "./admin.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Console",
  robots: { index: false, follow: false },
};

export default async function AdminDashboard() {
  const user = await requireRole(["admin"]);
  if (!user) redirect("/admin/login?next=/admin");

  const store = await readStore();
  const listings = store.listings.filter((l) => !l.deletedAt);
  const pending = listings.filter((l) => l.status === "IN_REVIEW");
  const privateListings = listings.filter((l) => l.privateListing);
  const advisors = store.users.filter((u) => u.roles.includes("admin") && !u.suspended).map((u) => ({ id: u.id, name: u.name }));

  const slaHours = store.platformSettings?.slaResponseHours ?? 2;
  const slaCutoffMs = slaHours * 60 * 60 * 1000;
  const now = Date.now();
  const breachedEnquiries = store.enquiries.filter(
    (e) => e.status === "NEW" && !e.firstResponseAt && now - new Date(e.createdAt).getTime() > slaCutoffMs
  ).length;
  const breachedViewings = store.viewings.filter(
    (v) => v.status === "REQUESTED" && now - new Date(v.createdAt).getTime() > slaCutoffMs
  ).length;

  const stats = [
    ["Total properties", listings.length],
    ["Awaiting review", pending.length],
    ["Live properties", listings.filter((l) => l.status === "LIVE").length],
    ["Private listings", privateListings.length],
    ["Buyers", store.users.filter((u) => u.roles.includes("buyer")).length],
    ["Owners & brokers", store.users.filter((u) => u.roles.includes("lister")).length],
    ["Memberships", store.memberships.length],
    ["SLA >2h alerts", breachedEnquiries + breachedViewings],
  ] as const;

  const settings = store.platformSettings ?? {
    minPriceInr: 50000000,
    minListingPhotos: 8,
    slaResponseHours: 2,
    launchCities: ["Gurugram", "Delhi", "Noida"],
    maintenanceMode: false,
  };

  return (
    <DashboardShell role="admin" name={user.name}>
      <main className="admin-workspace">
        <header className="admin-heading">
          <div>
            <p className="admin-kicker">GOOD REALTY · ADMIN CONSOLE (2FA VERIFIED)</p>
            <h1>Marketplace overview</h1>
            <p>Central authority for listing approvals, seller verification, Private Circle memberships, and audit logs.</p>
          </div>
          <div className="admin-identity">
            <span className="admin-avatar">{user.name.charAt(0).toUpperCase()}</span>
            <div>
              <small>{user.adminSubRole || "super_admin"}</small>
              <strong>{user.name}</strong>
            </div>
          </div>
        </header>

        <nav className="admin-nav" aria-label="Admin sections">
          <a href="#review">
            Approval queue <span>{pending.length}</span>
          </a>
          <a href="#listings">Properties</a>
          <a href="#verification">Verification</a>
          <a href="#leads">Leads & SLA</a>
          <a href="#memberships">Memberships</a>
          <a href="#private-access">Private access</a>
          <a href="#users">Users</a>
          <a href="#audit">Audit & Reports</a>
          <a href="#settings">Settings</a>
        </nav>

        <section className="admin-stats" aria-label="Marketplace statistics">
          {stats.map(([label, value]) => (
            <article key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </article>
          ))}
        </section>

        <section id="review" className="admin-section">
          <div className="admin-section-heading">
            <div>
              <p className="admin-kicker">MODERATION</p>
              <h2>Pending listing approvals</h2>
            </div>
            <span className="admin-count">{pending.length} pending</span>
          </div>
          {pending.length ? (
            pending.map((listing) => (
              <article className="review-card" key={listing.id}>
                <div className="review-card-header">
                  {listing.images[0] && <img src={listing.images[0]} alt="" />}
                  <div>
                    <span className="admin-badge">Pending review</span>
                    <h3>{listing.title}</h3>
                    <p>
                      {listing.city} · {listing.locality} · ₹{(listing.price / 10000000).toFixed(2)} Cr
                    </p>
                  </div>
                </div>
                <details className="review-details" open>
                  <summary>Property submission details</summary>
                  <AdminPropertyReview
                    listing={listing}
                    owner={store.users.find((u) => u.id === listing.ownerId)}
                    verifications={store.verifications.filter((v) => v.userId === listing.ownerId)}
                  />
                </details>
                <AdminChecklistDecision listingId={listing.id} />
              </article>
            ))
          ) : (
            <div className="admin-empty">The approval queue is clear.</div>
          )}
        </section>

        <section id="listings" className="admin-section">
          <div className="admin-section-heading">
            <h2>Property management</h2>
            <span className="admin-count">{listings.length} properties</span>
          </div>
          {listings.map((listing) => (
            <article className="admin-row" key={listing.id}>
              <div>
                <strong>{listing.title}</strong>
                <p>
                  {listing.city} · {listing.status} {listing.privateListing ? "· Private" : ""} · {listing.viewCount || 0} views
                </p>
              </div>
              <AdminListingControls listing={listing} />
            </article>
          ))}
        </section>

        <section id="verification" className="admin-section">
          <h2>Seller verification</h2>
          {store.verifications.map((v) => (
            <article className="admin-row" key={v.id}>
              <div>
                <strong>{store.users.find((u) => u.id === v.userId)?.name}</strong>
                <p>
                  {v.kind} · {v.status} · RERA {v.reraId || "Not provided"}
                </p>
                {v.documents.map((d) => (
                  <p key={d}>
                    <a href={d} target="_blank" rel="noreferrer">
                      Review document ↗
                    </a>
                  </p>
                ))}
              </div>
              {v.status === "PENDING" && <AdminManage kind="verifications" id={v.id} />}
            </article>
          ))}
        </section>

        <section id="leads" className="admin-section">
          <div className="admin-section-heading">
            <h2>Enquiries & viewings</h2>
            <span className="admin-count">
              {breachedEnquiries + breachedViewings} SLA &gt;{slaHours}h alerts
            </span>
          </div>
          {(["enquiries", "viewings"] as const).map((kind) =>
            store[kind].map((item) => {
              const isOverdue =
                (item.status === "NEW" || item.status === "REQUESTED") &&
                now - new Date(item.createdAt).getTime() > slaCutoffMs;
              return (
                <article className="admin-row" key={item.id}>
                  <div>
                    <strong>
                      {item.name} {isOverdue && <span style={{ color: "#9e302c" }}>· SLA OVERDUE</span>}
                    </strong>
                    <p>
                      {item.phone} · {item.status} · {store.listings.find((l) => l.id === item.listingId)?.title}
                    </p>
                  </div>
                  <AdminManage kind={kind} id={item.id} advisors={advisors} />
                </article>
              );
            })
          )}
        </section>

        <section id="memberships" className="admin-section">
          <h2>Private Circle membership applications</h2>
          <AdminMembershipBoard memberships={store.memberships} users={store.users} advisors={advisors} />
        </section>

        <section id="private-access" className="admin-section">
          <h2>Private listing access control</h2>
          <AdminPrivateAccessManager
            privateListings={privateListings}
            memberships={store.memberships}
            users={store.users}
            grants={store.privateAccess || []}
          />
        </section>

        <section id="users" className="admin-section">
          <h2>User & buyer management</h2>
          {store.users.map((u) => (
            <article className="admin-row" key={u.id}>
              <div>
                <strong>{u.name}</strong>
                <p>
                  {u.email} · {u.roles.join(", ")} {u.suspended && "· Suspended"}
                </p>
              </div>
              {u.id !== user.id && <UserManage id={u.id} suspended={u.suspended} />}
            </article>
          ))}
        </section>

        <section id="audit" className="admin-section">
          <div className="admin-section-heading">
            <h2>Reports & append-only audit logs</h2>
            <a className="small-button" href="/api/v1/admin/reports?format=csv">
              Export Inventory CSV ↗
            </a>
          </div>
          {store.auditLog
            .slice()
            .reverse()
            .slice(0, 25)
            .map((a) => (
              <article className="admin-row" key={a.id}>
                <div>
                  <strong>{a.action.replaceAll("_", " ")}</strong>
                  <p>
                    {new Date(a.createdAt).toLocaleString("en-IN")} · {a.targetType} ({a.targetId}) · {a.details}
                  </p>
                </div>
              </article>
            ))}
        </section>

        <section id="settings" className="admin-section">
          <h2>Platform settings</h2>
          <AdminSettingsForm settings={settings} />
        </section>
      </main>
    </DashboardShell>
  );
}
