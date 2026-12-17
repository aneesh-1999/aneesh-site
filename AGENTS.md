# AGENTS.md: rules for AI agents working on this repo

Project: Aneesh Dallakoti's personal website plus "Ask Aneesh Anything" (anonymous messages).
Owner: Aneesh, a self-taught developer. Explain decisions briefly and in plain words.

## Read before you start
1. CONTEXT.md (who and why) 2. ARCHITECTURE.md (how it fits together) 3. DESIGN.md (look and feel)
4. TASKS.md (what to build, in order) 5. STATUS.md (where we are now) 6. SECURITY.md (non-negotiable rules)
If graphify-out/GRAPH_REPORT.md exists, read it, and prefer `graphify query "<question>"` over grepping raw files.

## How to work
- Do ONE task from TASKS.md at a time. Do not start the next one until the current one meets its acceptance criteria.
- After each task: update STATUS.md (done / next / decisions) and suggest a short git commit message.
- Plan first for anything touching the database, auth or deployment. Show the plan, then wait for approval.
- Keep changes small and reviewable. No unrelated refactors.

## Stack (do not change without asking)
- Frontend: plain HTML, CSS and JavaScript in /site. No framework and no build step for now.
- Backend: Supabase (Postgres, Auth, Row Level Security, Edge Functions in TypeScript).
- Hosting: Cloudflare Pages (site) and Supabase free tier (backend). Bot protection: Cloudflare Turnstile.
- Libraries: only load from a CDN with an EXACT pinned version. Ask before adding any dependency.

## Hard rules
- NEVER commit secrets. Only the Supabase URL and anon key may appear in client code (they are public by design).
- NEVER put the service_role key or the Turnstile secret in /site. They belong in Supabase Edge Function secrets only.
- NEVER store IP addresses, user agents or anything that identifies an anonymous sender.
- NEVER weaken or disable Row Level Security to "make it work". Fix the policy instead.
- Ask before: deleting files, adding dependencies, changing supabase/schema.sql, changing the domain or DNS.

## Quality bar (definition of done)
- Works on mobile first, then desktop. Dark theme default, light theme supported.
- No console errors. Keyboard accessible. Visible focus states. Text contrast is readable.
- Uses tokens from DESIGN.md only. Copy comes from CONTENT.md.
- Typographic apostrophes and quotes in visible text (’ “ ”).
