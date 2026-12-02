# StreetBite — Pakistani Street Food Delivery MVP

Mobile-first Pakistani street food delivery web application featuring **Customer**, **Vendor**, **Rider**, and **Admin** roles, built with React, Tailwind CSS, Express API, and a complete Supabase PostgreSQL schema (`supabase/schema.sql`).

## Core Rules & Integrity Guarantees
- **One Vendor Per Order**: Enforced in the UI cart, Express order creation API, and PostgreSQL trigger (`enforce_single_vendor_order_item`).
- **No Fake Live Orders or Fake Ratings**: Demo stalls and sample menu items are explicitly tagged as **Demo**. Order queues start empty and ratings remain `"No reviews yet"` until real users place orders and submit reviews.
- **Cash on Delivery & Fulfillment**: Supports Cash on Delivery (COD) with Independent Rider Delivery or Self-Pickup.

## External API Keys & Environment Configuration
Out of the box, StreetBite runs with its built-in Express backend and local persistent store (`data/streetbite.json`) so all flows work immediately without external keys. To connect hosted services, configure these environment variables (also listed in `.env.example`):

1. **Supabase (Hosted PostgreSQL & Auth)**:
   - `SUPABASE_URL` — Your Supabase project URL (`https://<ref>.supabase.co`)
   - `SUPABASE_SERVICE_ROLE_KEY` — Server-side service role key (never expose to browser)
   - `VITE_SUPABASE_URL` — Public Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — Public Supabase anonymous key
   - Run `supabase/schema.sql` in the Supabase SQL Editor to create all tables, enums, single-vendor trigger, and Row Level Security (RLS) policies.

2. **Admin Access**:
   - `ADMIN_PASSCODE` — Optional server-side admin passcode override. If unset on first run, use the inline **First-Run Admin Claim** form in the Admin sign-in view to set an admin password securely (`scrypt`-hashed on the server).

3. **Google Maps Platform (Optional for Live Map Pins & Address Autocomplete)**:
   - `VITE_GOOGLE_MAPS_API_KEY` — Optional key for Google Places address autocomplete and interactive delivery map pins. Without it, StreetBite uses built-in Pakistani neighborhood coordinates and browser geolocation (`navigator.geolocation`).

4. **SMS OTP / Digital Wallets (Optional Future Add-ons)**:
   - Currently uses Cash on Delivery and email/password authentication. Integrating JazzCash, EasyPaisa, or Twilio SMS OTP would require merchant/SMS API keys on the server.

## Testing Core Flows
Run the automated end-to-end API flow test suite:
```bash
npm test
```
