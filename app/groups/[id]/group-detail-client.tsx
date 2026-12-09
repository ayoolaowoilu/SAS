"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "../../components/navbar";
import ShareAttendance from "../../components/share-attendance";
import { downloadAttendancePdf, type AttendancePdfAttendee, type AttendancePdfSheet } from "../../lib/attendance-pdf";

interface Group {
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
  starts_at: string;
  ends_at: string;
  status: "active" | "closed";
  is_open: boolean | number;
  created_at: string;
  attendee_count: number;
}

export default function GroupDetailClient({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [group, setGroup] = useState<Group | null>(null);
  const [sheets, setSheets] = useState<AttendanceSheet[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);

  const loadGroup = useCallback(async () => {
    try {
      const response = await fetch(`/api/classes/${encodeURIComponent(groupId)}`, { cache: "no-store" });
      const result = await response.json() as { group?: Group; sheets?: AttendanceSheet[]; error?: string };
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) throw new Error(result.error || "Could not load this group.");
      if (!result.group) throw new Error("Group details were not returned.");
      setGroup(result.group);
      setSheets(result.sheets || []);
      setError("");
    } catch (loadError) {
      console.error("[Groups] Could not load group:", loadError);
      setError(loadError instanceof Error ? loadError.message : "Could not load this group.");
    } finally {
      setLoading(false);
    }
  }, [groupId, router]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadGroup(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadGroup]);

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setMessage(`Attendance code ${code} copied.`);
    } catch (copyError) {
      console.error("[Groups] Could not copy attendance code:", copyError);
      setError("Could not copy the code. You can select and copy it manually.");
    }
  }

  async function downloadPdf(code: string) {
    setExportingPdf(true);
    setError("");
    try {
      const response = await fetch(`/api/attendance/${encodeURIComponent(code)}`, { cache: "no-store" });
      const result = await response.json() as {
        error?: string;
        isOwner?: boolean;
        sheet?: AttendancePdfSheet;
        attendees?: AttendancePdfAttendee[];
      };
      if (!response.ok) throw new Error(result.error || "Could not load the attendance report.");
      if (!result.isOwner || !result.sheet || !result.attendees) {
        throw new Error("Could not load the attendance report.");
      }
      await downloadAttendancePdf(result.sheet, result.attendees);
    } catch (exportError) {
      console.error("[Groups] Could not create PDF report:", exportError);
      setError(exportError instanceof Error ? exportError.message : "Could not download the PDF report. Please try again.");
    } finally {
      setExportingPdf(false);
    }
  }

  const checkInCount = sheets.reduce((total, sheet) => total + sheet.attendee_count, 0);

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="page-main">
        {loading ? (
          <div className="loading-state" role="status">Loading group…</div>
        ) : !group ? (
          <section className="empty-state"><h1 className="page-title">Group not found</h1><p>{error || "This group may have been removed or belongs to another account."}</p><Link className="button button-secondary" href="/start">Back to dashboard</Link></section>
        ) : (
          <>
            <Link href="/start" className="back-link">← Back to dashboard</Link>
            <header className="group-page-header">
              <div>
                <p className="page-kicker">{group.course_code || "Group or event"}</p>
                <h1 className="page-title">{group.name}</h1>
                <p className="page-description">Attendance sheets and check-ins saved in this group.</p>
              </div>
              <Link href={`/groups/${group.id}/sheets/new`} className="button button-primary">
                <span aria-hidden="true">+</span> Add attendance sheet
              </Link>
            </header>

            {error && <p className="status-message status-message--error" role="alert">{error}</p>}
            {message && <p className="status-message" role="status">{message}</p>}

            <section className="group-summary-strip" aria-label="Group summary">
              <div><span>Attendance sheets</span><strong>{sheets.length}</strong></div>
              <div><span>Total check-ins</span><strong>{checkInCount}</strong></div>
              <div><span>Created</span><strong>{new Date(group.created_at).toLocaleDateString()}</strong></div>
            </section>

            <section aria-labelledby="sheets-title">
              <div className="section-heading">
                <div>
                  <p className="page-kicker">Group records</p>
                  <h2 id="sheets-title" className="section-title">Attendance sheets</h2>
                </div>
                <span className="section-count">{sheets.length} {sheets.length === 1 ? "sheet" : "sheets"}</span>
              </div>

              {sheets.length === 0 ? (
                <div className="empty-state group-empty-state">
                  <strong>No attendance sheets yet</strong>
                  <p>Create the first sheet for this group, then share the link or code with attendees.</p>
                  <Link href={`/groups/${group.id}/sheets/new`} className="button button-primary">Add attendance sheet</Link>
                </div>
              ) : (
                <div className="group-sheet-list">
                  {sheets.map((sheet) => {
                    const isOpen = Boolean(sheet.is_open);
                    return (
                      <article key={sheet.id} className="group-sheet-card">
                        <div className="group-sheet-details">
                          <div className="group-sheet-title-row">
                            <h3 className="sheet-name">{sheet.title}</h3>
                            <span className={`attendance-status${isOpen ? "" : " attendance-status--closed"}`}>
                              {isOpen ? "Open" : (
                                <>
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <rect x="4" y="10" width="16" height="11" rx="2" />
                                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                                  </svg>
                                  Closed
                                </>
                              )}
                            </span>
                          </div>
                          <div className="sheet-meta">
                            <span>Code <span className="code-badge">{sheet.code}</span></span>
                            <span>{sheet.attendee_count} {sheet.attendee_count === 1 ? "check-in" : "check-ins"}</span>
                            <span>Created {new Date(sheet.created_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="button-row group-sheet-actions">
                          <ShareAttendance code={sheet.code} onShared={setMessage} onError={setError} />
                          <button type="button" className="button button-secondary button-small" onClick={() => copyCode(sheet.code)}>Copy code</button>
                          <Link className="button button-secondary button-small" href={`/session/${sheet.code}`}>View summary</Link>
                          <details className="download-dropdown">
                            <summary className="button button-primary button-small">Download reports</summary>
                            <div className="download-dropdown__menu">
                              <a
                                href={`/api/attendance/${encodeURIComponent(sheet.code)}/export`}
                                onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
                              >
                                CSV spreadsheet
                              </a>
                              <a
                                href={`/api/attendance/${encodeURIComponent(sheet.code)}/export?format=json`}
                                onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
                              >
                                JSON data
                              </a>
                              <button
                                type="button"
                                disabled={exportingPdf}
                                onClick={(event) => {
                                  event.currentTarget.closest("details")?.removeAttribute("open");
                                  void downloadPdf(sheet.code);
                                }}
                              >
                                {exportingPdf ? "Preparing PDF…" : "PDF report"}
                              </button>
                            </div>
                          </details>
                        </div>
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
