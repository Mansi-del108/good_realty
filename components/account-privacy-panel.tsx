"use client";
import { FormEvent, useEffect, useState } from "react";
import type { NotificationItem, NotificationPreference } from "@/lib/store";

type SessionSummary = {
  id: string;
  scope: string;
  userAgent: string;
  ipAddress: string;
  createdAt: string | null;
  expiresAt: string;
  current: boolean;
};

export function AccountPrivacyPanel({
  name,
  phone,
  city,
  initialNotifications,
  initialPreferences,
}: {
  name: string;
  phone: string;
  city?: string;
  initialNotifications: NotificationItem[];
  initialPreferences: NotificationPreference;
}) {
  const [profileMsg, setProfileMsg] = useState("");
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [sessionMsg, setSessionMsg] = useState("");
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const [prefs, setPrefs] = useState(initialPreferences);
  const [prefMsg, setPrefMsg] = useState("");
  const [privacyMsg, setPrivacyMsg] = useState("");

  useEffect(() => {
    fetch("/api/v1/auth/sessions")
      .then(async (r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.data) setSessions(res.data);
      })
      .catch(() => null);
  }, []);

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = await fetch("/api/v1/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: f.get("name"), phone: f.get("phone"), city: f.get("city") }),
    });
    const result = await r.json();
    setProfileMsg(r.ok ? "Profile saved." : result.message || "Update failed.");
  }

  async function signOutEverywhere() {
    if (!window.confirm("Sign out across all active devices and browsers?")) return;
    const r = await fetch("/api/v1/auth/sessions", { method: "DELETE" });
    if (r.ok) {
      setSessionMsg("All sessions revoked. Redirecting...");
      window.location.assign("/login");
    }
  }

  async function markAllRead() {
    const r = await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    if (r.ok) {
      const now = new Date().toISOString();
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || now })));
    }
  }

  async function savePreferences(e: FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preferences: {
          emailEnabled: prefs.emailEnabled,
          whatsappEnabled: prefs.whatsappEnabled,
          smsEnabled: prefs.smsEnabled,
          savedSearchFrequency: prefs.savedSearchFrequency,
        },
      }),
    });
    setPrefMsg(r.ok ? "Notification preferences saved." : "Unable to update preferences.");
  }

  async function requestDeleteAccount() {
    if (!window.confirm("Request permanent account deletion? A 30-day DPDP grace period applies and you will be signed out immediately.")) {
      return;
    }
    const r = await fetch("/api/v1/profile/delete", { method: "POST" });
    const j = await r.json();
    if (r.ok) {
      setPrivacyMsg(j.message);
      window.location.assign("/");
    } else {
      setPrivacyMsg(j.message || "Request failed.");
    }
  }

  return (
    <>
      <section id="notifications" className="dashboard-section">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h2>Notifications ({notifications.filter((n) => !n.readAt).length} unread)</h2>
          {notifications.length > 0 && (
            <button type="button" className="small-button" onClick={markAllRead}>
              Mark all read
            </button>
          )}
        </div>
        {notifications.length ? (
          <div style={{ display: "grid", gap: 10, marginBottom: 20 }}>
            {notifications.slice(0, 12).map((n) => (
              <div
                key={n.id}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid var(--line)",
                  background: n.readAt ? "#fff" : "#f2f6fc",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong>{n.title}</strong>
                  <small style={{ color: "var(--muted)" }}>{new Date(n.createdAt).toLocaleString("en-IN")}</small>
                </div>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--muted)" }}>{n.body}</p>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--muted)", marginBottom: 18 }}>No notifications yet.</p>
        )}

        <form onSubmit={savePreferences} className="dashboard-form" style={{ margin: 0 }}>
          <h3>Notification channels & digest</h3>
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginBottom: 12 }}>
            <label className="checkbox-label" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={prefs.emailEnabled}
                onChange={(e) => setPrefs((p) => ({ ...p, emailEnabled: e.target.checked }))}
              />
              Email alerts
            </label>
            <label className="checkbox-label" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={prefs.whatsappEnabled}
                onChange={(e) => setPrefs((p) => ({ ...p, whatsappEnabled: e.target.checked }))}
              />
              WhatsApp Business alerts
            </label>
            <label className="checkbox-label" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={prefs.smsEnabled}
                onChange={(e) => setPrefs((p) => ({ ...p, smsEnabled: e.target.checked }))}
              />
              SMS alerts
            </label>
          </div>
          <label style={{ maxWidth: 260 }}>
            Saved search digest frequency
            <select
              value={prefs.savedSearchFrequency}
              onChange={(e) =>
                setPrefs((p) => ({ ...p, savedSearchFrequency: e.target.value as NotificationPreference["savedSearchFrequency"] }))
              }
            >
              <option value="instant">Instant</option>
              <option value="daily">Daily digest</option>
              <option value="weekly">Weekly digest</option>
              <option value="off">Off</option>
            </select>
          </label>
          <button type="submit" className="small-button">
            Save preferences
          </button>
          {prefMsg && <p role="status">{prefMsg}</p>}
        </form>
      </section>

      <section id="profile" className="dashboard-section">
        <form className="dashboard-form" onSubmit={saveProfile} style={{ margin: 0 }}>
          <h2>Profile & contact details</h2>
          <div className="dashboard-grid">
            <label>
              Full name
              <input name="name" defaultValue={name} required />
            </label>
            <label>
              Mobile number
              <input name="phone" defaultValue={phone} required />
            </label>
            <label>
              Preferred city
              <select name="city" defaultValue={city || "Gurugram"}>
                <option value="Gurugram">Gurugram</option>
                <option value="Delhi">Delhi</option>
                <option value="Noida">Noida</option>
              </select>
            </label>
          </div>
          <button className="small-button" type="submit">
            Save profile
          </button>
          {profileMsg && <p role="status">{profileMsg}</p>}
        </form>

        <div style={{ marginTop: 24 }}>
          <h3>Active sessions ({sessions.length})</h3>
          {sessions.length > 0 && (
            <div style={{ display: "grid", gap: 8, marginBottom: 12 }}>
              {sessions.map((s) => (
                <div key={s.id} style={{ padding: 10, border: "1px solid var(--line)", borderRadius: 8, fontSize: 13 }}>
                  <strong>{s.current ? "Current session" : "Other device"}</strong> · {s.scope.toUpperCase()} · {s.ipAddress}
                  <div style={{ color: "var(--muted)", fontSize: 12 }}>
                    {s.userAgent} · Expires {new Date(s.expiresAt).toLocaleDateString("en-IN")}
                  </div>
                </div>
              ))}
            </div>
          )}
          <button type="button" className="small-button" onClick={signOutEverywhere}>
            Sign out everywhere
          </button>
          {sessionMsg && <p role="status">{sessionMsg}</p>}
        </div>

        <div style={{ marginTop: 24, paddingTop: 18, borderTop: "1px solid var(--line)" }}>
          <h3>Privacy & DPDP Data Controls</h3>
          <p style={{ color: "var(--muted)", fontSize: 13 }}>
            Download a copy of your personal data or request account deletion (30-day grace period).
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 10 }}>
            <a className="small-button" href="/api/v1/profile/export">
              Download personal data (JSON)
            </a>
            <button
              type="button"
              className="small-button"
              style={{ borderColor: "#9e302c", color: "#9e302c" }}
              onClick={requestDeleteAccount}
            >
              Delete account (30-day grace)
            </button>
          </div>
          {privacyMsg && <p role="status">{privacyMsg}</p>}
        </div>
      </section>
    </>
  );
}
