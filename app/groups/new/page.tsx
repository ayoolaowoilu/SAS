"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "../../components/navbar";

export default function NewGroupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, courseCode }),
      });
      const result = await response.json() as { id?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Could not create the group.");
      if (!result.id) throw new Error("The group was created but its page could not be opened.");
      router.push(`/groups/${result.id}`);
    } catch (createError) {
      console.error("[Groups] Could not create group:", createError);
      setError(createError instanceof Error ? createError.message : "Could not create the group.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="page-main page-main--narrow">
        <Link href="/start" className="back-link">← Back to dashboard</Link>
        <header className="page-intro">
          <p className="page-kicker">New group</p>
          <h1 className="page-title">Create a group or event</h1>
          <p className="page-description">Groups keep related attendance sheets and check-ins together.</p>
        </header>
        {error && <p className="status-message status-message--error" role="alert">{error}</p>}
        <form onSubmit={createGroup} className="panel form-stack">
          <label className="form-field">
            Group or event name
            <input className="form-control" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={160} placeholder="e.g. Community workshop" autoFocus />
          </label>
          <label className="form-field">
            Reference code <span className="form-note">Optional</span>
            <input className="form-control" value={courseCode} onChange={(event) => setCourseCode(event.target.value)} maxLength={40} placeholder="e.g. TEAM-01" />
          </label>
          <div className="button-row page-form-actions">
            <Link href="/start" className="button button-secondary">Cancel</Link>
            <button type="submit" className="button button-primary" disabled={busy}>{busy ? "Creating group…" : "Create group"}</button>
          </div>
        </form>
      </main>
    </div>
  );
}
