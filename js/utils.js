// Cool Care — Shared Date, Formatting, Escaping, Phone & Storage Utilities
import { STORAGE_KEYS } from "./config.js";

// --- Local-timezone-safe date helpers (fixes UTC/IST off-by-one bug) ---

export function toLocalISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO() {
  return toLocalISO(new Date());
}

export function parseLocalDate(iso) {
  if (!iso || typeof iso !== "string") return null;
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function addMonthsISO(baseISO, months) {
  const count = parseInt(months, 10);
  if (!count || count <= 0) return "";
  const base = parseLocalDate(baseISO) || new Date();
  const targetDay = base.getDate();
  const result = new Date(base.getFullYear(), base.getMonth() + count, 1);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(targetDay, lastDay));
  return toLocalISO(result);
}

export function isOverdue(iso) {
  return Boolean(iso && iso <= todayISO());
}

export function fmtSlashDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

export function fmtLongDate(iso) {
  const dt = parseLocalDate(iso);
  if (!dt) return "—";
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// --- Formatting & Escaping ---

export function fmtMoney(n) {
  const val = Number(n) || 0;
  return val.toLocaleString("en-IN", {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function fmtRupee(n) {
  if (n == null || n === "") return "—";
  return `₹${fmtMoney(n)}`;
}

// Escapes all HTML special characters including quotes for safe attribute interpolation
export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// --- Phone & WhatsApp helpers ---

export function normalizeIndianPhone(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return digits;
}

export function telHref(raw) {
  const digits = String(raw ?? "").replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
}

export function buildWhatsAppURL(rec) {
  const waDigits = normalizeIndianPhone(rec.mobileNumber);
  if (!waDigits) return "";
  const name = (rec.customerName || "Customer").trim();
  const text = rec.nextServiceDueDate
    ? `Hi ${name}! Greetings from *Cool Care AC Services*. Your AC is due for its next service on *${fmtLongDate(rec.nextServiceDueDate)}*. Please reply or call us to book your appointment. -- Cool Care Team`
    : `Hi ${name}! Greetings from *Cool Care AC Services*. Thank you for choosing us${rec.billNo ? ` (Bill #${rec.billNo})` : ""}. Please reply or call us whenever you need AC service or support! -- Cool Care Team`;
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
}

// --- Bill number helpers (supports prefixes like CC-101) ---

export function extractBillSequence(val) {
  const str = String(val ?? "").trim();
  const match = str.match(/^(.*?)(\d+)(\D*)$/);
  if (!match) return null;
  return {
    prefix: match[1],
    digits: match[2],
    num: parseInt(match[2], 10),
    suffix: match[3],
  };
}

export function incrementBillNo(val) {
  const seq = extractBillSequence(val);
  if (!seq || !Number.isFinite(seq.num) || seq.num < 1) return "101";
  const nextDigits = String(seq.num + 1).padStart(seq.digits.length, "0");
  return `${seq.prefix}${nextDigits}${seq.suffix}`;
}

export function getStoredLastBillNo() {
  try {
    return localStorage.getItem(STORAGE_KEYS.lastBillNo) || "";
  } catch {
    return "";
  }
}

export function setStoredLastBillNo(val) {
  const seq = extractBillSequence(val);
  if (!seq || !Number.isFinite(seq.num) || seq.num < 1) return;
  try {
    const prev = extractBillSequence(localStorage.getItem(STORAGE_KEYS.lastBillNo) || "");
    if (!prev || seq.num >= prev.num || seq.prefix !== prev.prefix) {
      localStorage.setItem(STORAGE_KEYS.lastBillNo, String(val).trim());
    }
  } catch {}
}

export function getSuggestedNextBillNo(remoteLastBillNo = "") {
  const localRaw = getStoredLastBillNo();
  const localSeq = extractBillSequence(localRaw);
  const remoteSeq = extractBillSequence(remoteLastBillNo);
  if (localSeq && remoteSeq) {
    return incrementBillNo(remoteSeq.num >= localSeq.num ? remoteLastBillNo : localRaw);
  }
  if (remoteSeq) return incrementBillNo(remoteLastBillNo);
  if (localSeq) return incrementBillNo(localRaw);
  return "101";
}

// --- Safe localStorage JSON helpers ---

export function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readLocalRecords() {
  const data = readStorage(STORAGE_KEYS.localRecords, []);
  return Array.isArray(data) ? data : [];
}

export function writeLocalRecords(list) {
  return writeStorage(STORAGE_KEYS.localRecords, list);
}

export function readCachedRecords() {
  const data = readStorage(STORAGE_KEYS.cachedRecords, []);
  return Array.isArray(data) ? data : [];
}

export function writeCachedRecords(list) {
  return writeStorage(STORAGE_KEYS.cachedRecords, list);
}

export function readPendingOps() {
  const data = readStorage(STORAGE_KEYS.pendingOps, {});
  return data && typeof data === "object" && !Array.isArray(data) ? data : {};
}

export function writePendingOps(ops) {
  return writeStorage(STORAGE_KEYS.pendingOps, ops);
}

export function setPendingOp(id, op) {
  const ops = readPendingOps();
  if (op === null) {
    delete ops[id];
  } else {
    ops[id] = op;
  }
  writePendingOps(ops);
}

export function getOfflineModePref() {
  try {
    return localStorage.getItem(STORAGE_KEYS.offlineMode) === "true";
  } catch {
    return false;
  }
}

export function setOfflineModePref(enabled) {
  try {
    if (enabled) localStorage.setItem(STORAGE_KEYS.offlineMode, "true");
    else localStorage.removeItem(STORAGE_KEYS.offlineMode);
  } catch {}
}

export function countPendingSyncItems() {
  return readLocalRecords().length + Object.keys(readPendingOps()).length;
}

export function clearCloudCache() {
  try {
    localStorage.removeItem(STORAGE_KEYS.cachedRecords);
    localStorage.removeItem(STORAGE_KEYS.pendingOps);
  } catch {}
}

// --- Record timestamp & merge helpers ---

export function getRecordSortMillis(rec) {
  if (!rec) return 0;
  if (typeof rec.createdAtMillis === "number") return rec.createdAtMillis;
  if (rec.createdAt && typeof rec.createdAt.toMillis === "function") return rec.createdAt.toMillis();
  if (rec.createdAt && typeof rec.createdAt.seconds === "number") return rec.createdAt.seconds * 1000;
  if (rec.createdAtISO) {
    const t = Date.parse(rec.createdAtISO);
    if (Number.isFinite(t)) return t;
  }
  if (rec.serviceDate) {
    const dt = parseLocalDate(rec.serviceDate);
    if (dt) return dt.getTime();
  }
  return 0;
}

export function serializeCloudDoc(id, data) {
  const createdAtMillis =
    data.createdAt && typeof data.createdAt.toMillis === "function"
      ? data.createdAt.toMillis()
      : typeof data.createdAtMillis === "number"
        ? data.createdAtMillis
        : null;
  const { createdAt, ...rest } = data;
  return {
    id,
    ...rest,
    createdAtMillis,
  };
}

export function sortRecords(records, mode = "newest") {
  const copy = [...records];
  copy.sort((a, b) => {
    switch (mode) {
      case "oldest":
        return getRecordSortMillis(a) - getRecordSortMillis(b);
      case "service_date":
        return (b.serviceDate || "").localeCompare(a.serviceDate || "") ||
          getRecordSortMillis(b) - getRecordSortMillis(a);
      case "amount_desc":
        return (Number(b.billAmount) || 0) - (Number(a.billAmount) || 0);
      case "name_asc":
        return (a.customerName || "").localeCompare(b.customerName || "", "en-IN", { sensitivity: "base" });
      case "newest":
      default: {
        const diff = getRecordSortMillis(b) - getRecordSortMillis(a);
        if (diff !== 0) return diff;
        const seqA = extractBillSequence(a.billNo)?.num || 0;
        const seqB = extractBillSequence(b.billNo)?.num || 0;
        return seqB - seqA;
      }
    }
  });
  return copy;
}

export function mergeRecords(cloudRecords) {
  const pendingOps = readPendingOps();
  const localRecords = readLocalRecords().map((r) => ({ ...r, isLocalOnly: true }));
  const seenLocalIds = new Set(localRecords.map((r) => r.id));

  const mergedCloud = [];
  for (const rec of cloudRecords) {
    if (seenLocalIds.has(rec.id)) continue;
    const op = pendingOps[rec.id];
    if (op?.type === "delete") continue;
    if (op?.type === "update" && op.patch) {
      mergedCloud.push({ ...rec, ...op.patch, hasPendingSync: true });
    } else {
      mergedCloud.push(rec);
    }
  }

  return sortRecords([...localRecords, ...mergedCloud], "newest");
}

export function findRecordById(id) {
  if (!id) return null;
  const all = mergeRecords(readCachedRecords());
  return all.find((r) => r.id === id) || null;
}

export function deriveRecordItems(rec) {
  if (Array.isArray(rec?.items) && rec.items.length > 0) {
    return rec.items.map((it) => ({
      description: String(it.description ?? ""),
      qty: Number(it.qty) > 0 ? Number(it.qty) : 1,
      price: it.price !== undefined && it.price !== null && it.price !== "" ? String(it.price) : "",
    }));
  }
  const desc = rec?.serviceType ? String(rec.serviceType) : "";
  const price = rec?.billAmount != null && rec.billAmount !== "" ? String(rec.billAmount) : "";
  return [{ description: desc, qty: 1, price }];
}

export function splitLegacyAcDetails(acDetails) {
  const raw = String(acDetails ?? "").trim();
  if (!raw) return { brand: "", tonnage: "" };
  const idx = raw.indexOf(" - ");
  if (idx === -1) return { brand: raw, tonnage: "" };
  return {
    brand: raw.slice(0, idx).trim(),
    tonnage: raw.slice(idx + 3).trim(),
  };
}

// --- Toast helper (never overwrites responsive positioning classes) ---

export function createToaster(toastId = "toast", msgId = "toast-msg") {
  let timer;
  return function showToast(msg, type = "success", duration = 3500) {
    const el = document.getElementById(toastId);
    const msgEl = document.getElementById(msgId);
    if (!el || !msgEl) return;
    msgEl.textContent = msg;
    el.dataset.type = type;
    el.classList.add("toast-visible");
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove("toast-visible"), duration);
  };
}
