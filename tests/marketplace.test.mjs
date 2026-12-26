import test from "node:test";
import assert from "node:assert/strict";

const MIN_PRICE = 50_000_000;

function validatePriceFloor(price) {
  return Number.isSafeInteger(price) && price >= MIN_PRICE;
}

function validateSubmission({ price, images, floorPlans, reraId, noReraReason, privateListing, privateConsent }) {
  const errors = [];
  if (!validatePriceFloor(price)) errors.push("PRICE_FLOOR");
  if (!Array.isArray(images) || images.length < 8) errors.push("MIN_8_PHOTOS");
  if (!Array.isArray(floorPlans) || floorPlans.length < 1) errors.push("FLOOR_PLAN_REQUIRED");
  if (!reraId?.trim() && (!noReraReason || noReraReason.trim().length < 10)) errors.push("RERA_OR_REASON");
  if (privateListing && !privateConsent) errors.push("PRIVATE_CONSENT");
  return errors;
}

test("Price floor rejects ₹4.99 Cr and accepts ₹5.00 Cr", () => {
  assert.equal(validatePriceFloor(49_900_000), false);
  assert.equal(validatePriceFloor(0), false);
  assert.equal(validatePriceFloor(50_000_000), true);
  assert.equal(validatePriceFloor(128_000_000), true);
});

test("Submission requires 8+ photos, floor plan, RERA/reason, and private consent", () => {
  const bad = validateSubmission({
    price: 49_900_000,
    images: ["1", "2"],
    floorPlans: [],
    reraId: "",
    noReraReason: "",
    privateListing: true,
    privateConsent: false,
  });
  assert.deepEqual(bad, ["PRICE_FLOOR", "MIN_8_PHOTOS", "FLOOR_PLAN_REQUIRED", "RERA_OR_REASON", "PRIVATE_CONSENT"]);

  const good = validateSubmission({
    price: 50_000_000,
    images: Array.from({ length: 8 }, (_, i) => `https://example.com/${i}.jpg`),
    floorPlans: ["https://example.com/fp.jpg"],
    reraId: "RERA-HR-42-001",
    noReraReason: "",
    privateListing: true,
    privateConsent: true,
  });
  assert.deepEqual(good, []);
});

test("Live API security & business rules (if server is running on localhost:3000)", async (t) => {
  const base = process.env.TEST_BASE_URL || "http://localhost:3000";
  let healthOk = false;
  try {
    const h = await fetch(`${base}/api/v1/health`, { signal: AbortSignal.timeout(2500) });
    healthOk = h.ok;
  } catch {
    healthOk = false;
  }
  if (!healthOk) {
    t.skip("Local server not reachable on " + base);
    return;
  }

  // 1. Public listings never return private listings
  const pubRes = await fetch(`${base}/api/v1/listings`);
  assert.equal(pubRes.status, 200);
  const pubJson = await pubRes.json();
  assert.ok(Array.isArray(pubJson.data));
  assert.equal(
    pubJson.data.some((l) => l.privateListing === true),
    false,
    "Public API must never leak private listings"
  );

  // 2. Unauthenticated user cannot access admin or private endpoints
  const adminStats = await fetch(`${base}/api/v1/admin/stats`);
  assert.equal(adminStats.status, 403);

  const privRes = await fetch(`${base}/api/v1/private/listings`);
  assert.equal(privRes.status, 401);

  // 3. Unauthenticated user cannot create a listing
  const createRes = await fetch(`${base}/api/v1/listings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ price: 49_900_000 }),
  });
  assert.equal(createRes.status, 403);
});
