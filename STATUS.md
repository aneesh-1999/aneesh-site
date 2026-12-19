# STATUS.md (update after every task)

Last updated: 2026-12-17

## Done
- Content and story collected (CONTENT.md).
- Design prototype approved: prototype/index.html (hero, apps, story, off the clock, AAA form, contact).
- Stack and hosting chosen (see AGENTS.md).
- T1: Split prototype/index.html into site/index.html, site/css/styles.css, and site/js/main.js.
- T2: Applied supabase/schema.sql to Supabase project `aneesh website aaa` (`zzfseumrnofpsdgdbxkw`, `eu-west-1`) with owner UID `8c147751-4657-43c5-abaa-df168df951f5` and verified anon INSERT works and anon SELECT returns 0 rows.
- T3: Added site/js/config.js with public Supabase URL and anon key, loaded it in site/index.html, and wired site/js/main.js to read window.APP_CONFIG for REST inserts.
- T4: Hardened schema (dropped direct anon INSERT on `messages`, added `rate_limits` with hashed IP + RLS), created and deployed `supabase/functions/send-message/index.ts` (Turnstile verification + 5/hour rate limit), and wired Cloudflare Turnstile (`0x4AAAAAAG0vreYFh-dPYm2U`) + `/functions/v1/send-message` into `site/`. Verified bot-style request returns `403` and 6th message in an hour returns `429`.
- T5: Built private owner inbox (`site/inbox.html`, `site/js/inbox.js`, inbox styles in `site/css/styles.css`) with Supabase Auth login, newest-first list, category filter tabs, unread badge, mark read/unread, delete, and `textContent`-only rendering.
- T6: Added reply field + `Save reply` (`PATCH messages.reply`) and `Share as story` 1080×1920 PNG canvas download in `site/js/inbox.js` and `site/css/styles.css`.
- T7: Added PWA manifest (`site/manifest.webmanifest`), PNG icons (`site/icons/`), service worker (`site/sw.js`), install prompt & push opt-in (`site/inbox.html`, `site/js/inbox.js`), `push_subscriptions` table + RLS (`supabase/schema.sql`), and Web Push delivery in `send-message`.
- T1b: Built `/aaa` fun-mode page (`site/aaa/index.html`, `site/css/aaa.css`, `site/js/aaa.js`) and Cloudflare Pages `site/_redirects` with deep-linked tabs (`#ask`, `#roast`, `#feedback`, `#contact`), per-tab gradients, NGL-style card, Shuffle ideas, confetti burst, success screen, haptic feedback, `prefers-reduced-motion`, light/dark support, and Turnstile + `send-message` integration.
- T6 (Reply photo studio): Replaced simple story export with full Reply photo studio (`site/js/studio.js`, `site/inbox.html`, `site/js/inbox.js`, `site/css/styles.css`) featuring 14 styles, Story (1080×1920) & Square (1080×1080), 3 fonts, text size, emoji sticker, show/hide reply, light/dark text, Download PNG, Share, and Copy image. Synced `site/index.html` hero copy with `CONTENT.md`.
- T9 (Polish): Added `site/favicon.svg`, `site/og.png` (1200×630), Open Graph & Twitter meta tags, and `site/privacy.html` (EU GDPR notice + footer link).
- T1b polish: Updated `site/aaa/index.html`, `site/css/aaa.css`, and `site/js/aaa.js` to match `Ask Aneesh Anything.html` (Baloo 2 display font, cross-fading gradients, floating emojis, live tilted message bubble that flies away on send, 3D pill button, 140-particle confetti burst, and Instagram/Snapchat footer) while keeping Turnstile + `send-message`.
- Added sender IP & approximate location (`sender_ip`, `sender_location`) capture via Cloudflare Pages Function (`functions/api/send.js`) + `send-message`, displayed in `/inbox.html`, and updated `site/privacy.html` + `/aaa` copy for GDPR transparency.
- Added live "Currently doing" status pill in the hero (`site/index.html`, `site/css/styles.css`, `site/js/main.js`) backed by `site_status` table + RLS (`supabase/schema.sql`) and editable from `/inbox.html`, plus a dedicated `/now` page (`site/now/index.html`, `site/js/now.js`) with public voting polls (`polls` table + `vote_poll` RPC, managed from `/inbox.html`).

