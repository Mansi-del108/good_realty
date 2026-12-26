# Good Realty — Project Status & Audit Report

**Repository:** `C:\Users\DELL\Desktop\demo-Dec`  
**Stack:** Next.js 15 App Router (TypeScript) · Supabase JS + PostgreSQL Migrations · Zod · bcryptjs  
**Current Data Layer:** Local development uses `.data/store.json` + `.data/media/`; production uses Supabase Postgres JSONB state and private Supabase Storage
**Target PRD Architecture:** Monorepo split (`goodrealty.in` Next.js marketing site, `app.goodrealty.in` buyer/lister/member app, `admin.goodrealty.in` 2FA admin console, `api.goodrealty.in` Express API, Supabase PostgreSQL with RLS, Cloudflare R2 media).

---

## 1. Architecture Reconciliation

The existing workspace is a unified Next.js 15 App Router application serving public SSR/ISR pages, `/buyer`, `/seller`, `/admin`, and `/api/v1/*`. Rather than breaking the running application, we preserve and harden this unified codebase while:
1. Enforcing clean service/repository boundaries (`lib/services/*`, `lib/repositories/*`, `lib/integrations/*`).
2. Completing version-controlled Supabase PostgreSQL migrations (`database/migrations/001_marketplace_schema.sql` + `002_complete_marketplace_and_rls.sql`) with complete RLS policies, triggers, constraints, and seeds.
3. Documenting the zero-downtime monorepo split & deployment pipeline in `ARCHITECTURE.md` and `DEPLOYMENT.md`.

---

## 2. Phase 1 Audit Findings

### Completed in Baseline
- Public marketing pages (`/`, `/residences`, `/residences/[city]`, `/residences/[city]/[slug]`, `/[type]`, `/locations`, `/new-launches`, `/private-circle`, `/list-your-property`, `/journal`, `/about`, `/contact`, legal pages).
- Auth routes (`/login`, `/signup`, `/api/v1/auth/login`, `/signup`, `/verify-email`, `/logout`, `/me`, `/supabase-signup`, `/health/supabase`).
- Core ₹5 Crore (`50000000` INR) floor in `lib/listing-schema.ts`, `submit/route.ts`, `decision/route.ts`, and `001_marketplace_schema.sql`.
- Initial SQL schema (`database/migrations/001_marketplace_schema.sql`) with core tables.
- Dashboards at `/buyer`, `/seller`, `/admin` and media upload/serving (`/api/v1/media`, `/api/v1/media/[id]`).

### Bugs, Missing Features & Security Gaps Identified
1. **Database & RLS (`001_marketplace_schema.sql`):**
   - Remote Supabase (`afppkonrulpejjlswgpb.supabase.co`) is reachable on `/auth/v1/health`, but `public` schema currently has **0 tables**.
   - Missing tables: `profiles`, `property_amenities`, `property_documents`, `notifications`, `notification_preferences`, `membership_applications`, `sessions`, `password_resets`, `otp_challenges`, `platform_settings`, `listing_views`.
   - Missing columns/checks on `listings`: `configuration`, `furnishing`, `private_consent`, `admin_feedback`, `rejection_reason`, `approved_at`, `deleted_at`, `rera_or_reason` check, `private_requires_consent` check.
   - Zero RLS policies and no append-only trigger on `audit_log`.
2. **Authentication & Security:**
   - Admin uses regular `/login` without mandatory TOTP 2FA, 8h session cap, or admin sub-roles.
   - Missing CSRF origin/header protection on cookie-authenticated mutations, rate limiting, password reset with expiring tokens, active sessions / sign-out everywhere, account deletion (30-day grace) & personal data export, and breached-password checks.
   - Missing security headers (`Strict-Transport-Security`, `X-Frame-Options`, `Permissions-Policy`, `Content-Security-Policy`) and `X-Robots-Tag: noindex` on `/buyer`, `/seller`, `/admin`, `/api`.
3. **Seller Workflow:**
   - Flat listing form instead of 8-step wizard; missing minimum 8 photos & floor plan enforcement on submission, RERA-or-reason validation, cover selection/reordering, listing preview, viewing/enquiry status management, listing stats, and notifications.
4. **Buyer & Member Workflow:**
   - Missing saved searches sync & alert frequency, property comparison, viewing cancel/reschedule, enquiry history status, notifications, `/private` teaser + Private Circle member area (private listings, launch briefs, deal notes, events RSVP).
5. **Admin Console:**
   - Missing `/admin/login` with TOTP 2FA, fixed moderation checklist, membership applications & payment link workflow, private listing access assignment, >2h SLA alerts on enquiries/viewings, platform settings, reports/analytics CSV export, notifications, and content management.
6. **SEO & Public Site:**
   - `app/sitemap.ts` reads hardcoded `properties` instead of live listings; `/builder/plots` lacks `/plots` & `/builder-floors` canonical routes; listing detail lacks templated title, `BreadcrumbList` JSON-LD, ₹/sq ft, floor plan & video sections, interactive map toggle, and similar homes; search lacks sort & pagination.
7. **Integrations, Testing & Docs:**
   - Missing integration abstractions (Email, WhatsApp, SMS DLT, Razorpay payment links + webhook HMAC, R2 signed URLs, Maps) and notification queue.
   - Zero automated unit, integration, security, or Playwright E2E tests.
   - Missing documentation suite (`ARCHITECTURE.md`, `DATABASE.md`, `API_DOCUMENTATION.md`, `AUTHENTICATION.md`, `SECURITY.md`, `DEPLOYMENT.md`, `ENVIRONMENT_SETUP.md`, `TESTING.md`).

---

## 3. Execution Plan & Progress

- [x] **Phase 1 — Project Audit:** Codebase, Supabase connectivity, schema, and security audit complete (`PROJECT_STATUS.md`).
- [ ] **Phase 2 — Database:** `002_complete_marketplace_and_rls.sql` (normalized tables, constraints, triggers, indexes, RLS policies, NCR seed data) + static & Supabase integration layer.
- [ ] **Phase 3 — Backend & Security:** Security headers, CSRF, rate limiter, TOTP 2FA admin login, password reset, sessions/sign-out-everywhere, DPDP data export/delete, complete buyer/seller/admin/membership/notification APIs, 8-photo/floor-plan/RERA validation.
- [ ] **Phase 4 — Frontend & UX:** 8-step Seller wizard & preview/inbox/stats, Buyer saved searches/compare/viewings/notifications, Member area + `/private`, Admin 2FA console with checklist/memberships/private access/SLA/reports/settings, SEO upgrades (sitemap, JSON-LD, sorting/pagination, `/plots`, `/builder-floors`, `/sold/[slug]`).
- [ ] **Phase 5 — Integrations:** Modular Email, WhatsApp, SMS DLT, Razorpay webhook + link, R2 presigned upload, Maps, notification queue.
- [ ] **Phase 6 — Testing:** Unit, API integration, security/RBAC isolation tests, Playwright E2E tests, lint, typecheck, and production build.
- [ ] **Phase 7 — Deployment & CI/CD:** GitHub Actions CI, Staging/Production config, `.env.example`, `DEPLOYMENT.md`.
- [ ] **Phase 8 — Final Audit & Documentation:** Complete docs suite & final verification across all 3 roles.
