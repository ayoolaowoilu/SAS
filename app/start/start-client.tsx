"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { signOut as nextAuthSignOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import Navbar from "../components/navbar";
import ShareAttendance from "../components/share-attendance";
import LocationRadiusPreview from "../components/location-radius-preview";
import { MAX_ATTENDANCE_FIELDS, type AttendanceField } from "../lib/attendance-fields";

interface ClassSession {
  id: string;
  name: string;
  course_code: string | null;
  created_at: string;
}

interface AttendanceSheet {
  id: string;
  class_session_id: string;
  title: string;
  code: string;
  radius_m: number;
  starts_at: string;
  ends_at: string;
  status: "active" | "closed";
  attendee_count: number;
}

interface Account {
  id: string;
  name: string;
  email: string;
}

interface Location {
  latitude: number;
  longitude: number;
}

export default function StartPage() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [sheets, setSheets] = useState<AttendanceSheet[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [className, setClassName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [sheetTitle, setSheetTitle] = useState("");
  const [customFields, setCustomFields] = useState<AttendanceField[]>([]);
  const [radiusM, setRadiusM] = useState(50);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [location, setLocation] = useState<Location | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const [accountResponse, dashboardResponse] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/classes", { cache: "no-store" }),
      ]);
      if (accountResponse.status === 401 || dashboardResponse.status === 401) {
        router.replace("/login");
        return;
      }
      const accountResult = await accountResponse.json() as { user?: Account; error?: string };
      const dashboardResult = await dashboardResponse.json() as { classes?: ClassSession[]; sheets?: AttendanceSheet[]; error?: string };
      if (!accountResponse.ok || !dashboardResponse.ok) throw new Error(accountResult.error || dashboardResult.error || "Could not load your dashboard.");
      const nextClasses = dashboardResult.classes || [];
      setAccount(accountResult.user || null);
      setClasses(nextClasses);
      setSheets(dashboardResult.sheets || []);
      setSelectedClassId((current) => nextClasses.some((classSession) => classSession.id === current) ? current : nextClasses[0]?.id || "");
    } catch (loadError) {
      console.error("[Dashboard] Could not load:", loadError);
      setError(loadError instanceof Error ? loadError.message : "Could not load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadDashboard(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadDashboard]);

  async function createClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: className, courseCode }),
      });
      const result = await response.json() as { error?: string; id?: string };
      if (!response.ok) throw new Error(result.error || "Could not create group.");
      setClassName("");
      setCourseCode("");
      await loadDashboard();
      if (result.id) setSelectedClassId(result.id);
      setMessage("Group created. You can now create an attendance sheet for it.");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create group.");
    } finally {
      setBusy(false);
    }
  }

  function captureLocation() {
    setError("");
    setMessage("");
    if (!navigator.geolocation) {
      setError("This browser does not support location access.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({ latitude: coords.latitude, longitude: coords.longitude });
        setMessage("Location captured. Keep your device here while people check in.");
        setLocating(false);
      },
      (locationError) => {
        setError(locationError.message || "Location access is required to create attendance.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function createAttendance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedClassId) {
      setError("Create a group or event first.");
      return;
    }
    if (!location) {
      setError("Capture your current location first.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/classes/${selectedClassId}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: sheetTitle, radiusM, durationMinutes, customFields, ...location }),
      });
      const result = await response.json() as { error?: string; code?: string };
      if (!response.ok) throw new Error(result.error || "Could not create attendance.");
      setSheetTitle("");
      setCustomFields([]);
      setLocation(null);
      await loadDashboard();
      setMessage(`Attendance sheet created. Share its link or code ${result.code}.`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create attendance.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setMessage(`Attendance code ${code} copied.`);
    } catch (copyError) {
      console.error("[Dashboard] Could not copy attendance code:", copyError);
      setError("Could not copy the code. You can select and copy it manually.");
    }
  }

  async function signOut() {
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      await nextAuthSignOut({ redirect: false });
      router.replace("/login");
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : "Could not sign out.");
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="page-main">
        {loading ? (
          <div className="loading-state" role="status">Loading your attendance workspace…</div>
        ) : (
          <>
            <header className="dashboard-header">
              <div>
                <p className="page-kicker">Attendance workspace</p>
                <h1 className="page-title">Your attendance, in one place.</h1>
                <p className="page-description">Create a group or event, open an attendance sheet, then share its link.</p>
              </div>
              <div className="account-tools">
                {account && <div className="account-chip"><span>Signed in as</span><strong>{account.name}</strong></div>}
                <button type="button" className="button button-secondary button-small" onClick={signOut}>Sign out</button>
              </div>
            </header>

            {error && <p className="status-message status-message--error" role="alert">{error}</p>}
            {message && <p className="status-message" role="status">{message}</p>}

            <section className="dashboard-grid" aria-label="Create a group and attendance sheet">
              <form onSubmit={createClass} className="panel form-stack">
                <div className="panel-heading">
                  <span className="step-number" aria-hidden="true">1</span>
                  <div>
                    <h2 className="panel-title">Create a group or event</h2>
                    <p className="panel-description">Use a name to organize related attendance sheets.</p>
                  </div>
                </div>
                <label className="form-field">
                  Group or event name
                  <input className="form-control" value={className} onChange={(event) => setClassName(event.target.value)} required maxLength={160} placeholder="e.g. Team meetup" />
                </label>
                <label className="form-field">
                  Reference code <span className="form-note">Optional</span>
                  <input className="form-control" value={courseCode} onChange={(event) => setCourseCode(event.target.value)} maxLength={40} placeholder="e.g. TEAM-01" />
                </label>
                <button type="submit" className="button button-primary button-block" disabled={busy}>
                  {busy ? "Saving group…" : "Create group"}
                </button>
              </form>

              <form onSubmit={createAttendance} className="panel form-stack">
                <div className="panel-heading">
                  <span className="step-number" aria-hidden="true">2</span>
                  <div>
                    <h2 className="panel-title">Open an attendance sheet</h2>
                    <p className="panel-description">Set the activity, location radius, and how long check-in stays open.</p>
                  </div>
                </div>
                <label className="form-field">
                  Group or event
                  <select className="form-control" value={selectedClassId} onChange={(event) => setSelectedClassId(event.target.value)} required disabled={classes.length === 0}>
                    {classes.length === 0 ? <option value="">Create a group first</option> : classes.map((classSession) => (
                      <option key={classSession.id} value={classSession.id}>{classSession.name}{classSession.course_code ? ` (${classSession.course_code})` : ""}</option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  Activity title
                  <input className="form-control" value={sheetTitle} onChange={(event) => setSheetTitle(event.target.value)} required maxLength={160} placeholder="e.g. Morning meetup" />
                </label>
                <div className="field-row">
                  <label className="form-field">
                    Radius (metres)
                    <input className="form-control" type="number" min={10} max={10000} value={radiusM} onChange={(event) => setRadiusM(Number(event.target.value))} required />
                    <span className="form-note">50 m is a good starting point for a classroom; set a larger radius for bigger areas.</span>
                    <input className="radius-slider" type="range" min={10} max={10000} step={10} value={radiusM} onChange={(event) => setRadiusM(Number(event.target.value))} aria-label="Attendance radius in metres" />
                    <span className="range-labels"><span>10 m</span><span>10,000 m</span></span>
                  </label>
                  <label className="form-field">
                    Open for (minutes)
                    <input className="form-control" type="number" min={5} max={720} value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} required />
                  </label>
                </div>
                <button type="button" className="button button-secondary button-block" onClick={captureLocation} disabled={locating}>
                  {locating ? <><span className="button-spinner" aria-hidden="true" /> Finding your location…</> : location ? "Location captured · capture again" : "Use my current location"}
                </button>
                <p className="form-note">
                  Capture your location at the activity. Attendees must be within this radius to check in.
                </p>
                {location ? <LocationRadiusPreview radiusM={radiusM} /> : (
                  <p className="form-note">Capture your location to preview the coverage outline.</p>
                )}
                <div className="custom-fields-header">
                  <div>
                    <h3 className="custom-fields-title">Custom attendee fields</h3>
                    <p className="form-note">{customFields.length} of {MAX_ATTENDANCE_FIELDS} fields</p>
                  </div>
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    onClick={() => setCustomFields((fields) => fields.length >= MAX_ATTENDANCE_FIELDS ? fields : [...fields, { label: "", required: false }])}
                    disabled={customFields.length >= MAX_ATTENDANCE_FIELDS}
                  >
                    Add field
                  </button>
                </div>
                {customFields.length > 0 && (
                  <div className="custom-field-list">
                    {customFields.map((field, index) => (
                      <div className="custom-field-row" key={index}>
                        <label className="form-field">
                          Field {index + 1}
                          <input
                            className="form-control"
                            value={field.label}
                            onChange={(event) => setCustomFields((fields) => fields.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item))}
                            required
                            maxLength={80}
                            placeholder="e.g. Department"
                          />
                        </label>
                        <label className="checkbox-field">
                          <input
                            type="checkbox"
                            checked={field.required}
                            onChange={(event) => setCustomFields((fields) => fields.map((item, itemIndex) => itemIndex === index ? { ...item, required: event.target.checked } : item))}
                          />
                          Required
                        </label>
                        <button
                          type="button"
                          className="button button-secondary button-small"
                          aria-label={`Remove field ${index + 1}`}
                          onClick={() => setCustomFields((fields) => fields.filter((_, itemIndex) => itemIndex !== index))}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <button type="submit" className="button button-primary button-block" disabled={busy || classes.length === 0 || !location}>
                  {busy ? "Creating sheet…" : "Create attendance sheet"}
                </button>
              </form>
            </section>

            <section aria-labelledby="classes-title">
              <div className="section-heading">
                <div>
                  <p className="page-kicker">Your records</p>
                  <h2 id="classes-title" className="section-title">Groups and events</h2>
                </div>
                <span className="section-count">{classes.length} {classes.length === 1 ? "group" : "groups"}</span>
              </div>

              {classes.length === 0 ? (
                <div className="empty-state">
                  <strong>No groups yet</strong><br />
                  Create your first group above. Attendance sheets and reports will appear here.
                </div>
              ) : (
                <div className="class-list">
                  {classes.map((classSession) => {
                    const classSheets = sheets.filter((sheet) => sheet.class_session_id === classSession.id);
                    return (
                      <article key={classSession.id} className="class-card">
                        <div className="class-card-header">
                          <div>
                            <h3 className="class-title">{classSession.name}</h3>
                            <p className="class-subtitle">{classSession.course_code || "Group or event"} · Created {new Date(classSession.created_at).toLocaleDateString()}</p>
                          </div>
                          <span className="section-count">{classSheets.length} {classSheets.length === 1 ? "sheet" : "sheets"}</span>
                        </div>
                        {classSheets.length === 0 ? (
                          <p className="form-note">No attendance sheets yet. Create one above and choose this group.</p>
                        ) : (
                          <div className="sheet-list">
                            {classSheets.map((sheet) => (
                              <div key={sheet.id} className="sheet-item">
                                <div className="sheet-details">
                                  <h4 className="sheet-name">{sheet.title}</h4>
                                  <div className="sheet-meta">
                                    <span>Code <span className="code-badge">{sheet.code}</span></span>
                                    <span>{sheet.attendee_count} checked in</span>
                                    <span>{sheet.status === "active" ? "Open" : "Closed"} · {sheet.radius_m} m radius</span>
                                  </div>
                                </div>
                                <div className="button-row">
                                  <ShareAttendance code={sheet.code} onShared={setMessage} onError={setError} />
                                  <button type="button" className="button button-secondary button-small" onClick={() => copyCode(sheet.code)}>Copy code</button>
                                  <button type="button" className="button button-secondary button-small" onClick={() => router.push(`/session/${sheet.code}`)}>View summary</button>
                                  <a className="button button-primary button-small" href={`/api/attendance/${sheet.code}/export`}>Download CSV</a>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