- T8 (Deploy): Deployed to Cloudflare Pages (`https://aneesh-site.pages.dev`) and connected custom domain `https://anishdallakoti.com.np` with HTTPS.

- Task 1 (Goal E — Truly anonymous): Removed `sender_ip` and `sender_location` columns (migration `drop_sender_ip_location`), removed IP/location forwarding and display from `functions/api/send.js`, `send-message`, and `site/js/inbox.js`, aligned `site/aaa` and `site/privacy.html` copy, and verified zero committed secrets in git history.
- Task 2 (Goal A — Remove location & clocks): Removed all remaining Malta and clock references across `site/`, `prototype/index.html`, `CONTEXT.md`, `CONTENT.md`, `ARCHITECTURE.md`, and `STATUS.md`, and updated hero copy to "Born in Chitwan, Nepal, and curious about everything...".
- Task 3 (Goal B — Mobile-first audit & Lighthouse): Fixed horizontal overflow (`html, body { overflow-x: hidden }`), enforced `44px` minimum tap targets and `16px` input font sizes, added safe-area padding, resized `site/icons/sur-music.png` (865 KB -> 11 KB), added explicit image dimensions, made Google Fonts non-blocking, and deferred Turnstile + service worker registration. Verified 0 horizontal overflow at 360/390/768/1280 px on `/`, `/aaa/`, `/now/`, and `/privacy.html`. Mobile Lighthouse on `/`: Performance `49` -> `98`, Accessibility `100`, SEO `100`; on `/aaa/`: Performance `95`, Accessibility `100`, SEO `100`.
- Task H (Home redesign): Ported `[HOME]` bento design (`site/index.html`, `site/css/styles.css`, `site/js/main.js`, `sw.js` `aaa-v28`) with floating pill nav + theme toggle, "Right now" card backed by `site_status`, Sur Music & Leftovers bento tiles, "What I work with" pills, `/aaa` banner, story timeline, contact buttons, and scroll reveal. Verified `node --check`, 0 overflow at 360/390/768/1280 px, live `site_status` load, and mobile Lighthouse (`Performance: 96`, `Accessibility: 100`, `SEO: 100`).
- Task A (`/aaa` redesign): Aligned `site/aaa/index.html`, `site/css/aaa.css`, and `site/js/aaa.js` with `[AAA]` (`?v=29`, `sw.js` `aaa-v29`), added safe-area horizontal padding and `44px` footer links, eliminated `innerHTML` in `aaa.js` via `replaceChildren()`, fixed `<div id="turnstile">` / `window.turnstile` collision so lazy Turnstile loads reliably on interaction (`onload=onTurnstileLoad`, `data-cfasync="false"`), and kept `"🔒 Anonymous. I never see your name or your IP."`. Verified `node --check`, 0 overflow at 360/390/768/1280 px, all 4 tabs (`#ask`, `#roast`, `#feedback`, `#contact`) end-to-end, and mobile Lighthouse (`Performance: 98`, `Accessibility: 100`, `SEO: 100`).
- Task 4 (Goal C — `site_now`): Created and applied `supabase/migrations/20261219_site_now.sql` (`site_now` table + RLS: public read, owner-only write, seeded from `site_status`), updated `site/js/main.js`, `site/js/now.js`, `site/now/index.html`, `site/inbox.html`, and `site/js/inbox.js` (`?v=30`, `sw.js` `aaa-v30`). Verified `node --check` and live `site_now` rendering on `/` and `/now/`.
- Task 5 (Goal D1 — `/admin` + MFA): Created `site/admin/index.html` (`noindex, nofollow`, `?v=31`, `sw.js` `aaa-v31`) with Admin tabs (`Inbox`, `Right now`, `Polls`, `2FA & Settings`), added Supabase Auth TOTP MFA challenge/verify & 2FA enrollment in `site/js/inbox.js`, and redirected `/inbox.html` -> `/admin/` (`site/_redirects` + `site/inbox.html`). Verified `node --check`, 0 overflow at 360/390/768/1280 px, and `/inbox.html` redirect.
- Task 5b (Goal D2 — Inbox search, archive, bulk, CSV): Added `is_archived` to `messages` (`supabase/migrations/20261219_messages_archive.sql`, `supabase/schema.sql`), search bar, `Archived` tab, per-message Archive/Unarchive, bulk Select all / Mark read / Archive / Delete, and CSV export (`site/admin/index.html`, `site/js/inbox.js`, `site/css/styles.css`, `?v=32`, `sw.js` `aaa-v32`). Verified `node --check` and 0 overflow at 360/390/768/1280 px.
- Task 5c (Goal D3 — AAA controls): Created `aaa_settings` (public read, owner write) and `aaa_moderation` (owner-only RLS) via `supabase/migrations/20261219_aaa_settings.sql`, updated & deployed `send-message` v18 to enforce pause/per-tab toggles/blocked words/auto-delete, added `#pausedView` & per-tab filtering to `/aaa`, and added the `AAA controls` tab to `/admin` (`?v=33`, `sw.js` `aaa-v33`). Verified `node --check`, 0 overflow at 360/390/768/1280 px, and live `aaa_settings` load on `/aaa/`.
- Task 5d (Goal D4 — Projects editor): Created & seeded `projects` table (`supabase/migrations/20261219_projects.sql`, `supabase/schema.sql`), wired live published `projects` rendering into `/` (`site/index.html`, `site/js/main.js`) with static fallback, and added the `Projects` tab in `/admin/` (`site/admin/index.html`, `site/js/inbox.js`, `?v=34`, `sw.js` `aaa-v34`) supporting add, edit, reorder, hide/publish, and delete. Verified `node --check`, 0 overflow at 360/390/768/1280 px, and live bento tile rendering on `/`.
- Task 5e (Goal D5 — Photos gallery): Created `photos` table + public `photos` Storage bucket (`supabase/migrations/20261219_photos.sql`, `supabase/schema.sql`), added the "Through my lens" gallery (`#photos`) to `/` (`site/index.html`, `site/css/styles.css`, `site/js/main.js`) hidden until at least one published photo exists, and added the `Photos` upload/caption/reorder/hide/delete tab to `/admin/` (`site/admin/index.html`, `site/js/inbox.js`, `?v=35`, `sw.js` `aaa-v35`). Verified `node --check`, 0 overflow at 360/390/768/1280 px, and `#photos` stays hidden when empty.
- Task 5f (Goal D6 — Notes): Created `notes` table (`supabase/migrations/20261219_notes.sql`, `supabase/schema.sql`) with draft/published RLS, built public `/notes/` (`site/notes/index.html`, `site/js/notes.js`) with a `textContent`-only markdown renderer, and added the `Notes` editor tab in `/admin/` (`site/admin/index.html`, `site/js/inbox.js`, `?v=36`, `sw.js` `aaa-v36`). Verified `node --check` and 0 overflow at 360/390/768/1280 px.
- Task 5g (Goal D7 — Settings): Created `site_settings` table (`supabase/migrations/20261219_site_settings.sql`, `supabase/schema.sql`), wired `hero_line`, `contact_links`, and `visible_sections` into `/` (`site/index.html`, `site/js/main.js`), and added the Site settings + Cloudflare Web Analytics link editor in `/admin/` (`site/admin/index.html`, `site/js/inbox.js`, `?v=37`, `sw.js` `aaa-v37`). Verified `node --check` and 0 overflow at 360/390/768/1280 px.

## Next
- Task 6 (Goal F): `sitemap.xml`, `robots.txt` (`Disallow: /admin/`, `/inbox.html`), canonical URLs, `404.html`, and offline fallback page in `sw.js`.

## Next
T10 Later: multi-user NGL-style version (see ARCHITECTURE.md, Future).

## Decisions log
- 2026-12-17: Plain HTML/CSS/JS + Supabase + Cloudflare Pages for v1. Reason: simple, free, fast. Move to Next.js only for the multi-user version.
- 2026-12-17: Anonymous means no IP, no user agent stored.
- 2026-12-17: Added `/aaa fun mode` to DESIGN.md, updated hero copy in CONTENT.md (removed IT assistant from hero), and added T1b + expanded T6 (Reply photo studio) in TASKS.md.

## Open questions
- Where is the .com.np domain registered and who hosts its DNS?
- Keep the WhatsApp number public on the site?
- Do we want the multi-user NGL-style version later?

## Known issues
- None. (Turnstile site key `0x4AAAAAAG0vreYFh-dPYm2U` configured in `site/js/config.js`; ensure matching `TURNSTILE_SECRET_KEY` is saved in Supabase Edge Functions → Secrets.)
