"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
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
          return;
        }
        const result = await response.json() as { user?: { name?: unknown }; error?: string };
        if (!response.ok) throw new Error(result.error || "Could not load your account.");
        if (typeof result.user?.name !== "string" || !result.user.name.trim()) {
          throw new Error("Your account name was not returned.");
        }
        if (controller.signal.aborted) return;
        setUserName(result.user.name);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("[Navbar] Could not load the current user:", error);
      }
    }

    void loadCurrentUser();
    return () => controller.abort();
  }, [pathname]);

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
        </nav>

        <div className="nav-actions">
          <ThemeToggle />
          {userName ? (
            <Link
              className="nav-session"
              href="/start"
              aria-label={`Signed in as ${userName}. Open your attendance workspace.`}
              onClick={closeMenu}
            >
              <span>Signed in</span>
              <strong>{userName}</strong>
            </Link>
          ) : (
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
