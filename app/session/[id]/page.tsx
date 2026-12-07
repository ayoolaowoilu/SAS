"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Navbar from "../../components/navbar";
import ShareAttendance from "../../components/share-attendance";
import type { AttendanceField } from "../../lib/attendance-fields";

interface Sheet {
  title: string;
  code: string;
  radius_m: number;
  starts_at: string;
  ends_at: string;
  status: "active" | "closed";
  group_name: string;
  reference_code: string | null;
  custom_fields: AttendanceField[];
}

interface Attendee {
  attendee_name: string;
  attendee_email: string;
  checked_in_at: string;
  distance_m: number;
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

  function getCurrentLocation(): Promise<{ latitude: number; longitude: number }> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("This browser does not support location access."));
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
        (locationError) => reject(new Error(locationError.message || "Allow location access to check in.")),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      );
    });
  }

  async function checkIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const location = await getCurrentLocation();
      const response = await fetch(`/api/attendance/${code}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, customAnswers, ...location }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not record attendance.");
      setCheckedIn(true);
      setNotice("Attendance recorded. You can close this page.");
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
    <div className="min-h-screen bg-white text-black">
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
                  {isOpen ? `Check in while you’re within ${sheet.radius_m} metres of the activity location.` : "This attendance sheet is closed."}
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
                  </div>
                  <div className="button-row">
                    <ShareAttendance code={code} onShared={setNotice} onError={setError} />
                    <button type="button" className="button button-secondary button-small" onClick={copyCode}>Copy code</button>
                    <a className="button button-primary button-small" href={`/api/attendance/${code}/export`}>Download CSV</a>
                    {isOpen && <button type="button" className="button button-danger button-small" onClick={closeSheet} disabled={closing}>{closing ? "Closing…" : "Close attendance"}</button>}
                  </div>
                </div>
                <div className="summary-count" aria-live="polite">
                  <strong>{attendees.length}</strong><span>{attendees.length === 1 ? "person checked in" : "people checked in"}</span>
                </div>
                {attendees.length === 0 ? (
                  <div className="empty-state">Share the link or code <span className="code-badge">{code}</span> with attendees. Check-ins will show here.</div>
                ) : (
                  <div className="attendance-table-wrap">
                    <table className="attendance-table">
                      <thead><tr>{["Name", "Email", "Time", "Distance", ...sheet.custom_fields.map((field) => field.label)].map((heading, index) => <th key={`${heading}-${index}`}>{heading}</th>)}</tr></thead>
                      <tbody>{attendees.map((attendee) => (
                        <tr key={`${attendee.attendee_email}-${attendee.checked_in_at}`}>
                          <td data-label="Name">{attendee.attendee_name}</td>
                          <td data-label="Email">{attendee.attendee_email}</td>
                          <td data-label="Time">{new Date(attendee.checked_in_at).toLocaleString()}</td>
                          <td data-label="Distance">{attendee.distance_m} m</td>
                          {sheet.custom_fields.map((field, index) => (
                            <td key={`${attendee.attendee_email}-${index}`} data-label={field.label}>{attendee.custom_answers[index]}</td>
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
                  <span aria-hidden="true">⌖</span>
                  <span>Allow location access to confirm you’re within {sheet.radius_m} metres of the activity location. Your exact coordinates are not shared.</span>
                </div>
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
                <button type="submit" className="button button-primary button-block" disabled={!isOpen || submitting || checkedIn}>
                  {checkedIn ? "You’re checked in" : submitting ? "Checking your location…" : isOpen ? "Share location & check in" : "Attendance closed"}
                </button>
                <p className="form-note">Your email is used to prevent duplicate check-ins for this sheet.</p>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
