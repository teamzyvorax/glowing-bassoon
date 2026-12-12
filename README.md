# ZYVORA Key System

Premium web dashboard and Cloudflare Worker + D1 licensing API for scripts and software you own or are authorized to distribute.

## Included
- Responsive user key redemption page
- Admin login using a server-side Cloudflare secret
- Generate 1/7/30/365-day or lifetime keys
- Optional Roblox User ID binding
- Revoke licenses
- SHA-256 key hashes stored in D1 (raw keys are shown only once)

## 1. Deploy the API
1. Create a Cloudflare D1 database named `zyvora-licenses`.
2. In the D1 console, execute `worker/schema.sql`.
3. Copy the database ID into `worker/wrangler.toml`.
4. From the `worker` directory run `npx wrangler secret put ADMIN_SECRET` and enter a long random secret.
5. Run `npx wrangler deploy`.
6. Test `https://YOUR-WORKER.workers.dev/api/health`.

## 2. Publish the website with GitHub Pages
1. In `app.js`, replace the empty `API` constant with your Worker URL, for example `https://zyvora-license-api.YOUR-SUBDOMAIN.workers.dev`.
2. Commit the change.
3. Open repository Settings → Pages → Deploy from a branch → `main` → `/ (root)`.
4. Wait for GitHub Pages to publish.

## 3. Use the dashboard
- Open the published site.
- Redeem a key in the user portal.
- Enter the admin secret in Admin Console.
- Generate, inspect and revoke licenses.

## Important security notes
- Never put `ADMIN_SECRET` in frontend code, GitHub, or a Roblox LocalScript.
- Browser CORS is not authentication. Protect admin endpoints with the secret and rotate it if exposed.
- This website is a management portal. For actual Roblox game enforcement, validate the key from a Roblox **server Script** through a trusted backend; never trust client-only checks or executor-side checks as tamper-proof.
- The current redeem page is for owner-controlled software licensing. Add rate limiting, audit logs, and stricter identity verification before commercial production use.
