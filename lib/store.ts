import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { createSupabaseAdminClient } from "./supabase/admin";

export type Role = "buyer" | "lister" | "member" | "admin";
export type AdminSubRole = "super_admin" | "moderator" | "client_advisor" | "content_editor";
export type ListingStatus = "DRAFT" | "IN_REVIEW" | "LIVE" | "CHANGES_REQUESTED" | "REJECTED" | "SOLD" | "WITHDRAWN";

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  city?: string;
  sellerType?: "agent" | "owner";
  roles: Role[];
  adminSubRole?: AdminSubRole;
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
  suspended: boolean;
  verified: boolean;
  emailVerifiedAt?: string;
  phoneVerifiedAt?: string;
  deletionRequestedAt?: string;
  deleteAfter?: string;
  deletedAt?: string;
  createdAt: string;
};

export type Listing = {
  approvedAt?: string;
  deletedAt?: string;
  id: string;
  ownerId: string;
  slug: string;
  latitude?: number;
  longitude?: number;
  title: string;
  description: string;
  propertyType: "villa" | "penthouse" | "apartment" | "floor" | "plot";
  city: string;
  locality: string;
  address: string;
  price: number;
  priceOnRequest: boolean;
  privateListing: boolean;
  privateConsent?: boolean;
  bedrooms: number;
  bathrooms: number;
  configuration?: string;
  carpetArea: number;
  superArea: number;
  furnishing?: string;
  amenities: string[];
  possessionStatus: string;
  reraId: string;
  noReraReason?: string;
  status: ListingStatus;
  adminFeedback: string;
  rejectionReason: string;
  images: string[];
  floorPlans: string[];
  videos: string[];
  viewCount?: number;
  createdAt: string;
  updatedAt: string;
};

export type ListingStatusHistoryItem = {
  id: string;
  listingId: string;
  actorId: string;
  oldStatus: ListingStatus | null;
  newStatus: ListingStatus;
  reason: string;
  createdAt: string;
};

export type NotificationItem = {
  id: string;
  userId: string;
  channel: "in_app" | "email" | "whatsapp" | "sms";
  eventType: string;
  title: string;
  body: string;
  link?: string;
  deliveryStatus: "pending" | "sent" | "failed" | "skipped_mock";
  readAt: string | null;
  createdAt: string;
};

export type NotificationPreference = {
  userId: string;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  smsEnabled: boolean;
  savedSearchFrequency: "instant" | "daily" | "weekly" | "off";
  updatedAt: string;
};

