"use client";
import Link from "next/link";
import type { ReactNode } from "react";

const icons: Record<string, string> = {
  Overview: "M3 3h8v8H3z M13 3h8v8h-8z M3 13h8v8H3z M13 13h8v8h-8z",
  Properties: "M3 11l9-8 9 8 M5 10v11h14V10 M9 21v-7h6v7",
  Review: "M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4",
  Users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 8 M20 21v-2a4 4 0 0 0-3-4",
  Activity: "M3 12h4l3-8 4 16 3-8h4",
  Profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21a8 8 0 0 1 16 0",
  Search: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14 M15 15l6 6",
  Heart: "M12 21L4 13C-2 6 7 1 12 8c5-7 14-2 8 5z",
  Message: "M3 4h18v13H9l-6 4z",
  Shield: "M12 3l9 4v5c0 5-5 8-9 10-4-2-9-5-9-10V7z",
  Star: "M12 2l3 7h7l-5.5 4.5 2 7L12 16l-6.5 4.5 2-7L2 9h7z",
  Settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4 12h2 M18 12h2 M12 4v2 M12 18v2",
};

export function DashboardShell({
  role,
  name,
  children,
}: {
  role: "admin" | "buyer" | "seller";
  name: string;
  children: ReactNode;
}) {
  const nav =
    role === "admin"
      ? [
          ["Overview", "/admin", "Overview"],
          ["Review", "/admin#review", "Approvals"],
          ["Properties", "/admin#listings", "Properties"],
          ["Shield", "/admin#verification", "Verification"],
          ["Message", "/admin#leads", "Leads & SLA"],
          ["Star", "/admin#memberships", "Memberships"],
          ["Users", "/admin#users", "Users"],
          ["Activity", "/admin#audit", "Audit & Reports"],
          ["Settings", "/admin#settings", "Settings"],
        ]
      : role === "buyer"
        ? [
            ["Overview", "/buyer", "Overview"],
            ["Search", "/residences", "Search"],
            ["Heart", "/buyer#saved", "Saved & Compare"],
            ["Message", "/buyer#activity", "Enquiries & Viewings"],
            ["Star", "/buyer#membership", "Private Circle"],
            ["Activity", "/buyer#notifications", "Notifications"],
            ["Profile", "/buyer#profile", "Profile & Privacy"],
          ]
        : [
            ["Overview", "/seller", "Overview"],
            ["Properties", "/seller#create", "Create Listing"],
            ["Review", "/seller#listings", "My Properties"],
            ["Shield", "/seller#verification", "Verification"],
            ["Message", "/seller#activity", "Enquiries & Viewings"],
            ["Activity", "/seller#stats", "Stats & Alerts"],
            ["Profile", "/seller#profile", "Profile & Privacy"],
          ];

  async function signOut() {
    await fetch(role === "admin" ? "/api/v1/auth/logout?scope=admin" : "/api/v1/auth/logout", { method: "POST" });
    window.location.assign("/");
  }

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <Link href="/" className="shell-brand">
          <span>GR</span>
          <strong>Good Realty</strong>
        </Link>
        <p className="shell-caption">{role} workspace</p>
        <nav aria-label="Workspace navigation">
          {nav.map(([icon, href, label]) => (
            <Link key={href} href={href}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={icons[icon]} />
              </svg>
              {label}
            </Link>
          ))}
        </nav>
        <Link className="shell-site-link" href="/residences">
          Explore website ↗
        </Link>
      </aside>
      <div className="dashboard-main">
        <header className="shell-topbar">
          <form action="/residences" className="shell-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d={icons.Search} />
            </svg>
            <input name="location" aria-label="Search properties" placeholder="Search properties or locations" />
          </form>
          <div className="shell-account">
            <Link
              href={role === "admin" ? "/admin#review" : role === "buyer" ? "/buyer#notifications" : "/seller#stats"}
              className="shell-notifications"
            >
              Updates
            </Link>
            <span className="shell-avatar">{name.charAt(0).toUpperCase()}</span>
            <span>{name}</span>
            <button type="button" className="shell-logout" onClick={signOut}>
              Sign out
            </button>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
