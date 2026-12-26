# Good Realty public launch website

Next.js App Router project for the public, indexable Good Realty website. It follows the pasted launch PRD and uses the supplied Good Realty screenshot as visual direction: restrained warm neutrals, editorial serif typography, cinematic property imagery and a location-led search experience.

## Run locally

1. Install Node.js 20 or later.
2. Run `npm install`.
3. Run `npm run dev` and open `http://localhost:3000`.

## Public routes in this build

- Home and residence search (`/`, `/residences`)
- City, home type and listing detail templates (`/residences/[city]`, `/villas`, `/penthouses`, `/apartments`, `/floors`, `/builder/plots`, `/residences/[city]/[slug]`)
- Locations, new launches, Private Circle and list your property
- About, contact, journal and article pages
- Sign-in and registration preview routes (`/login`, `/signup`)
- Privacy, terms, cookies and branded not found page
- `robots.txt` and `sitemap.xml`

## Before production
The public website is connected to a shared local persistent store and versioned API. The store is intentionally file-backed for local development and preview use; production should use Supabase/Postgres with migrations and RLS before launch.

Demo accounts:

- Admin: `admin@goodrealty.in` / `GoodRealty@2026`
- Seller: `seller@goodrealty.in` / `Seller@2026`

Role routes:

- Buyer: `/buyer`
- Seller/lister: `/seller`
- Admin: `/admin`

API: `/api/v1`, health check `/api/v1/health`, OpenAPI description `/api/v1/openapi`.

Implemented workflows include secure cookie sessions, buyer and seller registration, public listing search, ₹5 crore server validation, seller draft creation and submission, admin approval/change/rejection decisions, enquiries, viewings, saved homes and verification queues. Replace seed inventory and imagery with production-approved listings before publication.

External production services still require credentials and deployment configuration: Supabase, Cloudflare R2, domain DNS, WhatsApp, SMS, email, Razorpay, RERA verification, analytics and monitoring. Legal pages remain placeholders for counsel review.

The homepage omits the reference site's third-party agency logo strip, as the PRD requires written permission for each relationship before displaying it. Only Gurugram, Delhi and Noida appear in launch city navigation.

## Email signup verification

Create a Resend account, verify your sending domain and set RESEND_API_KEY and OTP_FROM_EMAIL in .env.local. Restart the Next.js server after changing environment variables. Signup sends a six-digit code valid for five minutes. Accounts are created only after verification. Resend is limited to once per minute and five sends per hour per email.
