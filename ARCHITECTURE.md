# ARCHITECTURE.md

## Overview
Static site (Cloudflare Pages) talks directly to Supabase over HTTPS. No custom server.

```mermaid
flowchart LR
  V[Visitor browser] -->|loads pages| CF[Cloudflare Pages]
  V -->|Turnstile token + message| EF[Supabase Edge Function: send-message]
  EF -->|verify token, rate limit, insert| DB[(Supabase Postgres: messages)]
  O[Owner browser /inbox] -->|Supabase Auth login| DB
  O -->|read, reply, delete| DB
```

## Folder layout
```
site/            production files (Cloudflare Pages output directory)
  index.html     portfolio and AAA form
  inbox.html     private inbox (owner login)
  privacy.html   privacy notice
  css/styles.css design tokens and components
  js/config.js   SUPABASE_URL and SUPABASE_ANON_KEY (public values only)
  js/main.js     live status, contact form
  js/inbox.js    auth, list, reply, share card
supabase/
  schema.sql     table and Row Level Security policies
  functions/send-message/index.ts   Edge Function (Turnstile + rate limit)
prototype/index.html   approved design prototype, do not ship
```

## Data model: table `messages`
id uuid, category (ask | roast | feedback | contact), body (1 to 1000 chars; 300 in the UI for anonymous tabs), name, email, subject (contact tab only), reply, is_read, created_at.

## Access rules
- anon role: INSERT only (later: only through the Edge Function).
- Owner (one specific auth user id): SELECT, UPDATE, DELETE.
- Nobody else can read messages.

## Flow of a message
Phase 1 (simple): the form POSTs to Supabase REST with the anon key.
Phase 2 (hardened): the form POSTs to the Edge Function with a Turnstile token. The function verifies it, applies a rate limit without storing the IP in readable form, then inserts.

## Hosting and domain
Cloudflare Pages, build output directory `site`, no build command. Domain: anishdallakoti.com.np (DNS records come from Cloudflare Pages). Supabase region: an EU region, because the owner and most visitors are in Europe.

## Future (not now)
Multi-user version: users table, one public page per user (/u/<name>), per-user inbox. Would move the frontend to Next.js with TypeScript.
