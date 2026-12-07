"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "../../components/navbar";
import ShareAttendance from "../../components/share-attendance";
import LiveAttendanceQr from "../../components/live-attendance-qr";
import type { AttendanceField } from "../../lib/attendance-fields";
import LocationMapLinks from "../../components/location-map-links";
import {
  captureDeviceLocation,
  getLocationAccuracyLimit,
  type DeviceLocation,
} from "../../lib/location";

interface Sheet {
  title: string;
  code: string;
  radius_m: number;
  starts_at: string;
  ends_at: string;
  status: "active" | "closed";
  group_name: string;
  reference_code: string | null;
  class_session_id: string;
  latitude: number;
  longitude: number;
  fields_version: 1 | 2;
  custom_fields: AttendanceField[];
}

interface Attendee {
  id: string;
  attendee_name: string | null;
  attendee_email: string | null;
  checked_in_at: string;
  distance_m: number | null;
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
  const [currentLocation, setCurrentLocation] = useState<DeviceLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [updatingLocation, setUpdatingLocation] = useState(false);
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

  async function locateMyDevice() {
    if (!sheet) return;
    setError("");
    setNotice("");
    setLocating(true);
    try {
      const accuracyLimitM = getLocationAccuracyLimit(sheet.radius_m);
      const location = await captureDeviceLocation({
        targetAccuracyM: Math.min(10, accuracyLimitM),
      });
      setCurrentLocation(location);
      if (location.accuracyM > accuracyLimitM) {
        setError(`Best location fix is about ±${Math.round(location.accuracyM)} m. This activity needs a fix within ${accuracyLimitM} m. Enable Precise Location; if it remains too coarse, ask the organizer to widen the radius.`);
      }
    } catch (locationError) {
      setError(locationError instanceof Error ? locationError.message : "Could not read your device location.");
    } finally {
      setLocating(false);
    }
  }

  async function updateActivityLocation() {
    if (!sheet || !currentLocation || currentLocation.accuracyM > getLocationAccuracyLimit(sheet.radius_m)) return;
    setError("");
    setNotice("");
    setUpdatingLocation(true);
    try {
      const response = await fetch(`/api/attendance/${code}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentLocation),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not update the activity location.");
      setSheet((currentSheet) => currentSheet
        ? { ...currentSheet, latitude: currentLocation.latitude, longitude: currentLocation.longitude }
        : currentSheet);
      setNotice("Activity location updated. Future check-ins will use the new centre; existing distance records are unchanged.");
    } catch (locationError) {
      setError(locationError instanceof Error ? locationError.message : "Could not update the activity location.");
    } finally {
      setUpdatingLocation(false);
    }
  }

  async function checkIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      if (!sheet) throw new Error("Attendance sheet is not loaded.");
      const qrToken = new URLSearchParams(window.location.hash.slice(1)).get("qr") || "";
      let location: DeviceLocation | null = null;
      if (!qrToken) {
        const accuracyLimitM = getLocationAccuracyLimit(sheet.radius_m);
        location = await captureDeviceLocation({
          targetAccuracyM: Math.min(10, accuracyLimitM),
        });
        setCurrentLocation(location);
        if (location.accuracyM > accuracyLimitM) {
          throw new Error(`Best location fix is about ±${Math.round(location.accuracyM)} m. This activity needs a fix within ${accuracyLimitM} m. Enable Precise Location or scan the organizer's live QR code.`);
        }
      }
      const response = await fetch(`/api/attendance/${code}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(sheet.fields_version === 1 ? { name, email } : {}),
          customAnswers,
          ...(qrToken ? { qrToken } : location || {}),
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not record attendance.");
      if (qrToken) {
        window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
      }
      setCheckedIn(true);
      setNotice(qrToken ? "Attendance recorded using the live QR code." : "Attendance recorded using your device location.");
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
                      ? "Attendance is open. Attendees can use the live QR code or location check-in."
                      : `Use precise location within ${sheet.radius_m} metres, or scan the organizer’s live QR code.`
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
                <section className="activity-location-panel" aria-label="Activity location">
                  <div className="activity-location-heading">
                    <div>
                      <strong>Activity location</strong>
                      <p className="form-note">{sheet.radius_m} m radius · capture your device location to compare</p>
                    </div>
                    <div className="button-row">
                      <button type="button" className="button button-secondary button-small" onClick={locateMyDevice} disabled={locating || updatingLocation}>
                        {locating ? "Finding location…" : "Show my location"}
                      </button>
                      {currentLocation && currentLocation.accuracyM <= getLocationAccuracyLimit(sheet.radius_m) && (
                        <button type="button" className="button button-danger button-small" onClick={updateActivityLocation} disabled={updatingLocation}>
                          {updatingLocation ? "Updating location…" : "Move activity centre here"}
                        </button>
                      )}
                    </div>
                  </div>
                  <LocationMapLinks
                    activityLocation={{ latitude: sheet.latitude, longitude: sheet.longitude }}
                    deviceLocation={currentLocation || undefined}
                  />
                  <p className="form-note">Changing the centre affects future check-ins only; saved distance records are not recalculated.</p>
                </section>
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
                            ? [...sheet.custom_fields.map((field) => field.label), "Time", "Distance", "Method"]
                            : ["Name", "Email", "Time", "Distance", "Method", ...sheet.custom_fields.map((field) => field.label)]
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
                          <td data-label="Distance">{attendee.distance_m === null ? "—" : `${attendee.distance_m} m`}</td>
                          <td data-label="Method">{attendee.distance_m === null ? "QR" : "GPS"}</td>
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
                  <span aria-hidden="true">⌖</span>
                  <span>Scan the organizer’s live QR code to check in without GPS, or allow precise location access to check whether you’re within {sheet.radius_m} metres. GPS coordinates are only sent for location check-ins and aren’t shown to other attendees. Live QR scans expire quickly, so submit promptly.</span>
                </div>
                <button type="button" className="button button-secondary button-block" onClick={locateMyDevice} disabled={locating || submitting}>
                  {locating ? "Finding your location…" : "Show my location and maps"}
                </button>
                {currentLocation && (
                  <LocationMapLinks
                    activityLocation={{ latitude: sheet.latitude, longitude: sheet.longitude }}
                    deviceLocation={currentLocation}
                  />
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
