# Aneesh's site

Portfolio plus Ask Aneesh Anything.

## Run locally
Open site/index.html, or run `npx serve site` for a local server.

## Set up
1. Create a Supabase project (EU region). Run supabase/schema.sql in the SQL editor.
2. Put the project URL and anon key in site/js/config.js.
3. Copy .env.example to .env for the secrets used by Edge Functions. Never commit .env.

## Deploy
Push to GitHub, create a Cloudflare Pages project from the repo, build command empty, output directory `site`. Add the custom domain.

## Using the AI agent
Open this folder in Antigravity, run `graphify antigravity install`, then `/graphify .`. Tell the agent: "Read AGENTS.md and do T1 from TASKS.md."
