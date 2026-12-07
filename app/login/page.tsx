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
              <p className="page-kicker" style={{ color: "#bfcfff" }}>Smart Attendance System</p>
              <h1 className="auth-story-title">Good attendance starts here.</h1>
              <p className="auth-story-text">
                Keep every class register organized, share a simple check-in code, and export your summary whenever you need it.
              </p>
            </div>
            <ul className="auth-feature-list">
              <li><span aria-hidden="true">✓</span> Keep class records in one place</li>
              <li><span aria-hidden="true">✓</span> Share attendance with a short code</li>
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
                {registering ? "Create an account to start managing your classes." : "Sign in to pick up where you left off."}
              </p>
            </div>

            <button type="button" className="button button-secondary google-button" onClick={handleGoogleSignIn} disabled={busy !== null}>
              {busy === "google" ? <span className="button-spinner" aria-hidden="true" /> : <span className="google-mark" aria-hidden="true">G</span>}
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
            <p className="auth-security-note">By continuing, your account and class records are stored securely in your attendance workspace.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