export type MembershipRecord = {
  id: string;
  userId: string;
  tier: string;
  status: string;
  budget?: string;
  cities?: string[];
  purpose?: string;
  timeline?: string;
  referralSource?: string;
  paymentLinkUrl?: string;
  paymentReference?: string;
  relationshipManagerId?: string;
  reviewNotes?: string;
  renewalDate: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type SessionRecord = {
  id?: string;
  token: string;
  userId: string;
  scope?: "app" | "admin";
  twoFactorVerified?: boolean;
  userAgent?: string;
  ipAddress?: string;
  createdAt?: string;
  expiresAt: string;
};

export type Community = {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string;
  coverImage?: string;
  privateNotes: string;
  createdAt: string;
  updatedAt: string;
};

export type CommunityMember = {
  id: string;
  communityId: string;
  buyerId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reason?: string;
  createdAt: string;
  updatedAt: string;
};

export type Store = {
  pendingSignups?: Array<{
    email: string;
    name: string;
    phone: string;
    passwordHash: string;
    role: Role;
    city?: string;
    sellerType?: "agent" | "owner";
    codeHash: string;
    expiresAt: number;
    sentAt: number;
    attempts: number;
    sends: number;
    windowStart: number;
  }>;
  otpChallenges?: Array<{
    id: string;
    identifier: string;
    channel: "email" | "sms";
    purpose: "login" | "phone_verify";
    codeHash: string;
    attempts: number;
    expiresAt: number;
    createdAt: string;
  }>;
  passwordResets?: Array<{
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: number;
    usedAt: string | null;
    createdAt: string;
  }>;
  media?: Array<{ id: string; ownerId: string; type: string; name: string; purpose?: "listing" | "verification" }>;
  users: User[];
  listings: Listing[];
  listingStatusHistory?: ListingStatusHistoryItem[];
  enquiries: Array<{
    id: string;
    listingId: string;
    buyerId: string | null;
    name: string;
    phone: string;
    email: string;
    message: string;
    budget?: string;
    timeline?: string;
    status: string;
    advisorId?: string;
    replyNote?: string;
    utmSource?: string;
    source: string;
    firstResponseAt?: string;
    createdAt: string;
  }>;
  viewings: Array<{
    id: string;
    listingId: string;
    buyerId: string | null;
    name: string;
    phone: string;
    viewingType?: "in_person" | "video";
    preferredAt?: string;
    details: string;
    status: string;
    advisorId?: string;
    cancelReason?: string;
    createdAt: string;
    updatedAt?: string;
  }>;
  savedHomes: Array<{ userId: string; listingId: string; createdAt?: string }>;
  savedSearches: Array<{ id: string; userId: string; name?: string; query: string; frequency: string; createdAt?: string }>;
  verifications: Array<{
    id: string;
    userId: string;
    kind: "owner" | "broker";
    reraId: string;
    documents: string[];
    status: "PENDING" | "APPROVED" | "REJECTED";
    reason: string;
    reviewedBy?: string;
    reviewedAt?: string;
    createdAt?: string;
  }>;
  memberships: MembershipRecord[];
  communities?: Community[];
  communityMembers?: CommunityMember[];
  privateAccess?: Array<{ id: string; membershipId: string; userId: string; listingId: string; status: "granted" | "revoked"; createdAt: string }>;
  events?: Array<{ id: string; title: string; date: string; location: string; description: string }>;
  rsvps?: Array<{ id: string; eventId: string; userId: string; response: "attending" | "declined"; createdAt: string }>;
  launchBriefs?: Array<{ id: string; title: string; summary: string; city: string; tag: string; publishedAt: string }>;
  notifications?: NotificationItem[];
  notificationPreferences?: NotificationPreference[];
  consents?: Array<{ id: string; userId: string; consentType: string; version: string; agreed: boolean; createdAt: string }>;
  sessions: SessionRecord[];
  auditLog: Array<{ id: string; actorId: string; action: string; targetType: string; targetId: string; details: string; createdAt: string }>;
  platformSettings?: {
    minPriceInr: number;
    minListingPhotos: number;
    slaResponseHours: number;
    launchCities: string[];
    maintenanceMode: boolean;
  };
};

const dataDir = path.join(process.cwd(), ".data");
const dataFile = path.join(dataDir, "store.json");
const applicationStateTable = "good_realty_app_state";
const applicationStateId = "primary";
const remoteVersions = new WeakMap<Store, number>();

function usesSupabaseStore() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
}

function getSupabaseStoreClient() {
  const client = createSupabaseAdminClient();
  if (!client) {
    throw new Error("Production data storage requires SUPABASE_URL and SUPABASE_SECRET_KEY.");
  }
  return client;
}

const CURATED_GALLERY = [
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=85",
];

