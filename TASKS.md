# TASKS.md (do in order; one at a time)

T1 Split the prototype. Create site/index.html, css/styles.css, js/main.js from prototype/index.html. Looks identical. Done when: the page renders the same and the form still shows "not connected".
T2 Supabase project. Run supabase/schema.sql, create the owner login, replace YOUR-USER-ID. Done when: an anon insert works and an anon select returns nothing.
T3 Connect the form. Add js/config.js, use the REST insert. Done when: a message from each tab appears in the table.
T4 Harden. Add Turnstile and the send-message Edge Function with a server-side rate limit. No IP stored in readable form. Done when: a bot-style request is rejected and the 6th message in an hour is blocked.
T5 Inbox. site/inbox.html with Supabase Auth, newest first, filter by category, unread badge, mark read, delete. Done when: only the owner can open it, and a logged-out visitor sees only the login.
T6 Reply and share. Reply field, plus "Share as story" that renders question and reply into a 1080x1920 canvas image to download.
T7 PWA. Manifest, service worker, install prompt, push notification for new messages.
T8 Deploy. GitHub repo, Cloudflare Pages, custom domain, HTTPS. Smoke test a real message end to end.
T9 Polish. Open Graph image, title and description, favicon, privacy.html (contact form stores emails, GDPR applies in the EU), basic privacy-friendly analytics if wanted.
T10 Later: multi-user NGL-style version (see ARCHITECTURE.md, Future).
