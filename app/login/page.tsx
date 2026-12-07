"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Navbar from "../components/navbar";

export default function LoginPage() {
  const router = useRouter();
  const [registering, setRegistering] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"credentials" | "google" | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy("credentials");
    try {
      const response = await fetch(`/api/auth/${registering ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error || "Could not authenticate. Please try again.");
        return;
      }
      router.replace("/start");
    } catch (requestError) {
      console.error("[Auth] Request failed:", requestError);
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function handleGoogleSignIn() {
    setError("");
    setBusy("google");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not clear the current session.");
      await signIn("google", { redirectTo: "/start" });
    } catch (signInError) {
      console.error("[Auth] Google sign-in failed:", signInError);
      setError("Google sign-in is unavailable. Check the Google OAuth keys and try again.");
      setBusy(null);
    }
  }

  function switchMode() {
    setRegistering((current) => !current);
    setError("");
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="page-main page-main--narrow">
        <div className="auth-layout">
          <aside className="auth-story">
            <div className="brand">
              <Image src="/logo.svg" alt="" width={32} height={32} />
              <span>SAS</span>
            </div>
            <div className="auth-story-copy">
              <p className="page-kicker" style={{ color: "#d0d0d0" }}>Smart Attendance System</p>
              <h1 className="auth-story-title">Good attendance starts here.</h1>
              <p className="auth-story-text">
                Keep attendance organized across groups and events, share a direct check-in link, and export your summary whenever you need it.
              </p>
            </div>
            <ul className="auth-feature-list">
              <li><span aria-hidden="true">✓</span> Keep attendance records in one place</li>
              <li><span aria-hidden="true">✓</span> Share a link or short code</li>
              <li><span aria-hidden="true">✓</span> Download reports when you need them</li>
            </ul>
          </aside>

          <section className="auth-card" aria-labelledby="auth-title">
            <div className="auth-card-heading">
              <p className="page-kicker">{registering ? "Get started" : "Welcome back"}</p>
              <h2 className="auth-card-title" id="auth-title">
                {registering ? "Create your account" : "Sign in"}
              </h2>
              <p className="auth-card-description">
                {registering ? "Create an account to manage your attendance sheets." : "Sign in to pick up where you left off."}
              </p>
            </div>

            <button type="button" className="button button-secondary google-button" onClick={handleGoogleSignIn} disabled={busy !== null}>
              {busy === "google" ? <span className="button-spinner" aria-hidden="true" /> : (
                <svg className="google-icon" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
                  <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-2 4.6-4.2 6v5.1h6.8c4-3.7 6-9.2 6-14.8z" />
                  <path fill="#34A853" d="M24 44c5.4 0 9.9-1.8 13.2-4.8l-6.8-5.1c-1.9 1.3-4.3 2-6.4 2-5 0-9.3-3.4-10.9-8h-7v5.2C9.4 39.5 16.2 44 24 44z" />
                  <path fill="#FBBC05" d="M13.1 28.1c-.4-1.2-.7-2.5-.7-3.9s.3-2.7.7-3.9v-5.2h-7c-1.4 2.7-2.1 5.8-2.1 9.1s.8 6.4 2.1 9.1l7-5.2z" />
                  <path fill="#EA4335" d="M24 12.3c2.9 0 5.5 1 7.5 2.9l5.6-5.6C33.9 6.4 29.4 4.5 24 4.5c-7.8 0-14.6 4.5-17.9 11.1l7 5.2c1.6-4.6 5.9-8 10.9-8z" />
                </svg>
              )}
              Continue with Google
            </button>

            <div className="auth-divider"><span>or use email</span></div>

            <form onSubmit={handleSubmit} className="form-stack">
              {registering && (
                <label className="form-field">
                  Full name
                  <input className="form-control" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={100} placeholder="Your name" />
                </label>
              )}
              <label className="form-field">
                Email address
                <input className="form-control" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} placeholder="you@example.com" />
              </label>
              <label className="form-field">
                Password
                <input className="form-control" type="password" autoComplete={registering ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={registering ? 10 : 1} maxLength={128} placeholder={registering ? "At least 10 characters" : "Your password"} />
              </label>

              {error && <p className="status-message status-message--error" role="alert">{error}</p>}

              <button type="submit" className="button button-primary button-block" disabled={busy !== null}>
                {busy === "credentials" ? <><span className="button-spinner" aria-hidden="true" /> Please wait...</> : registering ? "Create account" : "Sign in with email"}
              </button>
            </form>

            <p className="auth-switch">
              {registering ? "Already have an account?" : "New to SAS?"}{" "}
              <button type="button" className="text-button" onClick={switchMode} disabled={busy !== null}>
                {registering ? "Sign in" : "Create an account"}
              </button>
            </p>
            <p className="auth-security-note">By continuing, your account and attendance records are stored securely in your workspace.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
