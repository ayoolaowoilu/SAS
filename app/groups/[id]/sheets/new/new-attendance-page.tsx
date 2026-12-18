"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "../../../../components/navbar";
import {
  DEFAULT_ATTENDANCE_FIELDS,
  MAX_ATTENDANCE_FIELDS,
  type AttendanceField,
} from "../../../../lib/attendance-fields";
import { captureDeviceLocation, type DeviceLocation } from "../../../../lib/location";
import type { CheckInMethod } from "../../../../lib/check-in-methods";
import GpsPlatformWarning from "../../../../components/gps-platform-warning";

interface Group {
  id: string;
  name: string;
  course_code: string | null;
}

export default function NewAttendancePage({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [group, setGroup] = useState<Group | null>(null);
  const [title, setTitle] = useState("");
  const [fields, setFields] = useState<AttendanceField[]>(() => DEFAULT_ATTENDANCE_FIELDS.map((field) => ({ ...field })));
  const [checkInMethods, setCheckInMethods] = useState<CheckInMethod[]>(["LINK", "QR"]);
  const [activityLocation, setActivityLocation] = useState<DeviceLocation | null>(null);
  const [radiusM, setRadiusM] = useState(30);
  const [locating, setLocating] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  function toggleCheckInMethod(method: CheckInMethod) {
    setCheckInMethods((current) => {
      const next = current.includes(method)
        ? current.filter((value) => value !== method)
        : [...current, method];
      if (method === "GPS" && !next.includes("GPS")) setActivityLocation(null);
      return next;
    });
    setError("");
  }

  async function captureActivityLocation() {
    setError("");
    setActivityLocation(null);
    setLocating(true);
    try {
      const location = await captureDeviceLocation();
      setActivityLocation(location);
      const accuracyLimitM = Math.min(100, radiusM);
      if (location.accuracyM > accuracyLimitM) {
        setError(`This location fix is about ±${Math.round(location.accuracyM)} m. GPS check-in needs a fix within ${accuracyLimitM} m. Try a mobile phone outdoors, or increase the radius.`);
      }
    } catch (locationError) {
      setError(locationError instanceof Error ? locationError.message : "Could not capture the activity location.");
    } finally {
      setLocating(false);
    }
  }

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

  async function createAttendance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checkInMethods.length === 0) {
      setError("Choose at least one check-in method.");
      return;
    }
    if (checkInMethods.includes("GPS")) {
      if (!activityLocation) {
        setError("Capture the activity location or turn off GPS check-in.");
        return;
      }
      if (activityLocation.accuracyM > Math.min(100, radiusM)) {
        setError("The captured location is not accurate enough for this radius. Try again on a mobile phone or choose a wider radius.");
        return;
      }
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/classes/${encodeURIComponent(groupId)}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          durationMinutes,
          customFields: fields,
          checkInMethods,
          ...(checkInMethods.includes("GPS") && activityLocation
            ? { ...activityLocation, radiusM }
            : {}),
        }),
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
              <p className="page-description">Choose how attendees can check in. GPS is optional, and link or QR check-in never asks for device location.</p>
            </header>

            {error && <p className="status-message status-message--error" role="alert">{error}</p>}

            <form onSubmit={createAttendance} className="panel form-stack">
              <label className="form-field">
                Activity title
                <input className="form-control" value={title} onChange={(event) => setTitle(event.target.value)} required minLength={2} maxLength={160} placeholder="e.g. Morning meetup" />
              </label>

              <label className="form-field">
                Open for (minutes)
                <input className="form-control" type="number" min={5} max={720} value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} required />
                <span className="form-note">Check-in closes automatically when time runs out.</span>
              </label>

              <fieldset className="check-in-methods">
                <legend className="check-in-methods__title">Choose available check-in methods</legend>
                <p className="form-note">Attendees can choose any enabled method. Device location is only requested for GPS check-in.</p>
                <div className="check-in-method-options">
                  {([
                    ["LINK", "Share link", "No device location is requested."],
                    ["QR", "Live QR code", "Scan the rotating code with a phone camera."],
                    ["AREA", "Approximate area", "A rough internet-area estimate; no GPS permission."],
                    ["GPS", "GPS proximity", "Checks distance from the saved activity location."],
                  ] as const).map(([method, label, description]) => (
                    <label className="check-in-method-option" key={method}>
                      <input
                        type="checkbox"
                        checked={checkInMethods.includes(method)}
                        onChange={() => toggleCheckInMethod(method)}
                      />
                      <span>
                        <strong>{label}</strong>
                        <small>{description}</small>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {checkInMethods.includes("GPS") && (
                <section className="gps-setup">
                  <GpsPlatformWarning />
                  <p className="form-note">Use a phone with Precise Location enabled for best results. Indoor readings may still be inaccurate. Attendees may choose a link, QR, or approximate-area check-in instead.</p>
                  <label className="form-field">
                    GPS check-in radius (metres)
                    <input
                      className="form-control"
                      type="number"
                      min={10}
                      max={10000}
                      value={radiusM}
                      onChange={(event) => setRadiusM(Number(event.target.value))}
                      required
                    />
                    <span className="form-note">Default is 30 m. The activity location is only captured when you press the button below.</span>
                  </label>
                  <button type="button" className="button button-secondary button-block" onClick={captureActivityLocation} disabled={locating}>
                    {locating ? "Capturing location…" : activityLocation ? "Capture location again" : "Set activity location"}
                  </button>
                  {activityLocation && (
                    <p className="form-note" role="status">Location captured with ±{Math.round(activityLocation.accuracyM)} m accuracy.</p>
                  )}
                </section>
              )}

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
                <button type="submit" className="button button-primary" disabled={busy}>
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
