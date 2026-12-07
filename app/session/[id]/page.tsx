"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "../../components/navbar";
import ShareAttendance from "../../components/share-attendance";
import LiveAttendanceQr from "../../components/live-attendance-qr";
import type { AttendanceField } from "../../lib/attendance-fields";

interface Sheet {
  title: string;
  code: string;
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
  check_in_method: "GPS" | "QR" | "LINK";
  ip_area: string | null;
  custom_answers: string[];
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
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [closing, setClosing] = useState(false);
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
      const qrToken = new URLSearchParams(window.location.hash.slice(1)).get("qr") || "";
      const response = await fetch(`/api/attendance/${code}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(sheet.fields_version === 1 ? { name, email } : {}),
          customAnswers,
          ...(qrToken ? { qrToken } : {}),
        }),
      });
      const result = await response.json() as { error?: string; method?: "qr" | "link"; ipArea?: string | null };
      if (!response.ok) throw new Error(result.error || "Could not record attendance.");
      if (qrToken) {
        window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
      }
      setCheckedIn(true);
      const method = result.method === "qr" ? "live QR code" : "attendance link";
      setNotice(`Attendance recorded using the ${method}.${result.ipArea ? ` Approximate network area: ${result.ipArea}.` : ""}`);
    } catch (checkInError) {
      setError(checkInError instanceof Error ? checkInError.message : "Could not record attendance.");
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
      <main className="page-main page-main--narrow">
        {loading ? <p>Loading attendance...</p> : !sheet ? (
          <section className="empty-state"><h1 className="page-title">Attendance not found</h1><p>{error || "Check the code and try again."}</p></section>
        ) : (
          <>
            <header className="attendance-header">
              <div>
                <p className="page-kicker">{sheet.reference_code || sheet.group_name} · {sheet.code}</p>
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
            {notice && <p className="status-message" role="status">{notice}</p>}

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
                    <button type="button" className="button button-secondary button-small" onClick={copyCode}>Copy code</button>
                    <a className="button button-primary button-small" href={`/api/attendance/${code}/export`}>Download CSV</a>
                    {isOpen && <button type="button" className="button button-danger button-small" onClick={closeSheet} disabled={closing}>{closing ? "Closing…" : "Close attendance"}</button>}
                  </div>
                </div>
                {isOpen && <LiveAttendanceQr code={code} />}
                <p className="form-note">Approximate IP-based area is informational only and does not confirm a person’s physical location. Older GPS check-in records and distances remain in the register.</p>
                <div className="summary-count" aria-live="polite">
                  <strong>{attendees.length}</strong><span>{attendees.length === 1 ? "person checked in" : "people checked in"}</span>
                </div>
                {attendees.length === 0 ? (
                  <div className="empty-state">Share the link or code <span className="code-badge">{code}</span> with attendees. Check-ins will show here.</div>
                ) : (
                  <div className="attendance-table-wrap">
                    <table className="attendance-table">
                      <thead>
                        <tr>
                          {(sheet.fields_version === 2
                            ? [...sheet.custom_fields.map((field) => field.label), "Time", "Distance", "Method", "Approximate area"]
                            : ["Name", "Email", "Time", "Distance", "Method", "Approximate area", ...sheet.custom_fields.map((field) => field.label)]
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
                          <td data-label="Time">{new Date(attendee.checked_in_at).toLocaleString()}</td>
                          <td data-label="Distance">{attendee.distance_m === null ? "—" : `${attendee.distance_m} m (legacy)`}</td>
                          <td data-label="Method">{attendee.check_in_method}</td>
                          <td data-label="Approximate area">{attendee.ip_area || "Unavailable"}</td>
                          {sheet.fields_version === 1 && sheet.custom_fields.map((field, index) => (
                            <td key={`${attendee.id}-${index}`} data-label={field.label}>{attendee.custom_answers[index]}</td>
                          ))}
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : (
              <form onSubmit={checkIn} className="panel form-stack" style={{ maxWidth: 520 }}>
                <div>
                  <p className="page-kicker">Attendee check-in</p>
                  <h2 className="panel-title">Mark your attendance</h2>
                </div>
                <div className="checkin-note">
                  <span aria-hidden="true">i</span>
                  <span>Your approximate network area may be included in the attendance record when available. It is not precise and does not verify your physical location. Live QR tokens expire quickly, so submit promptly after scanning.</span>
                </div>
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
                <button type="submit" className="button button-primary button-block" disabled={!isOpen || submitting || checkedIn}>
                  {checkedIn ? "You’re checked in" : submitting ? "Checking your attendance…" : isOpen ? "Check in" : "Attendance closed"}
                </button>
                <p className="form-note">
                  {sheet.fields_version === 1
                    ? "Your email is used to prevent duplicate check-ins for this sheet."
                    : sheet.custom_fields.some((field) => field.key === "email")
                      ? "Each provided email can only be used once for this sheet."
                      : "This sheet does not collect email addresses, so duplicate check-ins aren’t automatically blocked."}
                </p>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
