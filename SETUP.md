# Car Wash Digital Loyalty & Live Notification System — Setup Guide

Full-stack production setup for the **Laravel 11 REST API** (`/backend`) and **React 18 + TypeScript + Tailwind + PWA** (`/frontend`).

---

## 1. Prerequisites
- **PHP 8.2+** with `ext-gmp` or `ext-bcmath`, `ext-openssl`, `ext-pdo_mysql`, `ext-mbstring`
- **Composer 2.x**
- **MySQL 8.0+**
- **Node.js 20+** and **npm 10+**

---

## 2. Generate VAPID Keys (Web Push)
Generate a VAPID key pair once and store both keys in `backend/.env`:

```bash
npx web-push generate-vapid-keys
```

Copy the output values into `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` inside `backend/.env`.

---

## 3. Backend Setup (Laravel 11)
Initialize a standard Laravel 11 skeleton if bootstrapping from scratch, or merge `/backend` into a Laravel 11 project root:

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Configure MySQL & VAPID in `backend/.env`:
```env
APP_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173
DB_DATABASE=carwash_loyalty
DB_USERNAME=root
DB_PASSWORD=your_password
QUEUE_CONNECTION=database

VAPID_SUBJECT=mailto:admin@yourdomain.com
VAPID_PUBLIC_KEY=<your-public-key>
VAPID_PRIVATE_KEY=<your-private-key>
```

Install Sanctum & queue tables (if starting on a fresh Laravel 11 install), then run migrations & seeders:
```bash
php artisan install:api
php artisan make:queue-table
php artisan migrate --seed
```

### Default Seeded Credentials & Demo Cards
- **Admin Login:** `admin@carwash.local` / `password123`
- **4-Digit Staff PIN (for card-side redemption):** `1234`
- **Sample Customer QR Cards:**
  - Free Wash Ready: `http://localhost:5173/c/demo_free_ready_0001_toyota_corolla`
  - 1 Wash Away: `http://localhost:5173/c/demo_near_free_0002_hyundai_tucson`
  - Inactive (> 21 days): `http://localhost:5173/c/demo_inactive_0003_kia_sportage`

### Start API, Queue Worker & Scheduler
```bash
# Terminal 1: API Server
php artisan serve

# Terminal 2: Queue Worker (delivers queued broadcasts, reward & inactivity pushes)
php artisan queue:work --tries=3 --backoff=15

# Terminal 3: Scheduler (runs `loyalty:check-inactive` daily at 11:00)
php artisan schedule:work
```

In production, run `php artisan schedule:run` via cron every minute:
```cron
* * * * * cd /path/to/backend && php artisan schedule:run >> /dev/null 2>&1
```

Test the 21-day inactivity command manually anytime:
```bash
php artisan loyalty:check-inactive --dry-run
php artisan loyalty:check-inactive
```

---

## 4. Frontend Setup (React + Vite + PWA)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

For production builds:
```bash
npm run build
```
Serve `frontend/dist` behind HTTPS (required for Service Workers and Web Push in production).

---

## 5. iOS & Android PWA Web Push Notes
1. **HTTPS Required:** Web Push (`PushManager`) and Service Workers work on `http://localhost` during local development, and strictly require **HTTPS** in production.
2. **Android (Chrome / Edge):** Customers scan the QR code -> tap **"فعّل الإشعارات دلوقتي"** -> grant browser permission. They can also tap **"تثبيت"** to install the card to their home screen.
3. **iOS (Safari 16.4+):** Apple requires the web app to be installed to the Home Screen **before** Web Push permission can be requested:
   - Customer scans QR in Safari -> taps **Share** -> **Add to Home Screen**.
   - Opens the installed icon from the Home Screen -> taps **"فعّل الإشعارات دلوقتي"**.
   - The customer card UI automatically detects iOS Safari and displays these instructions in Arabic.

---

## 6. Extending Notification Channels (WhatsApp / SMS / Wallet)
All notification delivery goes through `App\Notifications\Channels\NotificationChannelInterface` (bound to `WebPushChannel` in `AppServiceProvider`). To add WhatsApp, SMS, or Apple/Google Wallet pass updates, implement `NotificationChannelInterface` (or a composite multi-channel dispatcher) and bind it in `AppServiceProvider` without modifying any controller.
