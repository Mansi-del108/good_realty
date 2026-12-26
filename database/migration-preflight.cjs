const fs = require("node:fs");
const path = require("node:path");
const file = path.join(process.cwd(), ".data", "store.json");
if (!fs.existsSync(file)) { console.error("Local store not found."); process.exit(1); }
const store = JSON.parse(fs.readFileSync(file, "utf8"));
const users = new Set(store.users.map(u => u.id));
const listings = new Set(store.listings.map(l => l.id));
const issues = {};
function count(key, rows, test) { issues[key] = (rows || []).filter(test).length; }
count("listingOwnerMissing", store.listings, l => !users.has(l.ownerId));
count("listingBelowPriceFloor", store.listings, l => !Number.isSafeInteger(l.price) || l.price < 50000000);
count("duplicateListingSlugs", store.listings, (l, i, a) => a.findIndex(x => x.slug === l.slug) !== i);
count("enquiryListingMissing", store.enquiries, e => !listings.has(e.listingId));
count("viewingListingMissing", store.viewings, e => !listings.has(e.listingId));
count("savedHomeOrphan", store.savedHomes, e => !users.has(e.userId) || !listings.has(e.listingId));
count("verificationUserMissing", store.verifications, e => !users.has(e.userId));
count("membershipUserMissing", store.memberships, e => !users.has(e.userId));
console.log(JSON.stringify({ counts: { users: store.users.length, listings: store.listings.length, enquiries: store.enquiries.length, viewings: store.viewings.length }, issues }, null, 2));
if (Object.values(issues).some(Boolean)) process.exitCode = 1;
