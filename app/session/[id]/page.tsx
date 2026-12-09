"use client";

import { FormEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "../../components/navbar";
import ShareAttendance from "../../components/share-attendance";
import LiveAttendanceQr from "../../components/live-attendance-qr";
import type { AttendanceField } from "../../lib/attendance-fields";
import type { CheckInMethod } from "../../lib/check-in-methods";
import { captureDeviceLocation } from "../../lib/location";
import GpsPlatformWarning from "../../components/gps-platform-warning";

function subscribeToHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function getQrTokenFromHash() {
  return new URLSearchParams(window.location.hash.slice(1)).get("qr") || "";
}

function getServerQrToken() {
  return "";
}

interface Sheet {
  title: string;
  code: string;
  radius_m: number | null;
  check_in_methods: CheckInMethod[];
  starts_at: string;
  ends_at: string;
  status: "active" | "closed";
  group_name: string;
  reference_code: string | null;
  class_session_id: string;
  fields_version: 1 | 2;
  custom_fields: AttendanceField[];
}

interface Attendee {
  id: string;
  attendee_name: string | null;
  attendee_email: string | null;
  checked_in_at: string;
  distance_m: number | null;
  check_in_method: "GPS" | "QR" | "LINK" | "AREA";
  ip_area: string | null;
  custom_answers: string[];
}

function getCheckInMethodLabel(method: Attendee["check_in_method"]) {
  const labels: Record<Attendee["check_in_method"], string> = {
    GPS: "Near the activity",
    AREA: "Area estimate",
    QR: "QR code",
    LINK: "Share link",
  };
  return labels[method];
}

const CHECK_IN_DEVICE_TOKEN_KEY = "sas-check-in-device-token";

function getCheckInDeviceToken() {
  try {
    const storedToken = window.localStorage.getItem(CHECK_IN_DEVICE_TOKEN_KEY);
    if (storedToken && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(storedToken)) {
      return storedToken;
    }
    const deviceToken = window.crypto.randomUUID();
    window.localStorage.setItem(CHECK_IN_DEVICE_TOKEN_KEY, deviceToken);
    return deviceToken;
  } catch {
    throw new Error("We couldn’t start check-in. Please try again.");
  }
}

export default function AttendancePage() {
  const params = useParams<{ id: string }>();
  const code = (params.id || "").toUpperCase();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [revision, setRevision] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [customAnswers, setCustomAnswers] = useState<string[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<CheckInMethod>("LINK");
  const qrToken = useSyncExternalStore(subscribeToHash, getQrTokenFromHash, getServerQrToken);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [closing, setClosing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [checkedIn, setCheckedIn] = useState(false);
  const requestInProgress = useRef(false);

  const loadSheet = useCallback(async (since?: string | null) => {
    if (!code || requestInProgress.current) return;
    requestInProgress.current = true;
    try {
      const query = since ? `?since=${encodeURIComponent(since)}` : "";
      const response = await fetch(`/api/attendance/${code}${query}`, { cache: "no-store" });
      const result = await response.json() as { error?: string; unchanged?: boolean; revision?: string | null; isOwner?: boolean; sheet?: Sheet; attendees?: Attendee[] };
      if (!response.ok) throw new Error(result.error || "Could not load attendance.");
      if (result.unchanged) return;
      if (!result.sheet) throw new Error("Attendance sheet was not returned.");
      setSheet(result.sheet);
      setAttendees(result.attendees || []);
      setIsOwner(Boolean(result.isOwner));
      setSelectedMethod(result.sheet.check_in_methods.find((method) => method !== "QR") || "QR");
      setCustomAnswers(result.sheet.custom_fields.map(() => ""));
      setRevision(result.revision ?? null);
      setError("");
    } catch (loadError) {
      console.error("[Attendance] Could not load:", loadError);
      setError(loadError instanceof Error ? loadError.message : "Could not load this attendance sheet.");
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadSheet(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadSheet]);
  useEffect(() => {
    if (!isOwner) return;
    const timer = window.setInterval(() => { void loadSheet(revision); }, 5000);
    return () => window.clearInterval(timer);
  }, [isOwner, loadSheet, revision]);

  async function checkIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      if (!sheet) throw new Error("Attendance sheet is not loaded.");
      const method = qrToken ? "QR" : selectedMethod;
      let location: Awaited<ReturnType<typeof captureDeviceLocation>> | undefined;
      if (method === "GPS") {
        if (sheet.radius_m === null) throw new Error("Location check-in isn’t available for this sheet. Choose another option.");
        location = await captureDeviceLocation();
        const accuracyLimitM = Math.min(100, sheet.radius_m);
        if (location.accuracyM > accuracyLimitM) {
          throw new Error("We couldn’t confirm your location. Try again outside or choose another option.");
        }
      }
      const deviceToken = getCheckInDeviceToken();
      const response = await fetch(`/api/attendance/${code}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(sheet.fields_version === 1 ? { name, email } : {}),
          customAnswers,
          deviceToken,
          method,
          ...(qrToken ? { qrToken } : {}),
          ...(location || {}),
        }),
      });
      const result = await response.json() as { error?: string; method?: "qr" | "link" | "area" | "gps"; ipArea?: string | null; distanceM?: number | null };
      if (!response.ok) throw new Error(result.error || "We couldn’t record your check-in. Please try again.");
      if (qrToken) {
        window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
        window.dispatchEvent(new Event("hashchange"));
      }
      setCheckedIn(true);
      const details = result.method === "area"
        ? result.ipArea ? ` Nearby area: ${result.ipArea}.` : " Your area couldn’t be shown."
        : result.method === "gps" ? ` You’re about ${result.distanceM} m from the activity.`
          : "";
      setNotice(details.trim());
    } catch (checkInError) {
      setError(checkInError instanceof Error ? checkInError.message : "We couldn’t record your check-in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function closeSheet() {
    setClosing(true);
    setError("");
    try {
      const response = await fetch(`/api/attendance/${code}/close`, { method: "POST" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not close attendance.");
      await loadSheet(null);
    } catch (closeError) {
      setError(closeError instanceof Error ? closeError.message : "Could not close attendance.");
    } finally {
      setClosing(false);
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setNotice(`Attendance code ${code} copied.`);
    } catch (copyError) {
      console.error("[Attendance] Could not copy code:", copyError);
      setError("Could not copy the code. You can select and copy it manually.");
    }
  }

  async function copyAttendanceLink() {
    const url = `${window.location.origin}/session/${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Attendance link copied.");
    } catch (copyError) {
      console.error("[Attendance] Could not copy attendance link:", copyError);
      setError("Could not copy the attendance link. You can copy it from your browser address bar.");
    }
  }

  async function downloadPdf() {
    if (!sheet) return;
    setExportingPdf(true);
    setError("");
    try {
      const [{ jsPDF }, { autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const pdf = new jsPDF({ orientation: "landscape", format: "a4" });
      const extraHeaders = ["Checked in", "Distance from activity", "How they checked in", "Area estimate"];
      const headers = sheet.fields_version === 1
        ? ["Name", "Email", ...sheet.custom_fields.map((field) => field.label), ...extraHeaders]
        : [...sheet.custom_fields.map((field) => field.label), ...extraHeaders];
      const body = attendees.map((attendee) => {
        const registration = sheet.fields_version === 1
          ? [attendee.attendee_name || "—", attendee.attendee_email || "—", ...sheet.custom_fields.map((_, index) => attendee.custom_answers[index] || "—")]
          : sheet.custom_fields.map((_, index) => attendee.custom_answers[index] || "—");
        return [
          ...registration,
          new Date(attendee.checked_in_at).toLocaleString(),
          attendee.distance_m === null ? "—" : `${attendee.distance_m} m`,
          getCheckInMethodLabel(attendee.check_in_method),
          attendee.ip_area || "—",
        ];
      });

      pdf.setFontSize(16);
      pdf.text(sheet.title, 28, 30);
      pdf.setFontSize(9);
      pdf.text(`${sheet.group_name} · ${sheet.code} · ${attendees.length} checked in`, 28, 48);
      autoTable(pdf, {
        head: [headers],
        body,
        startY: 62,
        margin: { left: 28, right: 28 },
        styles: { fontSize: 7, cellPadding: 4, overflow: "linebreak" },
        headStyles: { fillColor: [17, 17, 17] },
        theme: "grid",
      });
      pdf.save(`${code}_attendance.pdf`);
    } catch (exportError) {
      console.error("[Attendance] Could not create PDF report:", exportError);
      setError("Could not download the PDF report. Please try again.");
    } finally {
      setExportingPdf(false);
    }
  }

  const [expiredCode, setExpiredCode] = useState("");
  const sheetCode = sheet?.code;
  const endsAt = sheet?.ends_at;
  useEffect(() => {
    if (!sheetCode || !endsAt) return;
    const remaining = new Date(endsAt).getTime() - Date.now();
    const timer = window.setTimeout(() => setExpiredCode(sheetCode), Math.max(0, remaining));
    return () => window.clearTimeout(timer);
  }, [sheetCode, endsAt]);
  const isOpen = sheet?.status === "active" && expiredCode !== sheet.code;

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className={isOwner ? "page-main attendance-dashboard-main" : "page-main page-main--narrow"}>
        {loading ? <p>Loading attendance...</p> : !sheet ? (
          <section className="empty-state"><h1 className="page-title">Attendance not found</h1><p>{error || "Check the code and try again."}</p></section>
        ) : (
          <>
            <header className="attendance-header">
              <div>
                <p className="page-kicker">{isOwner ? `${sheet.reference_code || sheet.group_name} · ${sheet.code}` : "Attendance check-in"}</p>
                <h1 className="page-title">{sheet.title}</h1>
                <p className="page-description">
                  {isOpen
                    ? isOwner
                      ? "Attendance is open. Attendees can use the share link or scan the live QR code."
                      : "Open this attendance link or scan the organizer’s live QR code to check in."
                    : "This attendance sheet is closed."}
                </p>
              </div>
              <span className={`attendance-status${isOpen ? "" : " attendance-status--closed"}`}>{isOpen ? "Open" : "Closed"}</span>
            </header>

            {error && <p className="status-message status-message--error" role="alert">{error}</p>}
            {notice && !checkedIn && <p className="status-message" role="status">{notice}</p>}

            {isOwner ? (
              <section className="panel summary-panel" aria-labelledby="summary-title">
                <div className="summary-top">
                  <div>
                    <p className="page-kicker">Live register</p>
                    <h2 className="panel-title" id="summary-title">Attendance summary</h2>
                    <p className="panel-description">Updates automatically every five seconds.</p>
                    <Link href={`/groups/${sheet.class_session_id}`} className="group-return-link">Back to {sheet.group_name}</Link>
                  </div>
                  <div className="button-row">
                    <ShareAttendance code={code} onShared={setNotice} onError={setError} />
                    <button type="button" className="button button-secondary button-small" onClick={copyAttendanceLink}>Copy attendance link</button>
                    <button type="button" className="button button-secondary button-small" onClick={copyCode}>Copy code</button>
                    <details className="download-dropdown">
                      <summary className="button button-primary button-small">Download reports</summary>
                      <div className="download-dropdown__menu">
                        <a
                          href={`/api/attendance/${code}/export`}
                          onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
                        >
                          CSV spreadsheet
                        </a>
                        <a
                          href={`/api/attendance/${code}/export?format=json`}
                          onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
                        >
                          JSON data
                        </a>
                        <button
                          type="button"
                          disabled={exportingPdf}
                          onClick={(event) => {
                            event.currentTarget.closest("details")?.removeAttribute("open");
                            void downloadPdf();
                          }}
                        >
                          {exportingPdf ? "Preparing PDF…" : "PDF report"}
                        </button>
                      </div>
                    </details>
                    {isOpen && <button type="button" className="button button-danger button-small" onClick={closeSheet} disabled={closing}>{closing ? "Closing…" : "Close attendance"}</button>}
                  </div>
                </div>
                {isOpen && sheet.check_in_methods.includes("QR") && <LiveAttendanceQr code={code} />}
                <p className="form-note">Area estimates appear when a person chooses that option. Distance appears when an attendee checks in near the activity.</p>
                <div className="summary-count" aria-live="polite">
                  <strong>{attendees.length}</strong><span>{attendees.length === 1 ? "person checked in" : "people checked in"}</span>
                </div>
                {attendees.length === 0 ? (
                  <div className="empty-state">Share the link or code <span className="code-badge">{code}</span> with attendees. Check-ins will show here.</div>
                ) : checkedIn ? (
                  <section className="panel checkin-success" role="status" aria-labelledby="checkin-success-title">
                    <span className="checkin-success__icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m5 12 4 4L19 6" />
                      </svg>
                    </span>
                    <h2 className="panel-title" id="checkin-success-title">You’re checked in</h2>
                    {notice && <p className="panel-description">{notice}</p>}
                    <p className="form-note">You’re all set. You can close this page.</p>
                  </section>
                ) : (
                  <>
                    <p className="table-scroll-hint">Scroll sideways to see all columns.</p>
                    <div className="attendance-table-wrap">
                      <table className="attendance-table">
                        <thead>
                          <tr>
                            {(sheet.fields_version === 2
                              ? [...sheet.custom_fields.map((field) => field.label), "Checked in", "Distance from activity", "How they checked in", "Area estimate"]
                              : ["Name", "Email", "Checked in", "Distance from activity", "How they checked in", "Area estimate", ...sheet.custom_fields.map((field) => field.label)]
                            ).map((heading, index) => <th key={`${heading}-${index}`}>{heading}</th>)}
                          </tr>
                        </thead>
                        <tbody>{attendees.map((attendee) => (
                          <tr key={attendee.id}>
                            {sheet.fields_version === 1 ? (
                              <>
                                <td data-label="Name">{attendee.attendee_name || "Not collected"}</td>
                                <td data-label="Email">{attendee.attendee_email || "Not collected"}</td>
                              </>
                            ) : sheet.custom_fields.map((field, index) => (
                              <td key={`${attendee.id}-${index}`} data-label={field.label}>{attendee.custom_answers[index] || "—"}</td>
                            ))}
                            <td data-label="Checked in">{new Date(attendee.checked_in_at).toLocaleString()}</td>
                            <td data-label="Distance from activity">{attendee.distance_m === null ? "—" : `${attendee.distance_m} m`}</td>
                            <td data-label="How they checked in">{getCheckInMethodLabel(attendee.check_in_method)}</td>
                            <td data-label="Area estimate">{attendee.ip_area || "—"}</td>
                            {sheet.fields_version === 1 && sheet.custom_fields.map((field, index) => (
                              <td key={`${attendee.id}-${index}`} data-label={field.label}>{attendee.custom_answers[index] || "—"}</td>
                            ))}
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            ) : (
              <form onSubmit={checkIn} className="panel form-stack attendee-checkin">
                <div>
                  <p className="page-kicker">Attendee check-in</p>
                  <h2 className="panel-title">Mark your attendance</h2>
                </div>
                <div className="checkin-note">
                  <span aria-hidden="true">i</span>
                  <span>Choose how you want to check in. We only use your location if you choose “Near the activity.” The area option is an estimate.</span>
                </div>
                {qrToken ? (
                  <div className="selected-qr-method" role="status">
                    Code scanned. No location is needed.
                  </div>
                ) : (
                  sheet.check_in_methods.some((method) => method !== "QR") ? (
                    <fieldset className="check-in-methods check-in-methods--attendee">
                      <legend className="check-in-methods__title">Check-in method</legend>
                      <div className="check-in-method-options">
                        {sheet.check_in_methods.includes("QR") && (
                          <div className="check-in-method-option check-in-method-option--qr">
                            <span className="check-in-method-qr-label" aria-hidden="true">QR</span>
                            <span>
                              <strong>Scan QR code</strong>
                              <small>Use your phone camera to scan the organizer’s code.</small>
                            </span>
                          </div>
                        )}
                        {sheet.check_in_methods.filter((method) => method !== "QR").map((method) => {
                          const options: Record<Exclude<CheckInMethod, "QR">, { label: string; description: string }> = {
                            LINK: { label: "Share link", description: "No location needed." },
                            AREA: { label: "Area estimate", description: "A rough idea of your area. It may not always be available." },
                            GPS: { label: "Near the activity", description: "Checks that you are close to the activity." },
                          };
                          return (
                            <label className="check-in-method-option check-in-method-option--radio" key={method}>
                              <input
                                type="radio"
                                name="check-in-method"
                                value={method}
                                checked={selectedMethod === method}
                                onChange={() => setSelectedMethod(method)}
                              />
                              <span>
                                <strong>{options[method].label}</strong>
                                <small>{options[method].description}</small>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ) : (
                    <p className="selected-qr-method">Scan the organizer’s QR code to check in.</p>
                  )
                )}
                {!qrToken && selectedMethod === "GPS" && (
                  <div className="gps-setup">
                    <GpsPlatformWarning />
                    <p className="form-note">For best results, use your phone outside. We use your location only to check how close you are; we don’t save it.</p>
                  </div>
                )}
                {sheet.fields_version === 1 ? (
                  <>
                    <label className="form-field">
                      Full name
                      <input className="form-control" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={120} placeholder="Your name" />
                    </label>
                    <label className="form-field">
                      Email address
                      <input className="form-control" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} placeholder="you@example.com" />
                    </label>
                    {sheet.custom_fields.map((field, index) => (
                      <label className="form-field" key={`${index}-${field.label}`}>
                        {field.label}{field.required ? "" : " (optional)"}
                        <input
                          className="form-control"
                          value={customAnswers[index] || ""}
                          onChange={(event) => setCustomAnswers((answers) => answers.map((answer, answerIndex) => answerIndex === index ? event.target.value : answer))}
                          maxLength={500}
                          required={field.required}
                        />
                      </label>
                    ))}
                  </>
                ) : sheet.custom_fields.map((field, index) => (
                  <label className="form-field" key={`${field.key || "custom"}-${index}-${field.label}`}>
                    {field.label}{field.required ? "" : " (optional)"}
                    <input
                      className="form-control"
                      type={field.key === "email" ? "email" : "text"}
                      autoComplete={field.key === "name" ? "name" : field.key === "email" ? "email" : undefined}
                      value={customAnswers[index] || ""}
                      onChange={(event) => setCustomAnswers((answers) => answers.map((answer, answerIndex) => answerIndex === index ? event.target.value : answer))}
                      maxLength={field.key === "email" ? 254 : field.key === "name" || field.key === "registration_number" ? 120 : 500}
                      minLength={field.key === "name" ? 2 : undefined}
                      required={field.required}
                    />
                  </label>
                ))}
                <button
                  type="submit"
                  className="button button-primary button-block"
                  disabled={!isOpen || submitting || checkedIn || (!qrToken && sheet.check_in_methods.every((method) => method === "QR"))}
                >
                  {checkedIn ? "You’re checked in" : submitting
                    ? selectedMethod === "GPS" && !qrToken ? "Checking your location…" : "Checking your attendance…"
                    : isOpen
                    ? !qrToken && sheet.check_in_methods.every((method) => method === "QR")
                      ? "Scan QR code"
                      : selectedMethod === "GPS" && !qrToken ? "Check in near the activity" : "Check in"
                    : "Attendance closed"}
                </button>
                <p className="form-note">You can check in once from this device for each sheet.</p>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
