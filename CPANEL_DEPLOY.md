# Deploying Ranga Alta to cPanel via Git

This repository is pre-configured for **cPanel Git™ Version Control** with **Setup Node.js App** (Phusion Passenger). Pre-built `dist/` and `server.js` files are included in Git so cPanel does not need to run heavy Vite builds on shared hosting.

---

## 1. Check if your cPanel supports Node.js

Log in to cPanel and search for **Setup Node.js App** (or **Application Manager**).

- **If you see it:** Follow Steps 2–5 below for the full website (Razorpay payments, admin photo uploads, and persistent storage).
- **If you do not see it:** Your current cPanel plan is static/PHP-only. Ask your hosting provider to enable Node.js, or copy only the contents of `dist/` into `public_html` (in static-only mode, Firebase orders, COD, UPI, WhatsApp checkout, and external HTTPS image URLs still work, while server-side Razorpay verification and `/uploads/` photo uploads require Node.js).

---

## 2. Edit your cPanel username in `.cpanel.yml` (one-time)

Open `.cpanel.yml` in this repo and replace `YOUR_CPANEL_USERNAME` with your real cPanel username (shown under **General Information → Current User** on the right sidebar of cPanel Home):

```yaml
- export DEPLOYPATH=/home/myusername/ranga-alta
- export UPLOADSPATH=/home/myusername/ranga-alta-uploads
```

Commit and push this change to your GitHub repository.

---

## 3. Connect your repository in cPanel Git™ Version Control

1. Open **cPanel → Git™ Version Control**.
2. Click **Create**.
3. Paste your GitHub repository clone URL (if private, connect via SSH key in cPanel → SSH Access).
4. Set **Repository Path** to `/home/<cpanel-user>/repositories/ranga-alta`.
5. Click **Create**.
6. Once cloned, open **Manage → Pull or Deploy** and click **Deploy HEAD Commit**.
   - This runs `.cpanel.yml`, copying `app.cjs`, `server.js`, `dist/`, `package.json`, and `firebase-applet-config.json` into `/home/<cpanel-user>/ranga-alta/` and creating `/home/<cpanel-user>/ranga-alta-uploads/`.

---

## 4. Create the Node.js App in cPanel

1. Open **cPanel → Setup Node.js App → Create Application**.
2. Fill in:
   - **Node.js version:** `20.x` or `22.x`
   - **Application mode:** `Production`
   - **Application root:** `ranga-alta`
   - **Application URL:** `rangaalta.in` (your domain)
   - **Application startup file:** `app.cjs`
3. Under **Environment variables**, add:
   - `NODE_ENV` = `production`
   - `UPLOADS_DIR` = `/home/<cpanel-user>/ranga-alta-uploads`
   - `RAZORPAY_KEY_ID` = *(your Razorpay key ID, optional until enabled)*
   - `RAZORPAY_KEY_SECRET` = *(your Razorpay key secret, optional until enabled)*
4. Click **Create**.
5. Click **Run NPM Install** inside the Node.js App screen.
6. Click **Restart**.

---

## 5. Add your domain in Firebase Console (one-time)

So **Google Sign-In** popups work on your live domain:

1. Open **Firebase Console → Authentication → Settings → Authorized domains**.
2. Click **Add domain** and add `rangaalta.in` (and `www.rangaalta.in` if used).

---

## Updating your site later

Whenever you push new changes (including freshly built `dist/` and `server.js`) to GitHub:

1. Open **cPanel → Git™ Version Control → Manage → Pull or Deploy**.
2. Click **Update from Remote**.
3. Click **Deploy HEAD Commit**.

`.cpanel.yml` updates your storefront and server files, leaves your `node_modules/`, environment variables, and `/home/<cpanel-user>/ranga-alta-uploads/` photos untouched, and touches `tmp/restart.txt` to reload your site automatically.

*(If you ever change `package.json` dependencies, click **Run NPM Install** once in **Setup Node.js App** and restart.)*
