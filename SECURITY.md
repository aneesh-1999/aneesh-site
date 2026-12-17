# SECURITY.md

1. Row Level Security is ON for every table. Anonymous users can only INSERT into messages. Only the owner's user id can read, update or delete.
2. Secrets: the service_role key and the Turnstile secret live only in Supabase Edge Function secrets. Never in /site, never in git. .env is git-ignored; .env.example lists the names.
3. The anon key in site/js/config.js is public by design. It is safe only because of rule 1. Re-check the policies after any schema change.
4. Anonymous means anonymous: do not log or store IP addresses, user agents or fingerprints. Rate limiting uses a short-lived hashed value that is deleted after the window.
5. Render user text with textContent, never innerHTML, so messages cannot inject scripts. The inbox must follow this too.
6. Validate length and category on the server (table check constraints), not only in the browser.
7. Add moderation: delete, and a block list for abusive text.
8. Privacy: the contact tab stores name and email. Publish privacy.html saying what is stored, why, and how to ask for deletion. The site serves people in the EU (GDPR).
9. Owner login: strong unique password plus an authenticator app (Supabase MFA).
