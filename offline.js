"use strict";

if (location.protocol !== "file:" && "serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {
    // All equipment remains usable in the currently loaded page.
  });
}
