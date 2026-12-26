// Cool Care — PWA Service Worker Registration & Install Prompt UI
// Works on GitHub Pages subpaths (./sw.js) with zero build step.
const INSTALL_DISMISSED_KEY = "coolcare_install_dismissed_at";
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function isStandaloneMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function isDismissedRecently() {
  try {
    const raw = Number(localStorage.getItem(INSTALL_DISMISSED_KEY) || 0);
    return raw > 0 && Date.now() - raw < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function markDismissed() {
  try {
    localStorage.setItem(INSTALL_DISMISSED_KEY, String(Date.now()));
  } catch {}
}

export function initPWA({ showToast } = {}) {
  // Register service worker on http(s) origins
  if ("serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js", { scope: "./" })
        .catch((err) => console.warn("Service worker registration failed:", err));
    });

    let notifiedUpdate = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hadController && !notifiedUpdate) {
        notifiedUpdate = true;
        showToast?.("App updated — reopen Cool Care anytime for the latest version.", "info", 4500);
      }
    });
  }

  if (isStandaloneMode()) return;

  let deferredPrompt = null;
  const banner = document.getElementById("pwa-install-banner");
  const installBtn = document.getElementById("pwa-install-btn");
  const dismissBtn = document.getElementById("pwa-install-dismiss");

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (banner && !isDismissedRecently()) {
      banner.classList.remove("hidden");
    }
  });

  installBtn?.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        banner?.classList.add("hidden");
      }
    } catch {}
    deferredPrompt = null;
  });

  dismissBtn?.addEventListener("click", () => {
    banner?.classList.add("hidden");
    markDismissed();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    banner?.classList.add("hidden");
    showToast?.("Cool Care installed on your phone!", "success");
  });
}
