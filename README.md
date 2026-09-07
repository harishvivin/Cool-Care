# ❄️ Cool Care — AC Service Dashboard

A production-ready, mobile-responsive web dashboard for **Cool Care AC Service & Installation**.  
Built as a zero-backend static SPA — just Firebase Firestore + a single HTML file, hostable on **GitHub Pages**.

---

## 🚀 Quick Start

### 1. Set Up Firebase

1. Go to [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. In the project, click **"Firestore Database"** → **Create database** → choose **Production mode** (or **Test mode** for development).
3. Go to **Project Settings** → **Your Apps** → click **`</>`** (Web) → register an app.
4. Copy your **SDK config** snippet.

### 2. Paste Your Config

Open `index.html` and find the clearly marked `firebaseConfig` block near the bottom of the file:

```js
// 🔥 FIREBASE CONFIGURATION
const firebaseConfig = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_PROJECT_ID.firebaseapp.com",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId:             "YOUR_APP_ID",
};
```

Replace every `YOUR_*` placeholder with your actual values.

### 3. Set Firestore Security Rules

In Firebase Console → Firestore → **Rules**, paste:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /service_records/{docId} {
      // Adjust these rules before going to production!
      allow read, write: if true;  // ⚠️ Open for development only
    }
  }
}
```

> **For production**, lock rules to authenticated users or a specific IP range.

### 4. Run Locally

Simply open `index.html` in your browser — or use a local server:

```bash
npx serve .
# or
python -m http.server 8080
```

---

## 🌐 Deploy to GitHub Pages

1. Push this folder to a GitHub repository.
2. Go to **Settings → Pages** → Source: **Deploy from branch** → `main` / `root`.
3. Your dashboard will be live at `https://<username>.github.io/<repo-name>/`.

> No build step required — it's pure HTML + CDN assets.

---

## ✨ Features

| Feature | Details |
|---|---|
| **Real-time sync** | `onSnapshot` listener — updates instantly across all devices |
| **Service entry form** | 8 fields, auto-dates (today + 90 days), required validation |
| **Desktop table** | 8 columns, sortable, truncated AC details with tooltip |
| **Mobile cards** | Left-border overdue highlight, full touch targets |
| **Payment toggle** | Click badge → instantly toggles Paid ↔ Pending in Firestore |
| **Service due alerts** | ⚠️ badge + red row highlight for any overdue records |
| **Delete confirmation** | Modal dialog before removing from Firestore |
| **WhatsApp reminder** | Pre-filled message with customer name + next service date |
| **Direct call link** | `tel:` links on every record |
| **Search** | Instant filter by customer name or phone |
| **Filter tabs** | All / Pending Bills / Service Due Now |
| **Stats bar** | Total, Pending count, Due count, Revenue collected |
| **Toast notifications** | Success / error / info feedback for every action |
| **Mobile form toggle** | "New Entry" button shows/hides form on mobile |

---

## 📁 File Structure

```
Cool Care/
├── index.html   ← Entire app (HTML + CSS + JS + Firebase)
└── README.md    ← This file
```

---

## 🔧 Firestore Collection Schema

Collection: `service_records`

| Field | Type | Description |
|---|---|---|
| `customerName` | string | Customer full name |
| `mobileNumber` | string | Phone number (digits only) |
| `acDetails` | string | AC unit description |
| `serviceType` | string | Type of service performed |
| `billAmount` | number | Bill in INR |
| `paymentStatus` | string | `"Paid"` or `"Pending"` |
| `serviceDate` | string | ISO date (YYYY-MM-DD) |
| `nextServiceDueDate` | string | ISO date (YYYY-MM-DD) |
| `createdAt` | timestamp | Firestore server timestamp |

---

## 🛡️ Security Notes

- **Never commit** real Firebase API keys to a public repository. Consider using environment variables if you add a build step.
- Lock Firestore rules to authenticated users before going live with real customer data.
- The WhatsApp link uses `wa.me/91{phone}` (India country code +91) — update if serving a different country.

---

*Built with ❤️ for Cool Care AC Services*

