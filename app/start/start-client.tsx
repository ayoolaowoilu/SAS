"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { signOut as nextAuthSignOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import Navbar from "../components/navbar";

interface Group {
  id: string;
  name: string;
  course_code: string | null;
  created_at: string;
}

interface AttendanceSheet {
  class_session_id: string;
  attendee_count: number;
}

interface RecentActivity {
  id: string;
  attendee_label: string;
  checked_in_at: string;
  sheet_title: string;
  code: string;
  group_name: string;
}

interface Account {
  id: string;
  name: string;
  email: string;
}

export default function StartPage() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [sheets, setSheets] = useState<AttendanceSheet[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [error, setError] = useState("");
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
      const dashboardResult = await dashboardResponse.json() as {
        classes?: Group[];
        sheets?: AttendanceSheet[];
        recentActivity?: RecentActivity[];
        error?: string;
      };
      if (!accountResponse.ok || !dashboardResponse.ok) {
        throw new Error(accountResult.error || dashboardResult.error || "Could not load your dashboard.");
      }
      setAccount(accountResult.user || null);
      setGroups(dashboardResult.classes || []);
      setSheets(dashboardResult.sheets || []);
      setRecentActivity(dashboardResult.recentActivity || []);
      setError("");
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

  async function signOut() {
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      await nextAuthSignOut({ redirect: false });
      router.replace("/login");
    } catch (signOutError) {
      console.error("[Dashboard] Could not sign out:", signOutError);
      setError(signOutError instanceof Error ? signOutError.message : "Could not sign out.");
    }
  }

  const checkInCount = sheets.reduce((total, sheet) => total + sheet.attendee_count, 0);

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="page-main">
        {loading ? (
          <div className="loading-state" role="status">Loading your attendance workspace…</div>
        ) : (
          <>
            <header className="dashboard-header dashboard-welcome">
              <div className="dashboard-welcome-copy">
                <p className="page-kicker">Your workspace</p>
                <h1 className="page-title">Welcome{account?.name ? `, ${account.name}` : " back"}.</h1>
                <p className="page-description">Manage your groups, attendance sheets, and check-ins from one place.</p>
              </div>
              <div className="account-tools">
                <Link href="/groups/new" className="button button-primary">Create a group</Link>
                {account && <div className="account-chip"><span>Signed in as</span><strong>{account.email}</strong></div>}
                <button type="button" className="button button-secondary button-small" onClick={signOut}>Sign out</button>
              </div>
            </header>

            {error && <p className="status-message status-message--error" role="alert">{error}</p>}

            <section className="dashboard-stats" aria-label="Workspace overview">
              <article className="dashboard-stat"><span>Groups</span><strong>{groups.length}</strong></article>
              <article className="dashboard-stat"><span>Attendance sheets</span><strong>{sheets.length}</strong></article>
              <article className="dashboard-stat"><span>Total check-ins</span><strong>{checkInCount}</strong></article>
            </section>

            <div className="dashboard-content-grid">
              <section className="dashboard-groups-section" aria-labelledby="groups-title">
                <div className="section-heading">
                  <div>
                    <p className="page-kicker">Organize attendance</p>
                    <h2 id="groups-title" className="section-title">Groups and events</h2>
                  </div>
                  <span className="section-count">{groups.length} {groups.length === 1 ? "group" : "groups"}</span>
                </div>
                <div className="group-grid">
                  {groups.map((group) => {
                    const groupSheets = sheets.filter((sheet) => sheet.class_session_id === group.id);
                    const checkIns = groupSheets.reduce((total, sheet) => total + sheet.attendee_count, 0);
                    return (
                      <Link key={group.id} href={`/groups/${group.id}`} className="group-card group-card-link">
                        <div className="group-card-heading">
                          <span className="group-card-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="3" y="4" width="18" height="16" rx="3" />
                              <path d="M8 9h8M8 13h5" />
                            </svg>
                          </span>
                          <span className="group-card-arrow" aria-hidden="true">↗</span>
                        </div>
                        <h3 className="group-card-title">{group.name}</h3>
                        <p className="group-card-reference">{group.course_code || "Group or event"} · Created {new Date(group.created_at).toLocaleDateString()}</p>
                        <div className="group-card-metrics">
                          <span>{groupSheets.length} {groupSheets.length === 1 ? "sheet" : "sheets"}</span>
                          <span>{checkIns} {checkIns === 1 ? "check-in" : "check-ins"}</span>
                        </div>
                        <span className="group-card-open">Manage group <span aria-hidden="true">→</span></span>
                      </Link>
                    );
                  })}
                  <Link href="/groups/new" className="group-card group-card--add dashboard-add-group">
                    <span className="add-group-icon" aria-hidden="true">+</span>
                    <span className="add-group-title">Create a group</span>
                    <span className="add-group-description">Start a class, event, or activity.</span>
                  </Link>
                </div>
              </section>

              <aside className="dashboard-sidebar" aria-label="Recent activity and helpful links">
                <section className="panel recent-activity dashboard-activity" aria-labelledby="recent-activity-title">
                  <div className="activity-heading">
                    <div>
                      <p className="page-kicker">Latest activity</p>
                      <h2 id="recent-activity-title" className="panel-title">Recent check-ins</h2>
                    </div>
                    <span className="activity-live-label">Latest first</span>
                  </div>
                  {recentActivity.length === 0 ? (
                    <div className="activity-empty">
                      <span className="activity-empty-icon" aria-hidden="true">↗</span>
                      <p>New check-ins will appear here when someone attends.</p>
                    </div>
                  ) : (
                    <ol className="activity-list">
                      {recentActivity.map((activity) => (
                        <li key={activity.id} className="activity-item">
                          <span className="activity-marker" aria-hidden="true" />
                          <div className="activity-copy">
                            <p><strong>{activity.attendee_label}</strong> checked in</p>
                            <span>{activity.sheet_title} · {activity.group_name}</span>
                            <time dateTime={activity.checked_in_at}>{new Date(activity.checked_in_at).toLocaleString()}</time>
                          </div>
                          <Link className="activity-link" href={`/session/${activity.code}`} aria-label={`View ${activity.sheet_title} attendance`}>View</Link>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                <section className="dashboard-shortcuts" aria-labelledby="dashboard-shortcuts-title">
                  <p className="page-kicker">Need something else?</p>
                  <h2 id="dashboard-shortcuts-title">Helpful links</h2>
                  <Link href="/join-session">
                    <span>Join an attendance session</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                  <Link href="/docs">
                    <span>Read the organizer guide</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </section>
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
