"use strict";

if (location.protocol !== "file:") {
  const notice = document.getElementById("offline-status");
  if ("serviceWorker" in navigator && window.isSecureContext) {
    notice.textContent = "Preparing offline equipment…";
    navigator.serviceWorker.register("./sw.js").then(async registration => {
      const installing = registration.installing;
      if (installing) {
        installing.addEventListener("statechange", () => {
          if (installing.state === "redundant" && !registration.active) {
            notice.textContent = "Offline setup failed. Reload while connected.";
          }
        });
      }
      await navigator.serviceWorker.ready;
      notice.textContent = "No network required for core functions.";
    }).catch(() => {
      notice.textContent = "Offline setup failed. Reload while connected.";
    });
  } else {
    notice.textContent = "Offline installation requires a secure connection.";
  }
}
