<img src="public/images/logo/full-logo-pink.svg" alt="Sugar & Icing" width="180" />

# Sugar & Icing

Online storefront and admin panel for a small-batch bakery in Brickfields, Kuala Lumpur. Customers can order daily treats directly, browse custom cakes, and negotiate custom quotes in-app.

Live site: [sugarandicing.vercel.app](https://sugarandicing.vercel.app)

## Features

**Storefront**
- Daily treats catalog (cupcakes, brownies, loaves) with flavor, frosting, topping, and dietary options
- Custom cake gallery with price estimation and quote requests
- In-app quote and offer chat with photo uploads, typing status, read receipts, and price offers
- Stripe checkout, order tracking with buyer receipt confirmation (or 3-day auto-complete), reviews, saved addresses, and occasion reminders

**Admin**
- Order management with Stripe sync/refunds, status rules, and offline order recording
- Product editor with live storefront card preview, stock controls, and auto-saved drafts
- Customer directory with order history and safe account deactivation
- Revenue analytics, quote chat inbox, and store settings (hours, delivery postcodes, time slots)

## Stack

| Layer | Tools |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4, Framer Motion |
| Database & Auth | Supabase (Postgres, Auth, Storage, Realtime) |
| Payments | Stripe |
| Protection & Hosting | Cloudflare Turnstile, Vercel (Analytics, Speed Insights, Cron) |

## Local Setup

1. Clone and install dependencies:
   ```bash
   git clone https://github.com/kashals/Sugar-And-Icing.git
   cd Sugar-And-Icing
   npm install
   ```

2. Create `.env.local` in the project root:
   ```env
   # Required
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
   STRIPE_SECRET_KEY=
   STRIPE_WEBHOOK_SECRET=
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=
   TURNSTILE_SECRET_KEY=

   # Optional
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   CRON_SECRET=
   NEXT_PUBLIC_GA_MEASUREMENT_ID=
   UPSTASH_REDIS_REST_URL=
   UPSTASH_REDIS_REST_TOKEN=
   ```

3. Start the dev server:
   ```bash
   npm run dev
   ```

## Scripts

```bash
npm run dev    # Start local dev server
npm run build  # Production build
npm run lint   # Run ESLint
```

## Project Layout

```text
app/             Storefront pages, metadata, sitemap, robots, and llms.txt
app/admin/       Admin dashboard, orders, products, customers, analytics, and chat
app/api/         Route handlers (payments, webhooks, chat, account, cron)
app/components/  Shared UI, navigation, modals, and chat components
hooks/           Client state and data hooks
lib/             Supabase clients, pricing rules, validation, rate limiting, and services
```
