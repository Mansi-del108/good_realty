import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const BASE = process.env.TEST_BASE_URL || "http://localhost:3001";

function totp(secret) {
  const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0, val = 0, out = [];
  for (const c of secret) {
    val = (val << 5) | alpha.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)));
  const h = crypto.createHmac("sha1", Buffer.from(out)).update(buf).digest();
  const o = h[h.length - 1] & 15;
  const code = ((h[o] & 127) << 24) | ((h[o + 1] & 255) << 16) | ((h[o + 2] & 255) << 8) | (h[o + 3] & 255);
  return String(code % 1000000).padStart(6, "0");
}

async function login(email, password) {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const cookie = res.headers.get("set-cookie")?.split(";")[0] || "";
  return { res, cookie, json: await res.json().catch(() => ({})) };
}

async function adminLogin() {
  const res = await fetch(`${BASE}/api/v1/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "admin@goodrealty.in", password: "GoodRealty@2026", totpCode: totp("JBSWY3DPEHPK3PXP") }),
  });
  const cookie = res.headers.get("set-cookie")?.split(";")[0] || "";
  return { res, cookie, json: await res.json().catch(() => ({})) };
}

test("E2E 14-Scenario Good Realty Workflow Suite", async () => {
  // TEST 1 & 2 & 14: Buyer & Owner login + session persistence (/auth/me)
  const buyer = await login("buyer@goodrealty.in", "Buyer@2026");
  assert.equal(buyer.res.status, 200, "TEST 1: Buyer login succeeds");
  assert.ok(buyer.cookie.includes("good_realty_session"), "TEST 1: Buyer cookie issued");

  const buyerMe = await fetch(`${BASE}/api/v1/auth/me`, { headers: { Cookie: buyer.cookie } });
  assert.equal(buyerMe.status, 200, "TEST 14: Buyer session persists");
  const buyerMeJson = await buyerMe.json();
  assert.ok(buyerMeJson.data.roles.includes("buyer"));

  const owner = await login("seller@goodrealty.in", "Seller@2026");
  assert.equal(owner.res.status, 200, "TEST 2: Owner login succeeds");
  const ownerMe = await fetch(`${BASE}/api/v1/auth/me`, { headers: { Cookie: owner.cookie } });
  assert.equal(ownerMe.status, 200, "TEST 14: Owner session persists");

  // TEST 3: Incorrect password must fail
  const badLogin = await login("buyer@goodrealty.in", "WrongPassword123!");
  assert.equal(badLogin.res.status, 401, "TEST 3: Incorrect password rejected");

  // TEST 12: Normal buyer cannot access Admin APIs
  const buyerAdminStats = await fetch(`${BASE}/api/v1/admin/stats`, { headers: { Cookie: buyer.cookie } });
  assert.equal(buyerAdminStats.status, 403, "TEST 12: Buyer blocked from admin stats");

  // TEST 4: Owner submits property -> IN_REVIEW (PENDING) -> hidden from public
  const imgs = Array.from({ length: 8 }, (_, i) => `https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?v=${i}`);
  const createProp = await fetch(`${BASE}/api/v1/listings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: owner.cookie },
    body: JSON.stringify({
      title: `E2E Test Villa ${Date.now()}`,
      description: "A verified luxury residence created during end-to-end automated workflow testing.",
      propertyType: "villa",
      city: "Gurugram",
      locality: "Sector 42",
      address: "Plot 99, Sector 42, Gurugram",
      price: 75000000,
      bedrooms: 4,
      bathrooms: 4,
      carpetArea: 4000,
      superArea: 4600,
      possessionStatus: "Ready to move",
      reraId: "RERA-HR-E2E-001",
      images: imgs,
      floorPlans: ["https://images.unsplash.com/photo-1503387762-592deb58ef4e"],
    }),
  });
  assert.equal(createProp.status, 201, "TEST 4: Owner creates draft listing");
  const propId = (await createProp.json()).data.id;

  const submitProp = await fetch(`${BASE}/api/v1/listings/${propId}/submit`, {
    method: "POST",
    headers: { Cookie: owner.cookie },
  });
  assert.equal(submitProp.status, 200, "TEST 4: Owner submits listing for review");

  // TEST 13: Unauthorized user cannot approve a property
  const unauthApprove = await fetch(`${BASE}/api/v1/admin/listings/${propId}/decision`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: buyer.cookie },
    body: JSON.stringify({ decision: "APPROVE" }),
  });
  assert.equal(unauthApprove.status, 403, "TEST 13: Buyer cannot approve property");

  // TEST 5: Admin approves property -> becomes LIVE & public
  const admin = await adminLogin();
  assert.equal(admin.res.status, 200, "Admin 2FA login succeeds");
  const approveProp = await fetch(`${BASE}/api/v1/admin/listings/${propId}/decision`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: admin.cookie },
    body: JSON.stringify({ decision: "APPROVE" }),
  });
  assert.equal(approveProp.status, 200, "TEST 5: Admin approves property");

  const pubList = await fetch(`${BASE}/api/v1/listings?pageSize=50`);
  const pubJson = await pubList.json();
  assert.ok(pubJson.data.some((l) => l.id === propId), "TEST 5: Approved property is publicly visible");

  // TEST 6: Admin rejects a second property -> stays hidden, owner sees reason
  const createProp2 = await fetch(`${BASE}/api/v1/listings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: owner.cookie },
    body: JSON.stringify({
      title: `E2E Rejected Villa ${Date.now()}`,
      description: "A second residence used to verify admin rejection and owner feedback visibility.",
      propertyType: "villa",
      city: "Noida",
      locality: "Sector 105",
      address: "Plot 12, Sector 105, Noida",
      price: 65000000,
      bedrooms: 4,
      bathrooms: 4,
      carpetArea: 3800,
      superArea: 4200,
      possessionStatus: "Ready to move",
      reraId: "RERA-UP-E2E-002",
      images: imgs,
      floorPlans: ["https://images.unsplash.com/photo-1503387762-592deb58ef4e"],
    }),
  });
  const prop2Id = (await createProp2.json()).data.id;
  await fetch(`${BASE}/api/v1/listings/${prop2Id}/submit`, { method: "POST", headers: { Cookie: owner.cookie } });
  const rejectProp = await fetch(`${BASE}/api/v1/admin/listings/${prop2Id}/decision`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: admin.cookie },
    body: JSON.stringify({ decision: "REJECT", reason: "Blurry exterior photographs" }),
  });
  assert.equal(rejectProp.status, 200, "TEST 6: Admin rejects property with reason");
  const rejectJson = await rejectProp.json();
  assert.equal(rejectJson.data.status, "REJECTED");
  assert.equal(rejectJson.data.rejectionReason, "Blurry exterior photographs");

  // TEST 7: Owner creates a community -> name visible publicly
  const createComm = await fetch(`${BASE}/api/v1/communities`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: owner.cookie },
    body: JSON.stringify({
      name: `E2E Private Circle ${Date.now()}`,
      description: "Exclusive off-market residences in Golf Course Road.",
      privateNotes: "Secret off-market mandate details for approved members only.",
    }),
  });
  assert.equal(createComm.status, 201, "TEST 7: Owner creates community");
  const commId = (await createComm.json()).data.id;

  const publicComms = await fetch(`${BASE}/api/v1/communities`);
  const publicCommsJson = await publicComms.json();
  assert.ok(publicCommsJson.data.some((c) => c.id === commId), "TEST 7: Community name visible publicly");

  // TEST 10: Buyer without approval cannot access private community content
  const deniedPrivate = await fetch(`${BASE}/api/v1/communities/${commId}`, { headers: { Cookie: buyer.cookie } });
  assert.equal(deniedPrivate.status, 403, "TEST 10: Unapproved buyer denied private community content");

  // TEST 8: Buyer requests to join -> PENDING
  const joinRes = await fetch(`${BASE}/api/v1/communities/${commId}/join`, {
    method: "POST",
    headers: { Cookie: buyer.cookie },
  });
  assert.equal(joinRes.status, 201, "TEST 8: Buyer requests to join community");
  const memberId = (await joinRes.json()).data.id;

  // TEST 11: Another user/owner cannot manage someone else's community
  const unauthorizedManage = await fetch(`${BASE}/api/v1/communities/${commId}/members/${memberId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: buyer.cookie },
    body: JSON.stringify({ action: "APPROVE" }),
  });
  assert.equal(unauthorizedManage.status, 403, "TEST 11: Non-owner cannot manage community");

  // TEST 9: Owner approves buyer -> Buyer gets private access
  const approveMember = await fetch(`${BASE}/api/v1/communities/${commId}/members/${memberId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: owner.cookie },
    body: JSON.stringify({ action: "APPROVE" }),
  });
  assert.equal(approveMember.status, 200, "TEST 9: Owner approves buyer");

  const allowedPrivate = await fetch(`${BASE}/api/v1/communities/${commId}`, { headers: { Cookie: buyer.cookie } });
  assert.equal(allowedPrivate.status, 200, "TEST 9: Approved buyer accesses private community content");
});
