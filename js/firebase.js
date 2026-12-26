// Cool Care — Shared Firebase Init, Auth UI Controller & Offline Sync Engine
// 100% Free Spark Tier: Email/Password Auth + Firestore (no Cloud Functions, no paid Storage)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { FIREBASE_CONFIG, COLLECTIONS, BILLING_COUNTER_DOC } from "./config.js";
import {
  readLocalRecords,
  writeLocalRecords,
  readPendingOps,
  writePendingOps,
  extractBillSequence,
  setStoredLastBillNo,
  getOfflineModePref,
  setOfflineModePref,
  clearCloudCache,
  esc,
} from "./utils.js";

let app = null;
let auth = null;
let db = null;
let initError = null;

try {
  app = initializeApp(FIREBASE_CONFIG);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (err) {
  initError = err;
  console.warn("Firebase initialization error:", err);
}

export { db, auth, initError };

export function getAuthErrorMessage(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a minute and try again.";
    case "auth/operation-not-allowed":
    case "auth/configuration-not-found":
      return "Email/Password sign-in is not enabled in Firebase Console yet. Tap 'Use Offline' to continue billing now, or follow the README setup steps.";
    case "auth/network-request-failed":
      return "No internet connection. Tap 'Use Offline' to keep billing locally.";
    default:
      return err?.message || "Sign-in failed. Please try again.";
  }
}

export async function fetchRemoteLastBillNo() {
  if (!db || !auth?.currentUser) return "";
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.counters, BILLING_COUNTER_DOC));
    if (snap.exists()) {
      const val = snap.data()?.lastBillNo || "";
      if (val) setStoredLastBillNo(val);
      return String(val);
    }
  } catch (err) {
    console.warn("Could not read remote bill counter:", err?.code || err?.message);
  }
  return "";
}

export async function pushRemoteLastBillNo(billNo) {
  const seq = extractBillSequence(billNo);
  if (!seq || !Number.isFinite(seq.num) || seq.num < 1) return;
  setStoredLastBillNo(billNo);
  if (!db || !auth?.currentUser) return;
  try {
    const ref = doc(db, COLLECTIONS.counters, BILLING_COUNTER_DOC);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? extractBillSequence(snap.data()?.lastBillNo || "") : null;
    if (!existing || seq.num > existing.num || seq.prefix !== existing.prefix) {
      await setDoc(ref, { lastBillNo: String(billNo).trim(), updatedAt: serverTimestamp() }, { merge: true });
    }
  } catch (err) {
    console.warn("Could not update remote bill counter:", err?.code || err?.message);
  }
}

