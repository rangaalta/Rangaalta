# Deploying Ranga Alta to cPanel via Git

This repository is pre-configured for **cPanel Git™ Version Control** with **Setup Node.js App** (Phusion Passenger). Pre-built `dist/` and `server.js` files are committed in Git, and `.cpanel.yml` automatically uses your cPanel `$HOME` directory—no manual username editing required.

---

## 1. Check if your cPanel supports Node.js

Log in to cPanel and search for **Setup Node.js App** (or **Application Manager**).

- **If you see it:** Follow Steps 2–5 below for the full website (Razorpay payments, admin photo uploads, and persistent storage).
- **If you do not see it:** Your current cPanel plan is static/PHP-only. Ask your hosting provider to enable Node.js, or copy only the contents of `dist/` into `public_html` (in static-only mode, Firebase orders, COD, UPI, WhatsApp checkout, and external HTTPS image URLs still work, while server-side Razorpay verification and `/uploads/` photo uploads require Node.js).

---

## 2. Clone your public repo in cPanel Git™ Version Control

1. Open **cPanel → Git™ Version Control → Create**.
2. Keep **Clone a Repository** turned **ON**.
3. **Clone URL:** paste your HTTPS GitHub URL (`https://github.com/YOUR-USERNAME/YOUR-REPO.git`).
4. **Repository Path:** `repositories/ranga-alta`
5. **Repository Name:** `ranga-alta`
6. Click **Create**.
7. Click **Manage → Pull or Deploy → Deploy HEAD Commit**.
   - This runs `.cpanel.yml`, deploying `app.cjs`, `server.js`, `dist/`, `firebase-applet-config.json`, and a lightweight runtime `package.json` (`express` + `dotenv` only) into `/home/<your-user>/ranga-alta/`, and creates `/home/<your-user>/ranga-alta-uploads/`.

---

## 3. Quick File Manager check (2 seconds)

Open **cPanel → File Manager → `ranga-alta`** and confirm you see:

- `package.json`
- `app.cjs`
- `server.js`
- `firebase-applet-config.json`
- `dist/`

---

## 4. Create or update the Node.js App in cPanel

1. Open **cPanel → Setup Node.js App** (create a new app if not created yet).
2. Confirm:
   - **Node.js version:** `20.x` or `22.x`
   - **Application mode:** `Production`
   - **Application root:** `ranga-alta` *(must match the folder from Step 3)*
   - **Application URL:** `rangaalta.in`
   - **Application startup file:** `app.cjs`
3. Under **Environment variables**, add:
   - `NODE_ENV` = `production`
   - `UPLOADS_DIR` = `/home/<your-user>/ranga-alta-uploads`
   - `RAZORPAY_KEY_ID` = *(your Razorpay key ID, optional until enabled)*
   - `RAZORPAY_KEY_SECRET` = *(your Razorpay key secret, optional until enabled)*
4. Save / Create, then click **Run NPM Install** *(finishes in seconds since only `express` and `dotenv` are installed)*.
5. Click **Restart**.

---

## 5. Allow Google Sign-In on your live domain (one-time)

1. Open **Firebase Console → Authentication → Settings → Authorized domains**.
2. Click **Add domain** and add `rangaalta.in` (and `www.rangaalta.in` if used).

---

## Updating your site later

Whenever you push new changes (including freshly built `dist/` and `server.js`) to GitHub:

1. Open **cPanel → Git™ Version Control → Manage → Pull or Deploy**.
2. Click **Update from Remote**.
3. Click **Deploy HEAD Commit**.

`.cpanel.yml` updates your storefront and server files, leaves your `node_modules/`, environment variables, and `/home/<your-user>/ranga-alta-uploads/` photos untouched, and touches `tmp/restart.txt` to reload your site automatically.
