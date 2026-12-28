# Deploying Ranga Alta to cPanel (`rangaalta.site`)

Ranga Alta runs **straight from a cPanel Git clone** under **Setup Node.js App** (Phusion Passenger, Node.js `22.x`). No GitHub Actions, no separate `server.js` build, and no manual ZIP downloads are required—`app.cjs` is the complete, self-contained server.

---

## 1. Clone Your Repository in cPanel

1. Open **cPanel → Git™ Version Control → Create**.
2. Keep **Clone a Repository** turned **ON**.
3. **Clone URL:** paste your HTTPS GitHub URL (`https://github.com/YOUR-USERNAME/YOUR-REPO.git`).
4. **Repository Path:** `repositories/ranga-alta`
5. **Repository Name:** `ranga-alta`
6. Click **Create**.

*(Also open **cPanel → File Manager** and create a sibling folder named `ranga-alta-uploads` in your home directory—e.g. `/home/<your-user>/ranga-alta-uploads`—so uploaded product photos never get overwritten during updates.)*

---

## 2. Configure Setup Node.js App

1. Open **cPanel → Setup Node.js App → Create Application** (or edit your existing app).
2. Set:
   - **Node.js version:** `22.x` *(or `20.x`)*
   - **Application mode:** `Production`
   - **Application root:** `repositories/ranga-alta` *(your cloned repo folder)*
   - **Application URL:** `rangaalta.site`
   - **Application startup file:** `app.cjs`
3. Under **Environment variables**, add:
   - `NODE_ENV` = `production`
   - `UPLOADS_DIR` = `/home/<your-user>/ranga-alta-uploads`
   - `RAZORPAY_KEY_ID` = *(your Razorpay key ID)*
   - `RAZORPAY_KEY_SECRET` = *(your Razorpay key secret)*
4. Click **Save** / **Create**.

---

## 3. Install, Auto-Build & Start

1. Click **Run NPM Install**.
   - A built-in `postinstall` script automatically builds the storefront (`dist/`) if it isn't present yet.
2. Click **Restart**.
3. *(Only if you ever see the "Completing Setup" screen)*: click **Run JS script → `build`**, then click **Restart**.

---

## 4. One-Time Domain Setup for Google Sign-In

1. Open **Firebase Console → Authentication → Settings → Authorized domains**.
2. Click **Add domain** and add:
   - `rangaalta.site`
   - `www.rangaalta.site` *(if you use the `www` subdomain)*

---

## 5. Verify Your Live Site

Open **`https://rangaalta.site/api/health`** in your browser. You should see:

- `"status": "ok"`
- `"distReady": true`
- `"uploadsPersistent": true` *(once `UPLOADS_DIR` points outside the repo)*
- `"paymentsConfigured": true` *(once both Razorpay keys are added)*

---

## Updating Your Site Later

1. Open **cPanel → Git™ Version Control → Manage → Pull or Deploy → Update from Remote**.
2. Open **cPanel → Setup Node.js App** → click **Run JS script → `build`** *(refreshes the storefront)*.
3. Click **Restart**.

Your external `ranga-alta-uploads` product photos and cPanel environment variables stay completely untouched across every update.

---

## Troubleshooting (`503 Service Unavailable`)

- **"Enter to the virtual environment..." banner:** This is **not** an error—it is a normal helper notice shown by cPanel. Use it to double-check your folder and Node version!
  - If it mentions `nodevenv/rangaalta/24`, cPanel is looking in `rangaalta` on Node `24.x`.
  - If your cloned repo (`package.json` and `app.cjs`) lives in `repositories/ranga-alta`, edit (or recreate) the app in **Setup Node.js App** with **Application root** set to **`repositories/ranga-alta`** and **Node.js version** set to **`22.x` LTS**.
  - Click **Save → Run NPM Install → Restart**.
- **Check `stderr.log`:** Open **cPanel → File Manager → `repositories/ranga-alta/stderr.log`** and read the last 10 lines for the exact startup message.
- **If you see "Missing required package":** Click **Run NPM Install** inside the matching **Setup Node.js App** entry, wait for it to finish, then click **Restart**.
