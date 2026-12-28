# Deploying Ranga Alta to Hostinger & cPanel

This repository supports **both** **Hostinger Node.js Web App** and **cPanel Setup Node.js App** in full server mode (Razorpay payments, verified admin photo uploads, and Firebase Auth/Firestore).

Every push to `main` automatically triggers the **GitHub Actions** workflow (`Build Hostinger & cPanel Deployment ZIPs`), which compiles the storefront (`dist/`), builds both standalone server entry files (`server.js` for Hostinger, `app.cjs` for cPanel), and publishes two lightweight, ready-to-upload ZIP bundles containing only runtime dependencies (`express` and `dotenv`).

---

## Option A: Automated ZIP Deploy (Recommended for Both Hosts)

1. Push your latest code to the `main` branch on GitHub.
2. Open your repository on GitHub → **Actions** tab → click the latest completed workflow run.
3. Under **Artifacts**, download:
   - **`ranga-alta-cpanel.zip`** for cPanel
   - **`ranga-alta-hostinger.zip`** for Hostinger

*(You can also generate the exact same two ZIPs locally with `npm run build && npm run package`.)*

---

## Deploying to cPanel (Setup Node.js App / Passenger)

1. Open **cPanel → File Manager** and create/open `/home/<your-user>/rangaalta/` (also make sure `/home/<your-user>/ranga-alta-uploads/` exists outside the app folder so photos survive updates).
2. Upload **`ranga-alta-cpanel.zip`** into `/home/<your-user>/rangaalta/` and click **Extract**.
   - Confirm you see `package.json`, `app.cjs`, `server.js`, `firebase-applet-config.json`, `dist/`, and `tmp/`.
3. Open **cPanel → Setup Node.js App** and confirm:
   - **Node.js version:** `20.x` or `22.x`
   - **Application mode:** `Production`
   - **Application root:** `rangaalta`
   - **Application URL:** `rangaalta.in`
   - **Application startup file:** `app.cjs`
4. Add **Environment variables**:
   - `NODE_ENV` = `production`
   - `UPLOADS_DIR` = `/home/<your-user>/ranga-alta-uploads`
   - `RAZORPAY_KEY_ID` = *(your Razorpay key ID)*
   - `RAZORPAY_KEY_SECRET` = *(your Razorpay key secret)*
5. Click **Save**, then **Run NPM Install** *(finishes in seconds)*, then **Restart**.

> **Optional cPanel Git deploy:** If your cPanel supports **Deploy HEAD Commit** and pre-built `dist/` is present, `.cpanel.yml` automatically deploys into `$HOME/rangaalta` and preserves `$HOME/ranga-alta-uploads`.

---

## Deploying to Hostinger (Node.js Web App)

You can deploy to Hostinger **either** with the slim pre-built ZIP **or** by connecting GitHub directly.

### Using `ranga-alta-hostinger.zip` (Fastest)
1. In **hPanel → Websites → Add / Manage → Node.js Web App**, upload **`ranga-alta-hostinger.zip`**.
2. Set:
   - **Node.js version:** `20.x` or `22.x`
   - **Entry file / Start command:** `server.js` (`npm start`)
   - **Build command:** *(leave empty — already built in the ZIP)*
3. Add **Environment variables**:
   - `NODE_ENV` = `production`
   - `UPLOADS_DIR` = *(persistent folder outside the app root, e.g., `/home/<your-user>/ranga-alta-uploads`)*
   - `RAZORPAY_KEY_ID` = *(your Razorpay key ID)*
   - `RAZORPAY_KEY_SECRET` = *(your Razorpay key secret)*
4. Deploy / Restart.

### Using Direct GitHub Connection on Hostinger
1. Connect this repository in **hPanel → Node.js Web App**.
2. Use:
   - **Node.js version:** `20.x` or `22.x`
   - **Build command:** `npm run build`
   - **Start command:** `npm start` *(runs `node server.js`)*
3. Add the same four environment variables listed above.

---

## One-Time Domain Setup & Live Verification

1. **Firebase Authorized Domains:** In **Firebase Console → Authentication → Settings → Authorized domains**, add `rangaalta.in` (and `www.rangaalta.in` if used) so Google Sign-In works on your live site.
2. **Verify your live deployment:** Visit `https://rangaalta.in/api/health` and confirm:
   - `"status": "ok"`
   - `"uploadsPersistent": true` (once `UPLOADS_DIR` points outside the app folder)
   - `"paymentsConfigured": true` (once both Razorpay keys are set)
3. **Updating later:** Download the newest ZIP from GitHub **Actions**, extract over the existing app folder (your external `ranga-alta-uploads` photos and hosting env vars stay untouched), and click **Restart**.