function seed(): Store {
  const now = new Date().toISOString();
  const adminPassword = bcrypt.hashSync("GoodRealty@2026", 12);
  const seedSellerPassword = bcrypt.hashSync("Seller@2026", 12);
  const seedBuyerPassword = bcrypt.hashSync("Buyer@2026", 12);
  const seedMemberPassword = bcrypt.hashSync("Member@2026", 12);

  const listings: Listing[] = [
    {
      id: "listing-courtyard",
      ownerId: "seller-demo",
      slug: "courtyard-house",
      title: "The Courtyard House",
      description:
        "A thoughtfully planned independent home with generous rooms, landscaped outdoor space, triple-height central courtyard and a calm sense of privacy in Sector 42.",
      propertyType: "villa",
      city: "Gurugram",
      locality: "Sector 42",
      address: "Plot 18, Sector 42, Gurugram, Haryana",
      latitude: 28.4595,
      longitude: 77.0947,
      price: 128000000,
      priceOnRequest: false,
      privateListing: false,
      privateConsent: false,
      bedrooms: 5,
      bathrooms: 5,
      configuration: "5 BHK + Staff + Study",
      carpetArea: 5200,
      superArea: 6100,
      furnishing: "Semi-furnished",
      amenities: ["Landscaped garden", "Lap pool", "Private parking", "Staff quarters", "Home automation"],
      possessionStatus: "Ready to move",
      reraId: "RERA-HR-42-001",
      noReraReason: "",
      status: "LIVE",
      approvedAt: now,
      adminFeedback: "",
      rejectionReason: "",
      images: CURATED_GALLERY,
      floorPlans: ["https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=85"],
      videos: [],
      viewCount: 142,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "listing-penthouse",
      ownerId: "seller-demo",
      slug: "golf-course-penthouse",
      title: "A quieter kind of penthouse",
      description:
        "An elevated residence with expansive living areas, private wrap-around terraces, private lift lobby and uninterrupted views across Golf Course Road.",
      propertyType: "penthouse",
      city: "Gurugram",
      locality: "Golf Course Road",
      address: "The Verandas, Golf Course Road, Gurugram, Haryana",
      latitude: 28.4422,
      longitude: 77.1004,
      price: 96000000,
      priceOnRequest: false,
      privateListing: false,
      privateConsent: false,
      bedrooms: 4,
      bathrooms: 4,
      configuration: "4 BHK + Sky Terrace",
      carpetArea: 3180,
      superArea: 3800,
      furnishing: "Fully furnished",
      amenities: ["Private terrace", "Concierge", "Private lift", "Residents gym", "Temperature-controlled pool"],
      possessionStatus: "Ready to move",
      reraId: "RERA-HR-42-002",
      noReraReason: "",
      status: "LIVE",
      approvedAt: now,
      adminFeedback: "",
      rejectionReason: "",
      images: [...CURATED_GALLERY.slice(1), CURATED_GALLERY[0]],
      floorPlans: ["https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=85"],
      videos: [],
      viewCount: 98,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "listing-noida",
      ownerId: "seller-demo",
      slug: "sector-105-villa",
      title: "Light, space and a garden",
      description:
        "A serene independent villa with sunlit family spaces, teak millwork and a mature private garden in a quiet, tree-lined Noida sector.",
      propertyType: "villa",
      city: "Noida",
      locality: "Sector 105",
      address: "Block B, Sector 105, Noida, Uttar Pradesh",
      latitude: 28.5326,
      longitude: 77.3679,
      price: 84000000,
      priceOnRequest: false,
      privateListing: false,
      privateConsent: false,
      bedrooms: 4,
      bathrooms: 4,
      configuration: "4 BHK + Lounge",
      carpetArea: 4450,
      superArea: 5100,
      furnishing: "Semi-furnished",
      amenities: ["Private garden", "4-car parking", "24x7 security", "Solar backup"],
      possessionStatus: "Ready to move",
      reraId: "RERA-UP-105-003",
      noReraReason: "",
      status: "LIVE",
      approvedAt: now,
      adminFeedback: "",
      rejectionReason: "",
      images: [...CURATED_GALLERY.slice(2), ...CURATED_GALLERY.slice(0, 2)],
      floorPlans: ["https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=85"],
      videos: [],
      viewCount: 74,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "listing-vasant-vihar",
      ownerId: "seller-demo",
      slug: "vasant-vihar-corner-floor",
      title: "South-facing park residence",
      description:
        "A newly constructed triplex builder floor overlooking a manicured neighbourhood park in Vasant Vihar, featuring Italian marble flooring and private basement lounge.",
      propertyType: "floor",
      city: "Delhi",
      locality: "Vasant Vihar",
      address: "C-Block, Vasant Vihar, New Delhi",
      latitude: 28.5603,
      longitude: 77.1617,
      price: 165000000,
      priceOnRequest: false,
      privateListing: false,
      privateConsent: false,
      bedrooms: 4,
      bathrooms: 5,
      configuration: "4 BHK + Basement Lounge",
      carpetArea: 4100,
      superArea: 4850,
      furnishing: "Unfurnished",
      amenities: ["Private lift", "Park facing", "Basement lounge", "Stilt parking"],
      possessionStatus: "Ready to move",
      reraId: "",
      noReraReason: "Completed single-plot freehold residential redevelopment exempted under Delhi RERA norms.",
      status: "LIVE",
      approvedAt: now,
      adminFeedback: "",
      rejectionReason: "",
      images: [...CURATED_GALLERY.slice(3), ...CURATED_GALLERY.slice(0, 3)],
      floorPlans: ["https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=85"],
      videos: [],
      viewCount: 63,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "listing-amrita-private",
      ownerId: "seller-demo",
      slug: "lutyens-garden-bungalow",
      title: "Lutyens-fringe heritage bungalow",
      description:
        "An off-market freehold bungalow on an expansive landscaped plot with mature trees, private pavilion and discreet dual-street frontage.",
      propertyType: "villa",
      city: "Delhi",
      locality: "Jor Bagh",
      address: "Block 4, Jor Bagh, New Delhi (Masked to public)",
      latitude: 28.5878,
      longitude: 77.2156,
      price: 520000000,
      priceOnRequest: true,
      privateListing: true,
      privateConsent: true,
      bedrooms: 6,
      bathrooms: 7,
      configuration: "6 BHK + Guest Pavilion",
      carpetArea: 9200,
      superArea: 11500,
      furnishing: "Semi-furnished",
      amenities: ["Heritage lawns", "Guest house", "Security lodge", "Private driveway"],
      possessionStatus: "Ready to move",
      reraId: "",
      noReraReason: "Existing freehold heritage residence built prior to RERA commencement.",
      status: "LIVE",
      approvedAt: now,
      adminFeedback: "",
      rejectionReason: "",
      images: [...CURATED_GALLERY.slice(4), ...CURATED_GALLERY.slice(0, 4)],
      floorPlans: ["https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=85"],
      videos: [],
      viewCount: 19,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    users: [
      {
        id: "admin-demo",
        name: "Good Realty Admin",
        email: "9461616418",
        phone: "9461616418",
        passwordHash: bcrypt.hashSync("12344321", 12),
        roles: ["admin"],
        adminSubRole: "super_admin",
        twoFactorEnabled: true,
        twoFactorSecret: "JBSWY3DPEHPK3PXP",
        suspended: false,
        verified: true,
        createdAt: now,
      },
      {
        id: "admin-lead",
        name: "Ananya Kapoor",
        email: "admin@goodrealty.in",
        phone: "9999999990",
        passwordHash: adminPassword,
        roles: ["admin"],
        adminSubRole: "super_admin",
        twoFactorEnabled: true,
        twoFactorSecret: "JBSWY3DPEHPK3PXP",
        suspended: false,
        verified: true,
        createdAt: now,
      },
      {
        id: "seller-demo",
        name: "Aarav Mehra",
        email: "seller@goodrealty.in",
        phone: "9888888888",
        passwordHash: seedSellerPassword,
        city: "Gurugram",
        sellerType: "agent",
        roles: ["lister"],
        suspended: false,
        verified: true,
        createdAt: now,
      },
      {
        id: "buyer-demo",
        name: "Rohan Malhotra",
        email: "buyer@goodrealty.in",
        phone: "9876543210",
        passwordHash: seedBuyerPassword,
        city: "Delhi",
        roles: ["buyer"],
        suspended: false,
        verified: true,
        createdAt: now,
      },
      {
        id: "member-demo",
        name: "Meera Singhania",
        email: "member@goodrealty.in",
        phone: "9811112222",
        passwordHash: seedMemberPassword,
        city: "Delhi",
        roles: ["buyer", "member"],
        suspended: false,
        verified: true,
        createdAt: now,
      },
    ],
    listings,
    listingStatusHistory: [],
    enquiries: [],
    viewings: [],
    savedHomes: [],
    savedSearches: [],
    verifications: [
      {
        id: "verify-demo",
        userId: "seller-demo",
        kind: "broker",
        reraId: "RERA-HR-42-001",
        documents: ["demo-verification.pdf"],
        status: "APPROVED",
        reason: "Verified RERA registration",
        createdAt: now,
      },
    ],
    memberships: [
      {
        id: "membership-demo",
        userId: "member-demo",
        tier: "Founding Circle",
        status: "ACTIVE",
        budget: "₹25–50 Cr+",
        cities: ["Delhi", "Gurugram"],
        purpose: "Primary residence acquisition",
        timeline: "3-6 months",
        relationshipManagerId: "admin-lead",
        paymentReference: "PAY-DEMO-001",
        renewalDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        createdAt: now,
        updatedAt: now,
      },
    ],
    privateAccess: [
      {
        id: "pa-demo-1",
        membershipId: "membership-demo",
        userId: "member-demo",
        listingId: "listing-amrita-private",
        status: "granted",
        createdAt: now,
      },
    ],
    events: [
      {
        id: "evt-1",
        title: "Private Preview: Lutyens-fringe & Jor Bagh Collection",
        date: "2027-01-18T17:30:00+05:30",
        location: "Jor Bagh, New Delhi (Address shared on RSVP)",
        description: "An intimate architectural walkthrough and architectural supper for Private Circle members.",
      },
      {
        id: "evt-2",
        title: "NCR Prime Residential Briefing — Q1 2027",
        date: "2027-02-05T18:00:00+05:30",
        location: "The Lodhi, New Delhi",
        description: "Market outlook across Golf Course Road, Vasant Vihar and Noida expressway villas.",
      },
    ],
    rsvps: [],
    launchBriefs: [
      {
        id: "brief-1",
        title: "Camellias & Magnolias Secondary Inventory Note",
        summary: "Curated availability of bare-shell and fitted residences on Golf Course Road starting ₹38 Cr.",
        city: "Gurugram",
        tag: "Deal Note",
        publishedAt: now,
      },
      {
        id: "brief-2",
        title: "South Delhi Independent Plots — Spring Allocation",
        summary: "Three off-market 800+ sq yd freehold corner plots in Jor Bagh and Shanti Niketan.",
        city: "Delhi",
        tag: "Launch Brief",
        publishedAt: now,
      },
    ],
    notifications: [],
    notificationPreferences: [],
    consents: [],
    sessions: [],
    auditLog: [],
    otpChallenges: [],
    passwordResets: [],
    platformSettings: {
      minPriceInr: 50000000,
      minListingPhotos: 8,
      slaResponseHours: 2,
      launchCities: ["Gurugram", "Delhi", "Noida"],
      maintenanceMode: false,
    },
  };
}

function emptyStore(): Store {
  return {
    pendingSignups: [],
    otpChallenges: [],
    passwordResets: [],
    media: [],
    users: [],
    listings: [],
    listingStatusHistory: [],
    enquiries: [],
    viewings: [],
    savedHomes: [],
    savedSearches: [],
    verifications: [],
    memberships: [],
    communities: [],
    communityMembers: [],
    privateAccess: [],
    events: [],
    rsvps: [],
    launchBriefs: [],
    notifications: [],
    notificationPreferences: [],
    consents: [],
    sessions: [],
    auditLog: [],
    platformSettings: {
      minPriceInr: 50000000,
      minListingPhotos: 8,
      slaResponseHours: 2,
      launchCities: ["Gurugram", "Delhi", "Noida"],
      maintenanceMode: false,
    },
  };
}

function hydrateStore(raw: Store, restoreDemoData: boolean): Store {
  const defaults = restoreDemoData ? seed() : emptyStore();
  raw.pendingSignups ??= [];
  raw.media ??= [];
  raw.users ??= defaults.users;
  raw.listings ??= defaults.listings;
  raw.enquiries ??= [];
  raw.viewings ??= [];
  raw.savedHomes ??= [];
  raw.savedSearches ??= [];
  raw.verifications ??= defaults.verifications;
  raw.memberships ??= defaults.memberships;
  raw.sessions ??= [];
  raw.auditLog ??= [];
  raw.listingStatusHistory ??= [];
  raw.communities ??= [];
  raw.communityMembers ??= [];
  raw.privateAccess ??= [];
  raw.events ??= defaults.events;
  raw.rsvps ??= [];
  raw.launchBriefs ??= defaults.launchBriefs;
  raw.notifications ??= [];
  raw.notificationPreferences ??= [];
  raw.consents ??= [];
  raw.otpChallenges ??= [];
  raw.passwordResets ??= [];
  raw.platformSettings ??= defaults.platformSettings;

  // Ensure seeded admin/demo accounts remain normalized without overwriting user edits
  for (const l of raw.listings) {
    if (l.status !== "DRAFT" && !l.reraId?.trim() && (!l.noReraReason || l.noReraReason.trim().length < 10)) {
      l.noReraReason = "Legacy freehold residential property (RERA exempt).";
    }
  }
  if (restoreDemoData) {
    for (const u of raw.users) {
      if (u.roles.includes("admin") && !u.twoFactorSecret) {
        u.twoFactorEnabled = true;
        u.twoFactorSecret = "JBSWY3DPEHPK3PXP";
        u.adminSubRole ??= "super_admin";
      }
    }
    for (const seedUser of defaults.users) {
      if (!raw.users.some((u) => u.id === seedUser.id)) {
        raw.users.push(seedUser);
      }
    }
    for (const seedListing of defaults.listings) {
      if (!raw.listings.some((l) => l.id === seedListing.id)) {
        raw.listings.push(seedListing);
      }
    }
    for (const seedMembership of defaults.memberships) {
      if (!raw.memberships.some((m) => m.id === seedMembership.id)) {
        raw.memberships.push(seedMembership);
      }
    }
    for (const seedAccess of defaults.privateAccess ?? []) {
      if (!raw.privateAccess.some((pa) => pa.id === seedAccess.id)) {
        raw.privateAccess.push(seedAccess);
      }
    }
  }
  return raw;
}

function isStore(value: unknown): value is Store {
  if (typeof value !== "object" || value === null) return false;
  const state = value as Record<string, unknown>;
  return (
    Array.isArray(state.users) &&
    Array.isArray(state.listings) &&
    Array.isArray(state.enquiries) &&
    Array.isArray(state.viewings) &&
    Array.isArray(state.savedHomes) &&
    Array.isArray(state.savedSearches) &&
    Array.isArray(state.verifications) &&
    Array.isArray(state.memberships) &&
    Array.isArray(state.sessions) &&
    Array.isArray(state.auditLog)
  );
}

export async function readStore(): Promise<Store> {
  if (usesSupabaseStore()) {
    const client = getSupabaseStoreClient();
    const { data, error } = await client
      .from(applicationStateTable)
      .select("state, version")
      .eq("id", applicationStateId)
      .maybeSingle();
    if (error) {
      throw new Error(`Failed to read application state from Supabase: ${error.message}`);
    }
    if (!data) {
      throw new Error(
        "Application state is not initialized in Supabase. Apply the storage migration and import the local store before deploying."
      );
    }
    if (!isStore(data.state)) {
      throw new Error("The Supabase application state row is missing required data.");
    }
    const version = Number(data.version);
    if (!Number.isSafeInteger(version) || version < 1) {
      throw new Error("The Supabase application state row has an invalid version.");
    }
    const store = hydrateStore(data.state, false);
    remoteVersions.set(store, version);
    return store;
  }

  if (!fs.existsSync(dataFile)) {
    const initial = seed();
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(initial, null, 2));
    return initial;
  }
  const parsed = JSON.parse(fs.readFileSync(dataFile, "utf8")) as Store;
  return hydrateStore(parsed, true);
}

