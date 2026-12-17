# STATUS.md (update after every task)

Last updated: 2026-12-17

## Done
- Content and story collected (CONTENT.md).
- Design prototype approved: prototype/index.html (hero with Malta and Chitwan clocks, apps, story, off the clock, AAA form, contact).
- Stack and hosting chosen (see AGENTS.md).
- T1: Split prototype/index.html into site/index.html, site/css/styles.css, and site/js/main.js.
- T2: Applied supabase/schema.sql to Supabase project `aneesh website aaa` (`zzfseumrnofpsdgdbxkw`, `eu-west-1`) with owner UID `8c147751-4657-43c5-abaa-df168df951f5` and verified anon INSERT works and anon SELECT returns 0 rows.
- T3: Added site/js/config.js with public Supabase URL and anon key, loaded it in site/index.html, and wired site/js/main.js to read window.APP_CONFIG for REST inserts.

## In progress
- Nothing. Next up is T4.

## Next
T4 Harden: add Turnstile and the send-message Edge Function with a server-side rate limit.

## Decisions log
- 2026-12-17: Plain HTML/CSS/JS + Supabase + Cloudflare Pages for v1. Reason: simple, free, fast. Move to Next.js only for the multi-user version.
- 2026-12-17: Anonymous means no IP, no user agent stored.

## Open questions
- Where is the .com.np domain registered and who hosts its DNS?
- Keep the WhatsApp number public on the site?
- Do we want the multi-user NGL-style version later?

## Known issues
- None. (Form is connected to Supabase REST; Turnstile and server-side rate limiting are planned in T4.)
