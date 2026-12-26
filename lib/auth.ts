import "server-only";
import { cookies } from "next/headers";
import crypto from "node:crypto";
import { readStore, writeStore, uid, type User, type Role } from "./store";

export const SESSION_COOKIE = "good_realty_session";
export const ADMIN_SESSION_COOKIE = "good_realty_admin_session";

const APP_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const ADMIN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours per PRD

export async function createSession(
  userId: string,
  options?: { scope?: "app" | "admin"; twoFactorVerified?: boolean; userAgent?: string; ipAddress?: string }
) {
  const store = await readStore();
  const scope = options?.scope ?? "app";
  const ttl = scope === "admin" ? ADMIN_TTL_MS : APP_TTL_MS;
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  store.sessions.push({
    id: uid("sess"),
    token,
    userId,
    scope,
    twoFactorVerified: options?.twoFactorVerified ?? false,
    userAgent: options?.userAgent || "Unknown device",
    ipAddress: options?.ipAddress || "127.0.0.1",
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttl).toISOString(),
  });
  await writeStore(store);
  return { token, maxAgeSec: Math.floor(ttl / 1000) };
}

export async function getSessionUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const store = await readStore();
  const session = store.sessions.find(
    (item) =>
      item.token === token &&
      (item.scope === undefined || item.scope === "app") &&
      new Date(item.expiresAt).getTime() > Date.now()
  );
  if (!session) return null;
  return store.users.find((user) => user.id === session.userId && !user.suspended && !user.deletedAt) ?? null;
}

export async function getAdminSessionUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  const store = await readStore();
  const session = store.sessions.find(
    (item) =>
      item.token === token &&
      item.scope === "admin" &&
      item.twoFactorVerified === true &&
      new Date(item.expiresAt).getTime() > Date.now()
  );
  if (!session) return null;
  const user = store.users.find(
    (u) => u.id === session.userId && !u.suspended && !u.deletedAt && u.roles.includes("admin")
  );
  return user ?? null;
}

export async function requireRole(roles: Role[]) {
  if (roles.length === 1 && roles[0] === "admin") {
    return getAdminSessionUser();
  }
  const user = await getSessionUser();
  if (user && roles.some((role) => user.roles.includes(role))) {
    return user;
  }
  if (roles.includes("admin")) {
    return getAdminSessionUser();
  }
  return null;
}

export async function destroySession(scope: "app" | "admin" | "all" = "app") {
  const cookieStore = await cookies();
  const appToken = cookieStore.get(SESSION_COOKIE)?.value;
  const adminToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const store = await readStore();
  let changed = false;
  if ((scope === "app" || scope === "all") && appToken) {
    store.sessions = store.sessions.filter((session) => session.token !== appToken);
    cookieStore.delete(SESSION_COOKIE);
    changed = true;
  }
  if ((scope === "admin" || scope === "all") && adminToken) {
    store.sessions = store.sessions.filter((session) => session.token !== adminToken);
    cookieStore.delete(ADMIN_SESSION_COOKIE);
    changed = true;
  }
  if (changed) await writeStore(store);
}

export async function destroyAllUserSessions(userId: string) {
  const cookieStore = await cookies();
  const store = await readStore();
  store.sessions = store.sessions.filter((session) => session.userId !== userId);
  await writeStore(store);
  cookieStore.delete(SESSION_COOKIE);
  cookieStore.delete(ADMIN_SESSION_COOKIE);
}
