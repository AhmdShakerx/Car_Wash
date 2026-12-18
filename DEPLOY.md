# Production & Mobile Deployment Guide

This guide covers two ways to make **QR code scanning on mobile phones** and **HTTPS Web Push notifications** work end-to-end:

- **Option A:** Instant 1-minute local mobile test via `cloudflared` HTTPS tunnels (no hosting account required).
- **Option B:** Free permanent production hosting — **React Frontend on Vercel** + **Laravel Backend on Render (Docker)** + **Free Neon PostgreSQL or Aiven MySQL**.

---

## Prerequisite: Generate VAPID Keys (Once)

Web Push notifications require a VAPID key pair. Generate them once using Node.js:

```bash
npx web-push generate-vapid-keys
```

Save both values (`Public Key` and `Private Key`) for the backend environment variables below.

---

## Option A: Instant Local Mobile Testing (1 Minute via `cloudflared`)

Mobile phones cannot reach `http://localhost:5173` and browsers require **HTTPS** for Service Workers & Web Push. Cloudflare Quick Tunnels give you instant free HTTPS URLs pointing to your local machine.

### 1. Install `cloudflared`
- **Windows (winget):** `winget install --id Cloudflare.cloudflared`
- **macOS (Homebrew):** `brew install cloudflared`

### 2. Start your local Backend (port `8000`) and Frontend (port `5173`)
Make sure your backend (Laravel `php artisan serve` or local dev API) is running on `http://localhost:8000` and Vite is running on `http://localhost:5173`.

### 3. Open two HTTPS tunnels in separate terminals

**Terminal 1 — Tunnel Backend (`8000`):**
```bash
cloudflared tunnel --url http://localhost:8000
```
Copy the generated HTTPS URL, e.g.: `https://api-example.trycloudflare.com`

**Terminal 2 — Tunnel Frontend (`5173`):**
```bash
cloudflared tunnel --url http://localhost:5173
```
Copy the generated HTTPS URL, e.g.: `https://app-example.trycloudflare.com`

### 4. Wire the tunnel URLs & restart dev servers
Update `frontend/.env`:
```env
VITE_API_URL=https://api-example.trycloudflare.com/api
VITE_PUBLIC_APP_URL=https://app-example.trycloudflare.com
```
If running the Laravel backend locally, also update `backend/.env`:
```env
APP_URL=https://api-example.trycloudflare.com
FRONTEND_URL=https://app-example.trycloudflare.com
```
Restart `npm run dev` in `frontend/` (and `php artisan config:clear` if using Laravel).

### 5. Test on your phone
1. Open `https://app-example.trycloudflare.com/admin` on your computer.
2. Click **QR** on any vehicle — the QR code now encodes `https://app-example.trycloudflare.com/c/<token>`.
3. Scan the QR code with your phone camera -> the Customer Loyalty Card opens over HTTPS -> tap **فعّل الإشعارات دلوقتي** to test live Web Push!

---

## Option B: Free Permanent Production Hosting (Vercel + Render + Free DB)

### Step 1: Push Project to GitHub
From the project root:
```bash
git init
git add .
git commit -m "Initial production-ready Car Wash Loyalty System"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

### Step 2: Create a Free Managed Database (Pick One)

#### Choice 1 — Neon PostgreSQL (Recommended, Fastest Free Setup)
1. Sign up at [neon.tech](https://neon.tech) and create a free project (`carwash_loyalty`).
2. Copy the PostgreSQL connection string (`postgresql://user:pass@ep-xxxx.neon.tech/neondb?sslmode=require`).
3. In Render (Step 3), set:
   - `DB_CONNECTION=pgsql`
   - `DB_URL=<your-neon-connection-string>`
   - `DB_SSLMODE=require`