// Push all unsynced local records and queued cloud updates/deletes to Firestore
export async function syncPendingChanges() {
  if (!db || !auth?.currentUser) {
    return { syncedCreates: 0, syncedOps: 0, remaining: readLocalRecords().length + Object.keys(readPendingOps()).length, error: null };
  }

  let syncedCreates = 0;
  let syncedOps = 0;
  let lastError = null;

  // 1. Push unsynced new local records
  const localRecords = readLocalRecords();
  const remainingLocal = [];
  for (const rec of localRecords) {
    try {
      const { id, isLocalOnly, hasPendingSync, createdAtMillis, ...payload } = rec;
      await addDoc(collection(db, COLLECTIONS.records), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      syncedCreates += 1;
      if (payload.billNo) {
        await pushRemoteLastBillNo(payload.billNo);
      }
    } catch (err) {
      lastError = err;
      remainingLocal.push(rec);
    }
  }
  writeLocalRecords(remainingLocal);

  // 2. Push queued cloud updates / deletes
  const ops = readPendingOps();
  const remainingOps = {};
  for (const [id, op] of Object.entries(ops)) {
    try {
      if (op.type === "delete") {
        await deleteDoc(doc(db, COLLECTIONS.records, id));
        syncedOps += 1;
      } else if (op.type === "update" && op.patch) {
        await updateDoc(doc(db, COLLECTIONS.records, id), op.patch);
        syncedOps += 1;
      }
    } catch (err) {
      // If a deleted doc is already gone in Firestore, clear the tombstone
      if (op.type === "delete" && err?.code === "not-found") {
        syncedOps += 1;
      } else {
        lastError = err;
        remainingOps[id] = op;
      }
    }
  }
  writePendingOps(remainingOps);

  return {
    syncedCreates,
    syncedOps,
    remaining: remainingLocal.length + Object.keys(remainingOps).length,
    error: lastError,
  };
}

// Reusable Auth & Account Modal (Email/Password + Use Offline + Sign Out)
export function mountAuthUI({ onStateChange, showToast }) {
  let modalOpen = false;
  let currentUser = null;
  let offlineMode = getOfflineModePref();
  let authResolved = false;

  // Inject modal once
  let overlay = document.getElementById("cc-auth-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "cc-auth-overlay";
    overlay.className = "hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4";
    overlay.innerHTML = `
      <div role="dialog" aria-modal="true" aria-labelledby="cc-auth-title"
        class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 p-5 sm:p-6 pb-8 sm:pb-6 space-y-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 id="cc-auth-title" class="text-lg font-extrabold text-slate-900">Owner Sign In</h2>
            <p class="text-xs text-slate-500 mt-0.5">Sync bills safely with Firebase (Free Spark tier).</p>
          </div>
          <button id="cc-auth-close" type="button" aria-label="Close sign in dialog"
            class="w-9 h-9 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-lg leading-none">&times;</button>
        </div>

        <div id="cc-auth-signed-in" class="hidden space-y-4">
          <div class="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-sm">
            <div class="text-xs font-bold uppercase tracking-wide text-emerald-700 mb-0.5">Signed In</div>
            <div id="cc-auth-email-display" class="font-semibold text-slate-900 break-all"></div>
          </div>
          <label class="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer select-none">
            <input id="cc-clear-cache-on-logout" type="checkbox" checked class="mt-0.5 rounded border-slate-300" />
            <span>Clear cached cloud records from this device on sign out (unsynced local bills are always kept).</span>
          </label>
          <button id="cc-auth-logout" type="button"
            class="w-full min-h-[46px] bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white font-bold rounded-xl text-sm transition-all">
            Sign Out
          </button>
        </div>

        <form id="cc-auth-form" class="space-y-3.5" novalidate>
          <div>
            <label for="cc-auth-email" class="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">Email</label>
            <input id="cc-auth-email" type="email" autocomplete="email" inputmode="email" required
              placeholder="owner@example.com"
              class="w-full min-h-[46px] border-2 border-slate-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 bg-white" />
          </div>
          <div>
            <label for="cc-auth-password" class="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">Password</label>
            <input id="cc-auth-password" type="password" autocomplete="current-password" required
              placeholder="Enter password"
              class="w-full min-h-[46px] border-2 border-slate-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 bg-white" />
          </div>
          <div id="cc-auth-error" class="hidden bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-xl px-3 py-2.5"></div>
          <div class="flex flex-col gap-2.5 pt-1">
            <button id="cc-auth-submit" type="submit"
              class="w-full min-h-[46px] bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold rounded-xl text-sm shadow-sm transition-all">
              Sign In &amp; Sync
            </button>
            <button id="cc-auth-offline" type="button"
              class="w-full min-h-[46px] border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold rounded-xl text-sm transition-colors">
              Use Offline (Local Bills Only)
            </button>
          </div>
          <div class="flex items-center justify-between pt-1">
            <button id="cc-auth-reset" type="button" class="text-xs font-semibold text-blue-600 hover:underline">
              Forgot password?
            </button>
            <span class="text-[11px] text-slate-400">No sign-up — owner account only</span>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);
  }

  const closeBtn = document.getElementById("cc-auth-close");
  const form = document.getElementById("cc-auth-form");
  const emailEl = document.getElementById("cc-auth-email");
  const passEl = document.getElementById("cc-auth-password");
  const errEl = document.getElementById("cc-auth-error");
  const submitBtn = document.getElementById("cc-auth-submit");
  const offlineBtn = document.getElementById("cc-auth-offline");
  const resetBtn = document.getElementById("cc-auth-reset");
  const signedInBox = document.getElementById("cc-auth-signed-in");
  const emailDisplay = document.getElementById("cc-auth-email-display");
  const logoutBtn = document.getElementById("cc-auth-logout");
  const clearCacheChk = document.getElementById("cc-clear-cache-on-logout");

  function setError(msg) {
    if (!msg) {
      errEl.textContent = "";
      errEl.classList.add("hidden");
    } else {
      errEl.textContent = msg;
      errEl.classList.remove("hidden");
    }
  }

  function syncModalView() {
    const titleEl = document.getElementById("cc-auth-title");
    if (currentUser) {
      titleEl.textContent = "Account";
      form.classList.add("hidden");
      signedInBox.classList.remove("hidden");
      emailDisplay.textContent = currentUser.email || currentUser.uid;
      closeBtn.classList.remove("hidden");
    } else {
      titleEl.textContent = "Owner Sign In";
      form.classList.remove("hidden");
      signedInBox.classList.add("hidden");
      closeBtn.classList.remove("hidden");
    }
  }

  function openModal() {
    modalOpen = true;
    setError("");
    syncModalView();
    overlay.classList.remove("hidden");
    if (!currentUser) {
      setTimeout(() => emailEl.focus(), 50);
    }
  }

  function closeModal() {
    modalOpen = false;
    overlay.classList.add("hidden");
  }

  function notify() {
    if (typeof onStateChange === "function") {
      onStateChange({ user: currentUser, offlineMode, authResolved, openModal });
    }
  }

  closeBtn.addEventListener("click", () => {
    if (!currentUser && !offlineMode) {
      offlineMode = true;
      setOfflineModePref(true);
      showToast?.("Using Offline mode. Bills are saved on this device.", "info");
      notify();
    }
    closeModal();
  });

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeBtn.click();
  });

  offlineBtn.addEventListener("click", () => {
    offlineMode = true;
    setOfflineModePref(true);
    closeModal();
    showToast?.("Offline mode enabled. Bills will be saved on this device.", "info");
    notify();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setError("");
    const email = emailEl.value.trim();
    const password = passEl.value;
    if (!email || !password) {
      setError("Please enter both email and password.");
      return;
    }
    if (!auth) {
      setError("Firebase could not start. Tap 'Use Offline' to continue.");
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = "Signing in...";
    try {
      await signInWithEmailAndPassword(auth, email, password);
      passEl.value = "";
      offlineMode = false;
      setOfflineModePref(false);
      closeModal();
      showToast?.("Signed in! Cloud sync enabled.");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In & Sync";
    }
  });

  resetBtn.addEventListener("click", async () => {
    setError("");
    const email = emailEl.value.trim();
    if (!email) {
      setError("Enter your owner email above, then tap 'Forgot password?'.");
      emailEl.focus();
      return;
    }
    if (!auth) {
      setError("Firebase is unavailable right now.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      showToast?.("Password reset email sent.", "info");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    }
  });

  logoutBtn.addEventListener("click", async () => {
    if (!auth) return;
    logoutBtn.disabled = true;
    try {
      if (clearCacheChk.checked) {
        clearCloudCache();
      }
      await signOut(auth);
      offlineMode = true;
      setOfflineModePref(true);
      closeModal();
      showToast?.("Signed out. Unsynced local bills remain on this device.", "info");
    } catch (err) {
      showToast?.("Could not sign out: " + (err?.code || "error"), "error");
    } finally {
      logoutBtn.disabled = false;
    }
  });

  // Escape closes modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalOpen) closeBtn.click();
  });

  if (auth) {
    onAuthStateChanged(auth, (user) => {
      currentUser = user || null;
      authResolved = true;
      if (currentUser) {
        offlineMode = false;
        setOfflineModePref(false);
        if (modalOpen) closeModal();
      } else if (!offlineMode) {
        // First visit / signed-out without choosing offline mode: prompt smoothly
        openModal();
      }
      syncModalView();
      notify();
    });
  } else {
    authResolved = true;
    offlineMode = true;
    notify();
  }

  return {
    openModal,
    closeModal,
    getUser: () => currentUser,
    isOfflineMode: () => offlineMode,
    renderAccountPill(targetEl) {
      if (!targetEl) return;
      if (currentUser) {
        targetEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 pulse-dot flex-shrink-0"></span><span class="truncate max-w-[110px] sm:max-w-[150px]">${esc(currentUser.email || "Synced")}</span>`;
        targetEl.title = `Signed in as ${currentUser.email || "owner"} — tap for account`;
        targetEl.className = "account-pill inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold bg-emerald-500/20 text-emerald-100 border border-emerald-300/30 hover:bg-emerald-500/30 transition-colors cursor-pointer";
      } else {
        targetEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0"></span><span>Offline &middot; Sign In</span>`;
        targetEl.title = "Using offline mode — tap to sign in and sync";
        targetEl.className = "account-pill inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold bg-amber-400/20 text-amber-100 border border-amber-300/40 hover:bg-amber-400/30 transition-colors cursor-pointer";
      }
    },
  };
}
