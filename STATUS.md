# STATUS.md (update after every task)

Last updated: 2026-12-17

## Done
- Content and story collected (CONTENT.md).
- Design prototype approved: prototype/index.html (hero with Malta and Chitwan clocks, apps, story, off the clock, AAA form, contact).
- Stack and hosting chosen (see AGENTS.md).
- T1: Split prototype/index.html into site/index.html, site/css/styles.css, and site/js/main.js.
- T2: Applied supabase/schema.sql to Supabase project `aneesh website aaa` (`zzfseumrnofpsdgdbxkw`, `eu-west-1`) with owner UID `8c147751-4657-43c5-abaa-df168df951f5` and verified anon INSERT works and anon SELECT returns 0 rows.

## In progress
- Nothing. Next up is T3.

## Next
T3 Connect the form: add site/js/config.js and wire the REST insert in site/js/main.js.

## Decisions log
- 2026-12-17: Plain HTML/CSS/JS + Supabase + Cloudflare Pages for v1. Reason: simple, free, fast. Move to Next.js only for the multi-user version.
- 2026-12-17: Anonymous means no IP, no user agent stored.

## Open questions
- Where is the .com.np domain registered and who hosts its DNS?
- Keep the WhatsApp number public on the site?
- Do we want the multi-user NGL-style version later?

## Known issues
- Form shows "not connected" until T3 is done.
