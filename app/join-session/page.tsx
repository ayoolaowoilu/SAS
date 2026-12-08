"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../components/navbar";

export default function JoinSessionPage() {
  const router = useRouter();
  const [code, setCode] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.length === 6) router.push(`/session/${code}`);
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="page-main page-main--narrow">
        <p className="page-kicker">Attendee check-in</p>
        <h1 className="page-title">Check in to attendance</h1>
        <p className="page-description">Enter the attendance code you were given. You’ll choose from the check-in methods enabled by the organizer; device location is only requested for GPS check-in.</p>

        <form onSubmit={submit} className="join-card form-stack">
          <label className="form-field" htmlFor="attendance-code">
            Six-character attendance code
            <input
              id="attendance-code"
              className="form-control code-input"
              type="text"
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
              maxLength={6}
              minLength={6}
              required
              placeholder="ABC234"
              aria-describedby="code-help"
            />
            <span id="code-help" className="form-note">The code is not case-sensitive.</span>
          </label>
          <button type="submit" className="button button-primary button-block" disabled={code.length !== 6}>Continue to check-in</button>
        </form>
      </main>
    </div>
  );
}
