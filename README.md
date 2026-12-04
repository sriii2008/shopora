# SHOPORA — Full-Stack Shopping Web App

Mobile-first Indian retail storefront built with React, TypeScript, Tailwind CSS, Express, SQLite (`node:sqlite`), and Firebase Authentication.

## Storefront Capabilities

- **5 Browser Routes**:
  - `/` — Home storefront with instant search, 5 departments (`Electronics`, `Fashion`, `Bags & Accessories`, `Home & Living`, `Sports & Fitness`), 21 real general merchandise products, and guest bag/wishlist persistence.
  - `/product/:id` — Product detail view with gallery switching, category specifications, image credits, `Add to bag`, `Buy now` (isolated checkout preserving unrelated bag items), and real customer reviews.
  - `/orders` — Address-first Indian simulated checkout (`Recipient`, `House / flat`, `Street`, `Locality`, `City`, `State`, 6-digit Indian PIN code), server-computed integer-paise quotes (`₹40` below `₹999`, free from `₹999`), idempotent order placement, and expandable order receipts.
  - `/login` — Google Sign-In, `@gmail.com` & password (sign in, registration verification link, reset email), and `+91` Phone SMS OTP with credential linking on the same Firebase UID.
  - `/profile` — Editable display name, Gmail/password/phone management with re-authentication, saved Indian addresses, synchronized wishlist, and `Light` / `Dark` / `System` theme selector.

## Architecture & Persistence

- **Backend**: Express server (`server.ts`) serving both `/api/*` endpoints and the Vite SPA on port `3000`.
- **Database**: Persistent SQLite database (`backend/data/shopora.sqlite`) powered by Node's built-in `node:sqlite` (`DatabaseSync`). Tables: `products`, `users`, `cart_items`, `wishlist_items`, `addresses`, `orders`, `order_items`, `reviews`.
- **Automatic Seeding**: On startup, `ShoporaStore` idempotently seeds `products` from `catalog/catalog.json` while preserving stock updates and user records.
- **Catalog Provenance**: Real general merchandise photographs downloaded locally into `backend/public/catalog-images/` from verified Wikimedia Commons open-license file pages. Image credits, authors, and license links are stored in `catalog/credits.json` and exposed discreetly on Product Details.

## Running Locally (VS Code)

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

- `npm run dev` — Run Express API + Vite dev middleware on port `3000`
- `npm run build` — Build production client assets into `dist/`
- `npm run start` — Start Express server on port `3000`
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm run test:backend` — Run backend domain, checkout, idempotency, and SQLite persistence tests (`tsx --test backend/domain.test.ts`)
- `npm run import:catalog` — Re-download Wikimedia Commons catalog photos and rebuild `catalog/catalog.json` & `catalog/credits.json`

## Android APK (Capacitor)

The Android app uses package ID `com.shopora.app` and loads the production web build in its WebView. `.env.production` sets `VITE_API_BASE_URL` to the live Express service so API requests and catalog image paths resolve outside the local WebView.

After installing Android Studio and its Android SDK:

```powershell
npm install
npm run build
npx cap sync android
npx cap open android
```

Get the debug signing fingerprints with `Set-Location android; .\gradlew signingReport`. Register the Android app and fingerprints in Firebase, and authorize `localhost` under Authentication domains. Build a debug APK in Android Studio; it is written to `android\app\build\outputs\apk\debug\app-debug.apk`.

## Firebase Authentication Setup

Client public configuration is read from `firebase-applet-config.json` (or `VITE_FIREBASE_*` environment variables). Server-side verification uses `firebase-admin/auth` (`verifyIdToken`).

To test live Google Sign-In, Gmail verification, and `+91` SMS OTP:
1. Open the Firebase Console for project `gen-lang-client-0158011994` (or your own project in `firebase-applet-config.json`).
2. Under **Authentication → Sign-in method**, enable **Google**, **Email/Password**, and **Phone**.
3. Under **Authentication → Settings → Authorized domains**, ensure `localhost` and your hosted/preview domain are listed.
4. Add `SHOPORA_FREE_DELIVERY_THRESHOLD_PAISE` (default `99900`) and `SHOPORA_DELIVERY_FEE_PAISE` (default `4000`) to `.env` if you want to adjust delivery pricing rules.
