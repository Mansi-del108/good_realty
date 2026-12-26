# Good Realty — Production Deployment Guide

## 1. Architecture & Domains
- `goodrealty.in` — Public SSR/ISR marketing site (Vercel)
- `app.goodrealty.in` — Buyer, Seller & Private Circle portal (Vercel, `noindex`)
- `admin.goodrealty.in` — Staff-only 2FA Admin Console (Vercel, `noindex`, IP allow-list recommended)
- `api.goodrealty.in` — REST API (`/api/v1/*`)
- `media.goodrealty.in` — Cloudflare R2 CDN bucket

## 2. Database (Supabase PostgreSQL)
1. Create separate **Staging** and **Production** Supabase projects.
2. Apply migrations in order:
   - `database/migrations/001_marketplace_schema.sql`
   - `database/migrations/002_complete_marketplace_and_rls.sql`
3. Verify RLS is enabled on all 30 tables (`node database/check-schema.cjs`).
4. Enable daily backups and Point-in-Time Recovery (PITR) in Supabase.
5. Never expose `SUPABASE_SECRET_KEY` to any browser bundle.

## 3. Environment Variables
Copy `.env.example` to `.env.local` (development) or configure in Vercel / API host environment settings:
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL`
- `RESEND_API_KEY`, `OTP_FROM_EMAIL`
- `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ACCESS_KEY_ID`, `CLOUDFLARE_SECRET_ACCESS_KEY`, `CLOUDFLARE_BUCKET_NAME`, `CLOUDFLARE_PUBLIC_URL`
- `WHATSAPP_PROVIDER`, `WHATSAPP_API_KEY`, `WHATSAPP_SENDER_NUMBER`
- `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_DLT_SENDER_ID`, `SMS_DLT_TEMPLATE_ID`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`

## 4. Verification Before Go-Live
- `npx tsc --noEmit`
- `node database/check-schema.cjs`
- `node --test tests/marketplace.test.mjs`
- `npm run build`
