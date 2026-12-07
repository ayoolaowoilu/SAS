"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

interface LiveAttendanceQrProps {
  code: string;
}

export default function LiveAttendanceQr({ code }: LiveAttendanceQrProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const requestInProgress = useRef(false);

  useEffect(() => {
    let active = true;

    async function refreshQr() {
      if (requestInProgress.current) return;
      requestInProgress.current = true;
      try {
        const response = await fetch(`/api/attendance/${encodeURIComponent(code)}/qr-token`, {
          cache: "no-store",
        });
        const result = await response.json() as { error?: string; token?: string };
        if (!response.ok) throw new Error(result.error || "Could not load a live QR code.");
        if (!result.token) throw new Error("The server did not return a QR token.");

        const checkInUrl = new URL(`/session/${encodeURIComponent(code)}`, window.location.origin);
        checkInUrl.hash = new URLSearchParams({ qr: result.token }).toString();
        if (active) {
          setValue(checkInUrl.toString());
          setError("");
        }
      } catch (refreshError) {
        if (active) {
          setError(refreshError instanceof Error ? refreshError.message : "Could not refresh the QR code.");
        }
      } finally {
        requestInProgress.current = false;
      }
    }

    void refreshQr();
    const timer = window.setInterval(() => { void refreshQr(); }, 10_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [code]);

  return (
    <section className="activity-location-panel live-attendance-qr" aria-labelledby="live-qr-title">
      <div>
        <strong id="live-qr-title">Live QR check-in</strong>
        <p className="form-note">Display this code for attendees to scan with their phone camera. It refreshes automatically; attendees should submit promptly after scanning.</p>
      </div>
      {value ? (
        <div className="live-attendance-qr__image">
          <QRCodeSVG value={value} size={240} level="M" title="Rotating attendance check-in QR code" />
        </div>
      ) : (
        <p className="form-note" role={error ? "alert" : "status"}>{error || "Preparing the live QR code…"}</p>
      )}
      {error && value && <p className="form-note" role="alert">{error} The displayed code may expire; wait for it to refresh before scanning.</p>}
      <p className="form-note">QR check-in does not require GPS. Scanned codes expire after about one minute; a screenshot or live share can still be passed on during that time.</p>
    </section>
  );
}
