"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { signOut as nextAuthSignOut } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { SASLogo } from "../page";
import ThemeToggle from "./theme-toggle";

const publicNavLinks = [
  { label: "Features", href: "/features" },
  { label: "User guide", href: "/docs" },
  { label: "My attendance", href: "/start" },
  { label: "Check in", href: "/join-session" },
  { label: "Updates", href: "/updates" },
];

const signedInNavLinks = [
  { label: "Dashboard", href: "/start" },
  { label: "Create group", href: "/groups/new" },
  { label: "Check in", href: "/join-session" },
  { label: "Features", href: "/features" },
  { label: "User guide", href: "/docs" },
  { label: "Updates", href: "/updates" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [signOutError, setSignOutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const navLinks = userName ? signedInNavLinks : publicNavLinks;

  function closeMenu() {
    setMenuOpen(false);
  }

  useEffect(() => {
    const controller = new AbortController();
    async function loadCurrentUser() {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setUserName(null);
          setUserEmail(null);
          return;
        }
        const result = await response.json() as { user?: { name?: unknown; email?: unknown }; error?: string };
        if (!response.ok) throw new Error(result.error || "Could not load your account.");
        if (typeof result.user?.name !== "string" || !result.user.name.trim()) {
          throw new Error("Your account name was not returned.");
        }
        if (typeof result.user.email !== "string" || !result.user.email.trim()) {
          throw new Error("Your account email was not returned.");
        }
        if (controller.signal.aborted) return;
        setUserName(result.user.name);
        setUserEmail(result.user.email);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("[Navbar] Could not load the current user:", error);
      }
    }

    void loadCurrentUser();
    return () => controller.abort();
  }, [pathname]);

  async function handleSignOut() {
    setSignOutError("");
    setSigningOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not sign out. Please try again.");
      await nextAuthSignOut({ redirect: false });
      setUserName(null);
      setUserEmail(null);
      closeMenu();
      router.replace("/login");
    } catch (error) {
      console.error("[Navbar] Could not sign out:", error);
      setSignOutError(error instanceof Error ? error.message : "Could not sign out.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="site-header">
      <div className="nav-inner">
        <Link href="/" className="brand" aria-label="SAS home" onClick={closeMenu}>
          <SASLogo />
          <span>SAS</span>
        </Link>

        <nav id="primary-navigation" className={`nav-links${menuOpen ? " is-open" : ""}`} aria-label="Primary navigation">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="nav-link"
              aria-current={pathname === link.href ? "page" : undefined}
              onClick={closeMenu}
            >
              {link.label}
            </Link>
          ))}
          {userEmail && (
            <div className="nav-account">
              <div className="nav-account-details">
                <span>Signed in as</span>
                <strong>{userEmail}</strong>
              </div>
              <button type="button" className="button button-secondary button-small nav-signout" onClick={handleSignOut} disabled={signingOut}>
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
              {signOutError && <p className="nav-account-error" role="alert">{signOutError}</p>}
            </div>
          )}
        </nav>

        <div className="nav-actions">
          <ThemeToggle />
          {!userName && (
            <Link className="button button-primary nav-cta" href="/login">
              Sign in
            </Link>
          )}
          <button
            type="button"
            className="nav-toggle"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {menuOpen ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