export function enforceListingDbConstraints(store: Store, listing: Listing) {
  if (!Number.isSafeInteger(listing.price) || listing.price < 50000000) {
    throw new Error("DB_CONSTRAINT_PRICE_FLOOR: Property price must be at least ₹5 Crore (50,000,000 INR).");
  }
  if (!store.users.some((u) => u.id === listing.ownerId && !u.deletedAt)) {
    throw new Error("DB_CONSTRAINT_OWNER: Property must reference a valid owner.");
  }
  if (!["Gurugram", "Delhi", "Noida"].includes(listing.city)) {
    throw new Error("DB_CONSTRAINT_CITY: City must be Gurugram, Delhi, or Noida.");
  }
  if (listing.privateListing && listing.status !== "DRAFT" && !listing.privateConsent) {
    throw new Error("DB_CONSTRAINT_PRIVATE_CONSENT: Private listings require explicit seller consent.");
  }
  if (listing.status !== "DRAFT" && !listing.reraId?.trim() && (!listing.noReraReason || listing.noReraReason.trim().length < 10)) {
    throw new Error("DB_CONSTRAINT_RERA: RERA ID or an explanation (min 10 chars) is required.");
  }
  const duplicateSlug = store.listings.some((other) => other.id !== listing.id && other.slug === listing.slug);
  if (duplicateSlug) {
    throw new Error("DB_CONSTRAINT_SLUG_UNIQUE: Listing slug must be unique.");
  }
}

