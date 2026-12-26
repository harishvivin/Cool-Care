# Cool Care — AC Service Billing & Records

A **zero-cost, zero-build static web app** for **Cool Care AC Service & Installation** (hosted on **GitHub Pages** and backed by the **Firebase Spark Free Tier**).

---

## Free Tier Guarantee (No Paid Plans Needed)

Everything runs 100% on free services:

| Service | Plan | Usage |
|---|---|---|
| **GitHub Pages** | Free | Static HTML / CSS / ES modules (no build step) |
| **Firebase Authentication** | Spark (Free) | Single owner Email/Password sign-in (50,000 MAU free) |
| **Cloud Firestore** | Spark (Free) | `service_records` + `counters/billing` (50k reads / 20k writes / 20k deletes per day, 1 GiB storage) |

No Cloud Functions, no Firebase Storage, and no Blaze billing account required.

---

## File Structure

```
Cool Care/
├── index.html        # Generate / Edit Service Bill + Live A4 Preview + PDF Download
├── records.html      # Real-time Service Records dashboard (search, sort, filter, actions)
├── bill.html         # Legacy redirect to index.html (preserves query string & hash)
├── manifest.json     # PWA web app manifest (standalone full-screen install)
├── sw.js             # Lightweight service worker (GitHub Pages subpath-safe offline shell)
├── firestore.rules   # Copy-paste owner-only Firestore Security Rules
├── icons/            # PNG app icons (192, 512, maskable 512, apple-touch-icon 180)
├── css/
│   └── styles.css    # Shared mobile-first styles, safe-area padding, print & toast CSS
├── js/
│   ├── config.js     # Firebase config, business info, dropdown options, storage keys
│   ├── utils.js      # IST-safe dates, escaping, formatting, bill counter, merge/sort helpers
│   ├── firebase.js   # Firebase init, Auth modal (with Use Offline), sync queue engine
│   ├── pdf.js        # A4 vector PDF generator (jsPDF 2.5.1, multi-page headers)
│   ├── pwa.js        # Service worker registration & Android Install App banner
│   └── signature.js  # Preserved authorised signatory PNG data URI
└── README.md
```

---

## One-Time Firebase Setup (Owner-Only Security)

