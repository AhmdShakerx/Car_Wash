# Apple Wallet & Google Wallet Setup Guide (`carwash_backend`)

This guide covers activating **Native Apple Wallet (`.pkpass` + APNs live updates + ~100m geofence)** and **Native Google Wallet (Loyalty Class/Object JWT + REST PATCH + geofence)** on `/home/u882872934/domains/danadp.com/carwash_backend`.

> **Safety Note:** All certificate files and `.env` keys live strictly inside `carwash_backend/storage/app/wallet/`. Do **not** touch `dana_backend`.

---

## 1. Prepare Secure Wallet Storage Folders on Hostinger

SSH into Hostinger and create the private storage folders inside `carwash_backend`:

```bash
cd /home/u882872934/domains/danadp.com/carwash_backend
mkdir -p storage/app/wallet/apple storage/app/wallet/google
chmod -R 750 storage/app/wallet
```

---

## 2. Apple Wallet Setup (iOS `.pkpass` + APNs Background Updates)

### Step A — Create Pass Type ID & `.p12` Certificate
1. Sign in to [Apple Developer Portal -> Identifiers](https://developer.apple.com/account/resources/identifiers/list/passTypeId).
2. Click **+** -> **Pass Type IDs** -> register:
   - **Description:** `Dana Car Wash Loyalty`
   - **Identifier:** `pass.com.danadp.carwash`
3. Open your new Pass Type ID -> **Create Certificate**:
   - Generate a Certificate Signing Request (CSR) in macOS **Keychain Access** (*Certificate Assistant -> Request a Certificate From a Certificate Authority -> Saved to disk*) or via OpenSSL:
     ```bash
     openssl req -new -newkey rsa:2048 -nodes -keyout pass.key -out pass.csr -subj "/CN=Dana Car Wash Pass/C=EG"
     ```
   - Upload `pass.csr` to Apple Developer Portal and download `pass.cer`.
4. Convert `pass.cer` + `pass.key` into `pass.p12` (or export `.p12` from Keychain Access with a password):
   ```bash
   openssl x509 -in pass.cer -inform DER -out pass_cert.pem
   openssl pkcs12 -export -out pass.p12 -inkey pass.key -in pass_cert.pem -passout pass:YOUR_STRONG_P12_PASSWORD
   ```
5. Download **Apple Worldwide Developer Relations (WWDR) G4** certificate and convert it to PEM:
   ```bash
   curl -fsSL https://www.apple.com/certificateauthority/AppleWWDRCAG4.cer -o AppleWWDRCAG4.cer
   openssl x509 -inform DER -in AppleWWDRCAG4.cer -out AppleWWDRCAG4.pem
   ```

### Step B — Upload to `carwash_backend` & Activate `.env`
Place both files in:
- `/home/u882872934/domains/danadp.com/carwash_backend/storage/app/wallet/apple/pass.p12`
- `/home/u882872934/domains/danadp.com/carwash_backend/storage/app/wallet/apple/AppleWWDRCAG4.pem`

Update `/home/u882872934/domains/danadp.com/carwash_backend/.env`:
```env
APPLE_WALLET_ENABLED=true
APPLE_PASS_TYPE_ID=pass.com.danadp.carwash
APPLE_TEAM_ID=YOUR_10_CHAR_APPLE_TEAM_ID
APPLE_ORG_NAME="Dana Car Wash"
APPLE_CERT_P12_PATH=/home/u882872934/domains/danadp.com/carwash_backend/storage/app/wallet/apple/pass.p12
APPLE_CERT_PASSWORD="YOUR_STRONG_P12_PASSWORD"
APPLE_WWDR_CERT_PATH=/home/u882872934/domains/danadp.com/carwash_backend/storage/app/wallet/apple/AppleWWDRCAG4.pem
APPLE_APNS_PRODUCTION=true
APPLE_WEB_SERVICE_URL=https://wash.danadp.com
```

> **How Automatic Apple Updates & Geofencing Work:**
> - Every `.pkpass` embeds `webServiceURL` (`https://wash.danadp.com/api/wallet/apple`) and your Admin-configured `locations` + `maxDistance` (default **100m**).
> - When an iPhone adds the pass, iOS automatically registers its APNs token via `POST /api/wallet/apple/v1/devices/...`.
> - Whenever a cashier logs a wash, redeems a reward, or updates geofence/offers in Admin Settings, Laravel pushes an HTTP/2 APNs background update using `pass.p12`, causing iOS Wallet to fetch the updated pass immediately.

---

## 3. Google Wallet Setup (Android Loyalty JWT + REST PATCH)

### Step A — Create Issuer Account & Service Account JSON
1. Open [Google Pay & Wallet Console](https://pay.google.com/business/console) -> **Google Wallet API** -> copy your numeric **Issuer ID** (e.g., `3388000000012345678`).
2. Open [Google Cloud Console](https://console.cloud.google.com/):
   - Enable the **Google Wallet API** (`walletobjects.googleapis.com`).
   - Go to **IAM & Admin -> Service Accounts -> Create Service Account** (e.g. `carwash-wallet-signer`).
   - Open the Service Account -> **Keys -> Add Key -> Create new key -> JSON** -> download `service-account.json`.
3. Back in **Google Pay & Wallet Console -> Users -> Invite a user**:
   - Paste the Service Account `client_email` (e.g. `carwash-wallet-signer@your-project.iam.gserviceaccount.com`).
   - Grant **Developer** access.

### Step B — Upload to `carwash_backend` & Activate `.env`
Upload the JSON key to:
- `/home/u882872934/domains/danadp.com/carwash_backend/storage/app/wallet/google/service-account.json`

Update `/home/u882872934/domains/danadp.com/carwash_backend/.env`:
```env
GOOGLE_WALLET_ENABLED=true
GOOGLE_WALLET_ISSUER_ID=3388000000012345678
GOOGLE_WALLET_CLASS_SUFFIX=carwash_loyalty_v1
GOOGLE_WALLET_SERVICE_ACCOUNT_JSON=/home/u882872934/domains/danadp.com/carwash_backend/storage/app/wallet/google/service-account.json
GOOGLE_WALLET_ISSUER_NAME="Dana Car Wash"
GOOGLE_WALLET_PROGRAM_NAME="بطاقة الولاء الرقمية"
GOOGLE_WALLET_LOGO_URL=https://carwash-azure.vercel.app/icon.svg
```

---

## 4. Reload Config & Verify

```bash
cd /home/u882872934/domains/danadp.com/carwash_backend
php artisan config:clear
php artisan config:cache
```

1. Log in to `https://carwash-azure.vercel.app/admin/settings`:
   - Confirm both **Apple Wallet: مفعّل** and **Google Wallet: مفعّل** badges turn green.
   - Enter your Car Wash GPS coordinates (or click **استخدام موقعي الحالي**) and set radius to `100` meters.
   - Click **حفظ الإعدادات**.
2. Scan any customer QR code on iPhone (Safari) or Android (Chrome) -> tap **Add to Apple Wallet** or **Save to Google Wallet**.