export function appendAuditLog(
  store: Store,
  entry: { actorId: string; action: string; targetType: string; targetId: string; details: string }
) {
  store.auditLog.push({
    id: crypto.randomUUID(),
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    details: entry.details,
    createdAt: new Date().toISOString(),
  });
}

export function recordListingStatusHistory(
  store: Store,
  entry: { listingId: string; actorId: string; oldStatus: ListingStatus | null; newStatus: ListingStatus; reason: string }
) {
  store.listingStatusHistory ??= [];
  store.listingStatusHistory.push({
    id: uid("hist"),
    listingId: entry.listingId,
    actorId: entry.actorId,
    oldStatus: entry.oldStatus,
    newStatus: entry.newStatus,
    reason: entry.reason,
    createdAt: new Date().toISOString(),
  });
}

export async function writeStore(store: Store): Promise<void> {
  for (const listing of store.listings) {
    if (!listing.deletedAt) {
      enforceListingDbConstraints(store, listing);
    }
  }

  if (usesSupabaseStore()) {
    const expectedVersion = remoteVersions.get(store);
    if (expectedVersion === undefined) {
      throw new Error("Cannot persist application state without first reading it from Supabase.");
    }
    const { data, error } = await getSupabaseStoreClient()
      .from(applicationStateTable)
      .update({
        state: store,
        version: expectedVersion + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", applicationStateId)
      .eq("version", expectedVersion)
      .select("version")
      .maybeSingle();
    if (error) {
      throw new Error(`Failed to write application state to Supabase: ${error.message}`);
    }
    if (!data) {
      throw new Error("Application state changed during this request. Retry the operation.");
    }
    remoteVersions.set(store, expectedVersion + 1);
    return;
  }

  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(store, null, 2));
}

export function uid(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}
