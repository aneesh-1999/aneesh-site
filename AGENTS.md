AGENTS.md: rules for AI agents working on this repo

Project: Aneesh Dallakoti's personal website plus "Ask Aneesh Anything" (/aaa, anonymous messages). Owner: Aneesh, a self-taught developer. Explain decisions briefly and in plain words.

Read before you start
CONTEXT.md (who and why) 2. ARCHITECTURE.md (how it fits together) 3. DESIGN.md (look and feel)
TASKS.md (what to build) 5. STATUS.md (where we are) 6. SECURITY.md (non-negotiable rules) If graphify-out/GRAPH_REPORT.md exists, read it and prefer graphify query "<question>" over searching raw files. After big changes, re-run /graphify . so the map stays current.
Repo map
site/ : production files served by Cloudflare Pages (output directory site, no build step)
index.html (home), aaa/ (anonymous messages), now/ (live status and polls), privacy.html, inbox.html (owner inbox; will move to /admin), css/, js/, sw.js, manifest.webmanifest
functions/api/send.js : Cloudflare Pages Function that forwards messages to Supabase
supabase/ : schema.sql, migrations and functions/send-message (Turnstile check, rate limit, web push)
design-reference/ : approved design prototypes (not shipped). Port the design, keep the real logic.
How to work
Do ONE task at a time. After each: run node --check on changed JS, test it for real, update STATUS.md, show a diff summary and a commit message, then wait for my "go".
Plan first for anything touching the database, auth, deployment or privacy wording. Show the plan, wait for approval.
Keep changes small and reviewable. No unrelated refactors. Never push or commit without my "go".
Bump the ?v= cache version and the service worker cache name when changing cached files.
Stack (do not change without asking)
Frontend: plain HTML, CSS and JavaScript. No framework, no build step.
Backend: Supabase (Postgres, Auth, Row Level Security, Edge Functions in TypeScript).
Hosting: Cloudflare Pages. Bot protection: Cloudflare Turnstile (keep the onload callback and data-cfasync="false" for Rocket Loader).
Libraries only from a CDN with an EXACT pinned version. Ask before adding any dependency.
Hard rules
NEVER commit secrets. Only the Supabase URL and anon key may appear in client code.
NEVER put the service_role key, Turnstile secret or VAPID private key in site/. They live in Supabase function secrets only.
ANONYMOUS MEANS ANONYMOUS: do not store IP addresses, cities, user agents or fingerprints with messages. The only allowed use of an IP is an in-memory salted hash for rate limiting, deleted after the window.
Public wording must match the code. If /aaa says "Anonymous. I never see your name or your IP.", privacy.html and the code must agree. Update all three together.
NEVER weaken or disable Row Level Security to "make it work". Fix the policy.
Do NOT show where I live on the public site: no Malta, no clocks, no location. Born in Chitwan, Nepal is fine.
Ask before: deleting files or data, adding dependencies, changing the database schema, changing DNS or the domain, changing privacy wording.
Database changes: show the SQL and wait for approval. Prefer a test project over the live one.
Quality bar (definition of done)
Mobile first: no sideways scroll at 360, 390, 768 and 1280 px. 44px tap targets. 16px inputs. Safe-area padding.
Dark theme default, light theme supported. Visible focus, readable contrast, prefers-reduced-motion respected.
Use tokens and styles from DESIGN.md. Copy comes from CONTENT.md.
Use textContent, never innerHTML, for user or database text.
Typographic apostrophes and quotes in visible text (’ “ ”).
No console errors. Lighthouse mobile above 90 for Performance, Accessibility and SEO.