#### Choice 2 — Aiven MySQL (Free Tier)
1. Sign up at [aiven.io](https://aiven.io) and create a Free MySQL service.
2. Copy the host, port, database name, username, and password from the Aiven console.
3. In Render (Step 3), set:
   - `DB_CONNECTION=mysql`
   - `DB_HOST=<aiven-host>`
   - `DB_PORT=<aiven-port>`
   - `DB_DATABASE=defaultdb`
   - `DB_USERNAME=<aiven-user>`
   - `DB_PASSWORD=<aiven-password>`

---

### Step 3: Deploy Laravel Backend to Render (Free Tier via Docker)
1. Sign in to [render.com](https://render.com) -> **New +** -> **Web Service**.
2. Connect your GitHub repository.
3. Configure the service settings:
   - **Name:** `carwash-loyalty-api`
   - **Root Directory:** `backend`
   - **Runtime:** `Docker` (auto-detects `backend/Dockerfile`)
   - **Instance Type:** `Free`
   - **Health Check Path:** `/up`
4. Generate a Laravel `APP_KEY` locally using Node.js:
   ```bash
   node -e "console.log('base64:' + require('crypto').randomBytes(32).toString('base64'))"
   ```
5. Add these **Environment Variables** in Render:

| Variable | Value |
|---|---|
| `APP_NAME` | `CarWash Loyalty` |
| `APP_ENV` | `production` |
| `APP_DEBUG` | `false` |
| `APP_TIMEZONE` | `Africa/Cairo` |
| `APP_KEY` | `base64:<generated-key-from-step-4>` |
| `APP_URL` | `https://carwash-loyalty-api.onrender.com` *(your Render URL)* |
| `FRONTEND_URL` | `https://<your-vercel-app>.vercel.app` *(update after Step 4)* |
| `LOG_CHANNEL` | `stderr` |
| `DB_CONNECTION` | `pgsql` *(Neon)* or `mysql` *(Aiven)* |
| `DB_URL` | *(Neon connection string — or use `DB_HOST/PORT/DATABASE/USERNAME/PASSWORD` for Aiven)* |
| `DB_SSLMODE` | `require` *(if using Neon)* |
| `QUEUE_CONNECTION` | `sync` *(sends Web Push immediately on Render Free Tier without a paid background worker)* |
| `CACHE_STORE` | `database` |
| `SESSION_DRIVER` | `database` |
| `RUN_SEEDER` | `true` *(seeds default admin & 6 sample vehicles on first boot; safe to set back to `false` afterward)* |
| `VAPID_SUBJECT` | `mailto:admin@yourdomain.com` |
| `VAPID_PUBLIC_KEY` | `<your-vapid-public-key>` |
| `VAPID_PRIVATE_KEY` | `<your-vapid-private-key>` |

6. Click **Create Web Service**. Render will build the Docker image, cache config/routes, run `php artisan migrate --force`, seed the database, and start serving on `$PORT`.
7. Verify health: visit `https://<your-render-service>.onrender.com/up`.

> **Note on Render Free Tier:** Free web services spin down after 15 minutes of inactivity (~30s cold start on the next request). Setting `QUEUE_CONNECTION=sync` ensures broadcasts and reward notifications deliver immediately without needing a separate paid queue worker.

---

### Step 4: Deploy React Frontend to Vercel (Free Tier)
1. Sign in to [vercel.com](https://vercel.com) -> **Add New...** -> **Project**.
2. Import your GitHub repository.
3. Configure the project:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add **Environment Variables** in Vercel:

| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://<your-render-service>.onrender.com/api` |
| `VITE_PUBLIC_APP_URL` | `https://<your-vercel-app>.vercel.app` |

5. Click **Deploy**. Vercel automatically applies `frontend/vercel.json` so:
   - Visiting `/c/:token` or `/admin` directly on mobile never returns a 404.
   - `/sw.js` and `/manifest.json` are served directly with proper PWA headers over HTTPS.

---

### Step 5: Final Wiring & Verification
1. Copy your final Vercel HTTPS URL (e.g., `https://carwash-loyalty.vercel.app`).
2. Update `FRONTEND_URL` in **Render -> Environment** to that exact URL (no trailing slash) and redeploy Render so CORS, Sanctum, and push notification click-through links match your Vercel domain.
3. Also verify `VITE_PUBLIC_APP_URL` in **Vercel -> Settings -> Environment Variables** matches your Vercel domain (or leave it empty to auto-use `window.location.origin`), then trigger a Redeploy if changed.
4. Open `https://<your-vercel-app>.vercel.app/admin/login`:
   - Login: `admin@carwash.local` / `password123` (change password after first login!)
   - Staff PIN: `1234`
5. Click **QR** on any vehicle and scan it with your phone:
   - **Android Chrome:** Opens `/c/:token` -> tap **فعّل الإشعارات دلوقتي** -> tap **تثبيت** to add to Home Screen.
   - **iOS Safari (16.4+):** Opens `/c/:token` -> tap **Share -> Add to Home Screen** -> launch from Home Screen icon -> tap **فعّل الإشعارات دلوقتي**.
