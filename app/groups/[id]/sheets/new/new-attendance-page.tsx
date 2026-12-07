"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "../../../../components/navbar";
import LocationRadiusPreview from "../../../../components/location-radius-preview";
import {
  DEFAULT_ATTENDANCE_FIELDS,
  MAX_ATTENDANCE_FIELDS,
  type AttendanceField,
} from "../../../../lib/attendance-fields";

interface Group {
  id: string;
  name: string;
  course_code: string | null;
}

interface Location {
  latitude: number;
  longitude: number;
}

export default function NewAttendancePage({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [group, setGroup] = useState<Group | null>(null);
  const [title, setTitle] = useState("");
  const [fields, setFields] = useState<AttendanceField[]>(() => DEFAULT_ATTENDANCE_FIELDS.map((field) => ({ ...field })));
  const [radiusM, setRadiusM] = useState(50);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [location, setLocation] = useState<Location | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);

  const loadGroup = useCallback(async () => {
    try {
      const response = await fetch(`/api/classes/${encodeURIComponent(groupId)}`, { cache: "no-store" });
      const result = await response.json() as { group?: Group; error?: string };
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) throw new Error(result.error || "Could not load this group.");
      if (!result.group) throw new Error("Group details were not returned.");
      setGroup(result.group);
    } catch (loadError) {
      console.error("[Attendance] Could not load group:", loadError);
      setError(loadError instanceof Error ? loadError.message : "Could not load this group.");
    } finally {
      setLoading(false);
    }
  }, [groupId, router]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadGroup(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadGroup]);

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
        setMessage("Location captured. Keep your device near the activity location.");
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
    if (!location) {
      setError("Capture the activity location before creating the sheet.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/classes/${encodeURIComponent(groupId)}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, radiusM, durationMinutes, customFields: fields, ...location }),
      });
      const result = await response.json() as { error?: string; code?: string };
      if (!response.ok) throw new Error(result.error || "Could not create attendance.");
      if (!result.code) throw new Error("The attendance sheet was created without a share code.");
      router.push(`/session/${result.code}`);
    } catch (createError) {
      console.error("[Attendance] Could not create sheet:", createError);
      setError(createError instanceof Error ? createError.message : "Could not create attendance.");
    } finally {
      setBusy(false);
    }
  }

  function addCustomField() {
    setFields((currentFields) => currentFields.length >= MAX_ATTENDANCE_FIELDS
      ? currentFields
      : [...currentFields, { label: "", required: false }]);
  }

  function updateField(index: number, update: Partial<AttendanceField>) {
    setFields((currentFields) => currentFields.map((field, fieldIndex) => (
      fieldIndex === index ? { ...field, ...update } : field
    )));
  }

  function removeField(index: number) {
    setFields((currentFields) => currentFields.filter((_, fieldIndex) => fieldIndex !== index));
  }

  const emailEnabled = fields.some((field) => field.key === "email");

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="page-main page-main--narrow">
        <Link href={`/groups/${groupId}`} className="back-link">← Back to group</Link>
        {loading ? (
          <div className="loading-state" role="status">Loading group…</div>
        ) : !group ? (
          <section className="empty-state"><h1 className="page-title">Group not found</h1><p>{error || "This group may have been removed or belongs to another account."}</p><Link className="button button-secondary" href="/start">Back to dashboard</Link></section>
        ) : (
          <>
            <header className="page-intro">
              <p className="page-kicker">{group.name}</p>
              <h1 className="page-title">Add an attendance sheet</h1>
              <p className="page-description">Set the activity location and check-in details. The share link is ready as soon as the sheet is created.</p>
            </header>

            {error && <p className="status-message status-message--error" role="alert">{error}</p>}
            {message && <p className="status-message" role="status">{message}</p>}

            <form onSubmit={createAttendance} className="panel form-stack">
              <label className="form-field">
                Activity title
                <input className="form-control" value={title} onChange={(event) => setTitle(event.target.value)} required minLength={2} maxLength={160} placeholder="e.g. Morning meetup" />
              </label>

              <label className="form-field">
                Radius (metres)
                <input className="form-control" type="number" min={10} max={10000} value={radiusM} onChange={(event) => setRadiusM(Number(event.target.value))} required />
                <span className="form-note">50 m is a useful starting point.</span>
                <input className="radius-slider" type="range" min={10} max={10000} step={10} value={radiusM} onChange={(event) => setRadiusM(Number(event.target.value))} aria-label="Attendance radius in metres" />
                <span className="range-labels"><span>10 m</span><span>10,000 m</span></span>
              </label>
              <label className="form-field">
                Open for (minutes)
                <input className="form-control" type="number" min={5} max={720} value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} required />
                <span className="form-note">Check-in closes automatically when time runs out.</span>
              </label>

              <button type="button" className="button button-secondary button-block" onClick={captureLocation} disabled={locating}>
                {locating ? <><span className="button-spinner" aria-hidden="true" /> Finding your location…</> : location ? "Location captured · capture again" : "Use my current location"}
              </button>
              <p className="form-note">Capture your location at the activity. Attendees must be within the selected radius to check in.</p>
              {location ? <LocationRadiusPreview radiusM={radiusM} /> : <p className="form-note">Capture your location to preview the coverage outline.</p>}

              <section className="attendee-fields-section" aria-labelledby="attendee-fields-title">
                <div className="custom-fields-header">
                  <div>
                    <h2 className="custom-fields-title" id="attendee-fields-title">Attendee registration fields</h2>
                    <p className="form-note">{fields.length} of {MAX_ATTENDANCE_FIELDS} fields · remove any you don’t need</p>
                  </div>
                  <button type="button" className="button button-secondary button-small" onClick={addCustomField} disabled={fields.length >= MAX_ATTENDANCE_FIELDS}>Add field</button>
                </div>

                {fields.length === 0 ? (
                  <p className="fields-empty-note">No registration details will be collected. You can add fields at any time before creating this sheet.</p>
                ) : (
                  <div className="custom-field-list">
                    {fields.map((field, index) => (
                      <div className="attendance-field-row" key={field.key || `custom-${index}`}>
                        {field.key ? (
                          <div className="attendance-default-field">
                            <span className="field-kind-label">Default field</span>
                            <strong>{field.label}</strong>
                            <span>{field.key === "registration_number" ? "Optional attendee identifier" : "Used to identify the attendee"}</span>
                          </div>
                        ) : (
                          <label className="form-field">
                            Custom field {index + 1}
                            <input className="form-control" value={field.label} onChange={(event) => updateField(index, { label: event.target.value })} required maxLength={80} placeholder="e.g. Department" />
                          </label>
                        )}
                        <label className="checkbox-field">
                          <input type="checkbox" checked={field.required} onChange={(event) => updateField(index, { required: event.target.checked })} />
                          Required
                        </label>
                        <button type="button" className="button button-secondary button-small" aria-label={`Remove ${field.label || `field ${index + 1}`}`} onClick={() => removeField(index)}>Remove</button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="form-note">
                  {emailEnabled
                    ? "An email can only be used once per sheet. Check-ins without an email can’t be deduplicated."
                    : "Email collection is off, so duplicate check-ins won’t be blocked automatically."}
                </p>
              </section>

              <div className="button-row page-form-actions">
                <Link href={`/groups/${groupId}`} className="button button-secondary">Cancel</Link>
                <button type="submit" className="button button-primary" disabled={busy || !location}>
                  {busy ? "Creating sheet…" : "Create attendance sheet"}
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
