---
description: Deploy the site to Cloudflare Pages
---
1. Check git status is clean and no secrets are staged (search for "service_role" and "TURNSTILE_SECRET").
2. Push to GitHub main.
3. Confirm Cloudflare Pages uses output directory `site` and an empty build command.
4. After deploy, send one test message from each tab and confirm it appears in the inbox.
5. Update STATUS.md with the live URL and date.