1. Open [Firebase Console](https://console.firebase.google.com/) and select your project (`cool-care-d0475`, or your own project).
2. **Enable Email/Password Sign-In:**
   - Go to **Authentication → Sign-in method → Email/Password** → turn **Enable** on → **Save**.
   - Under **Authentication → Settings → User actions**, you can uncheck **Enable create (sign-up)** so strangers cannot create accounts.
3. **Create Your Owner Account:**
   - Go to **Authentication → Users → Add user**.
   - Enter your email and a strong password.
   - Copy the generated **User UID**.
4. **Lock Down Firestore Rules:**
   - Go to **Firestore Database → Rules**.
   - Paste the contents of [`firestore.rules`](firestore.rules).
   - Replace `REPLACE_WITH_OWNER_UID` with the UID you copied (or use the commented email rule).
   - Click **Publish**.
5. **Update Config (only if using a different Firebase project):**
   - Edit `FIREBASE_CONFIG` in [`js/config.js`](js/config.js).

> **Before completing Auth setup (or without internet):** tap **Use Offline (Local Bills Only)** in the sign-in dialog. You can immediately create bills, download PDFs, and print. Bills and edits stay safely in the browser and automatically offer **Sync Now** after you sign in.

---

## Features

- **Generate & Edit Bills (`index.html`):**
  - Mobile-first **Fill Bill / Preview Bill** tabs with sticky bottom total + Download PDF bar.
  - Safe-area padding (`viewport-fit=cover`) and `16px` mobile inputs to avoid iOS auto-zoom.
  - AC brand & tonnage dropdowns with manual `"Other"` inputs.
  - Multiple work-item rows with sequential preview & PDF numbering.
  - Exact A4 vector PDF download (`Cool Care bill no <billNo>.pdf`) with repeated headers on multi-page bills.
  - **Duplicate protection:** disables Download while saving, tracks the newly saved record so fixing a typo updates that bill instead of creating a duplicate, and lets you tap **+ New Bill** for the next customer.
  - Cross-device bill counter (`counters/billing`) with `localStorage` fallback and prefix support (e.g., `CC-101` → `CC-102`).
  - Default **Next Service Due** is `No Reminder`; existing custom reminder dates are preserved when editing.
- **Service Records (`records.html`):**
  - Real-time Firestore sync (with live unordered listener fallback) + offline caching.
  - Pending-sync queue & delete tombstones so offline payment toggles/deletes persist across reloads and sync when back online.
  - Search by name, address, phone, AC details, work done, or bill number.
  - Filter tabs (`All` / `Pending` / `Due`) and sort selector (`Newest First`, `Oldest First`, `Service Date`, `Highest Amount`, `Name A–Z`).
  - One-tap **Paid / Pending** toggle, **Bill** (opens `index.html?edit=<id>` with full line-item breakdown), **Call**, **WhatsApp** (smart Indian phone normalization & reminder vs. thank-you message when no reminder date is set), and **Delete** confirmation sheet.

---

## Install as a Phone App (Free — No Play Store Needed)

This site is a **Progressive Web App (PWA)** configured for GitHub Pages subpaths:

- **Android (Chrome):** Open your GitHub Pages link → tap **Install** on the Cool Care banner (or `⋮` menu → **Install app** / **Add to Home screen**). It installs as a standalone full-screen app with its own icon and updates automatically whenever you push to GitHub.
- **iPhone (Safari):** Open the link → tap **Share** → **Add to Home Screen**.

---

## Local Testing

Because ES modules (`type="module"`) are blocked on `file://` in most browsers, serve the folder locally:

```bash
python -m http.server 8080
# or
npx serve .
```

Then open `http://localhost:8080`.

---

## Deploy to GitHub Pages

1. Push the repository to GitHub (`main` branch).
2. Go to **Settings → Pages → Build and deployment**:
   - Source: **Deploy from a branch**
   - Branch: `main` / `/ (root)`
3. Your site is live at `https://<username>.github.io/<repo-name>/`.

---

## Firestore Schema

**Collection: `service_records`**

| Field | Type | Description |
|---|---|---|
| `billNo` | string | Bill number (e.g., `"101"` or `"CC-101"`) |
| `customerName` | string | First line of the `To` field |
| `customerAddress` | string | Full multi-line `To` field |
| `mobileNumber` | string | Customer phone number |
| `acBrand` | string | AC brand name |
| `acTonnage` | string | AC tonnage / type |
| `acDetails` | string | Combined `"Brand - Tonnage"` string |
| `serviceType` | string | Comma-joined work summary (for search & legacy records) |
| `items` | array | Line items: `[{ description, qty, price }]` |
| `billAmount` | number | Grand total in INR |
| `paymentStatus` | string | `"Paid"` or `"Pending"` |
| `serviceDate` | string | Local ISO date (`YYYY-MM-DD`) |
| `nextServiceDueDate` | string | Local ISO date (`YYYY-MM-DD`) or `""` |
| `createdAt` | timestamp | Firestore server timestamp |

**Document: `counters/billing`** — `{ lastBillNo: string, updatedAt: timestamp }`

---

## Security Notes

- **Firebase web config (`apiKey`, etc.)** in `js/config.js` is a public project identifier—actual security comes from **Firebase Auth + `firestore.rules`**. Never leave `allow read, write: if true;` in production.
- **Authorised signature image** (`js/signature.js`) is intentionally kept inside the static app per project requirements so PDFs work identically offline and online. If your GitHub repository or Pages URL is public, anyone can view that image asset.
- **Currency display:** HTML pages show `₹`, while generated PDFs use `Rs.` because jsPDF's built-in Helvetica font does not include the `₹` glyph.
- **Tailwind Play CDN** is kept to preserve a zero-build static deployment for GitHub Pages.
