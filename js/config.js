// Cool Care — Shared Configuration (zero-build static app, Firebase Spark free tier)
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAjH542wVLJy7fVjlsgpw9I2DYRZENTr2I",
  authDomain: "cool-care-d0475.firebaseapp.com",
  projectId: "cool-care-d0475",
  storageBucket: "cool-care-d0475.firebasestorage.app",
  messagingSenderId: "835193930400",
  appId: "1:835193930400:web:d04ed01afa041529a9ffc5",
};

export const COLLECTIONS = {
  records: "service_records",
  counters: "counters",
};

export const BILLING_COUNTER_DOC = "billing";

export const STORAGE_KEYS = {
  lastBillNo: "coolcare_last_bill_no",
  localRecords: "coolcare_local_records",
  cachedRecords: "coolcare_cached_records",
  pendingOps: "coolcare_pending_ops",
  offlineMode: "coolcare_offline_mode",
};

export const BUSINESS_INFO = {
  name: "Cool Care",
  tagline: "AC Service & Installation",
  address: "32, Annadurai Street, Nadarmedu, Erode - 638 001.",
  phones: ["98432 13070", "95854 04011"],
};

export const WORK_OPTIONS = [
  "General Water Wash / Deep Cleaning",
  "New AC Fitting / Installation",
  "Gas Top-up / Refilling",
  "PCB / Motor Repair",
  "AC Dismantling / Shifting",
  "Copper Pipe & Insulation",
  "Capacitor Replacement",
  "Drain Pipe Cleaning / Service",
];

export const AC_BRANDS = [
  "Daikin",
  "LG",
  "Voltas",
  "Blue Star",
  "Carrier",
  "O General",
  "Hitachi",
  "Samsung",
  "Mitsubishi",
  "Lloyd",
  "Panasonic",
  "Godrej",
  "Whirlpool",
];

export const AC_TONNAGES = [
  "0.8 Ton",
  "1 Ton",
  "1.5 Ton",
  "2 Ton",
  "2.5 Ton",
  "3 Ton",
  "1.5 Ton Split",
  "2 Ton Split",
  "1.5 Ton Window",
];

export const FAVICON_DATA_URI =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
      '<rect width="32" height="32" rx="8" fill="#1d4ed8"/>' +
      '<g stroke="#fff" stroke-width="2" stroke-linecap="round">' +
      '<line x1="16" y1="5" x2="16" y2="27"/>' +
      '<line x1="5" y1="16" x2="27" y2="16"/>' +
      '<line x1="8.2" y1="8.2" x2="23.8" y2="23.8"/>' +
      '<line x1="8.2" y1="23.8" x2="23.8" y2="8.2"/>' +
      '</g>' +
      '<circle cx="16" cy="16" r="3" fill="#fff"/>' +
      '</svg>'
  );
