"use client";

import { useState, useSyncExternalStore } from "react";

function subscribeToPlatformChanges() {
  return () => {};
}

function isDesktopPlatform() {
  const mobile = /(Android|iPhone|iPad|iPod|Mobile)/i.test(navigator.userAgent);
  const ipadInDesktopMode = /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  return !mobile && !ipadInDesktopMode;
}

function getServerPlatformSnapshot() {
  return false;
}

export default function GpsPlatformWarning() {
  const [dismissed, setDismissed] = useState(false);
  const desktop = useSyncExternalStore(
    subscribeToPlatformChanges,
    isDesktopPlatform,
    getServerPlatformSnapshot,
  );

  if (!desktop || dismissed) return null;

  return (
    <div className="gps-warning" role="alert">
      <span>This looks like a computer. Laptops and PCs often lack GPS and may report a rough Wi-Fi or network location. Use a mobile phone with Precise Location enabled for the best result. You can choose a non-location check-in instead.</span>
      <button
        type="button"
        className="gps-warning__dismiss"
        aria-label="Dismiss computer location warning"
        onClick={() => setDismissed(true)}
      >
        ×
      </button>
    </div>
  );
}
