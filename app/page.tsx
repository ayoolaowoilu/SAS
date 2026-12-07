"use client";
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Navbar from './components/navbar';
import { UPDATES } from './lib/update-data';

export default function SASLandingPage() {
  const router = useRouter();
  const latest = UPDATES[0];

  return (
    <div style={{ backgroundColor: 'var(--background)', color: 'var(--foreground)', minHeight: '100vh', fontFamily: "-apple-system, sans-serif" }}>
      <Navbar />
      <main style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        padding: '2rem 1.5rem', textAlign: 'center', maxWidth: '800px', margin: '0 auto'
      }}>


        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <SASLogo />
          <span style={{ fontSize: '1.25rem', fontWeight: 700 }}>SAS</span>
        </motion.div>

        {/* Responsive Headline */}
        <motion.h1 
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          style={{ 
            fontSize: 'clamp(2.5rem, 8vw, 3.5rem)', // Scales down automatically
            fontWeight: 800, marginBottom: '1rem', lineHeight: 1.1, letterSpacing: '-0.03em' 
          }}
        >
          Attendance, organized from group to check-in
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          style={{ fontSize: '1.1rem', color: 'var(--muted-strong)', marginBottom: '2.5rem', maxWidth: '500px' }}
        >
          Create a group, add an attendance sheet, share a link, and follow check-ins from one dashboard.
        </motion.p>

        {/* Always show the newest entry from the release notes. */}
        <motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ delay: 0.25 }}
  whileHover={{ y: -2 }}
  onClick={() => router.push('/updates')}
  style={{
    width: '100%',
    maxWidth: '520px',
    marginBottom: '2.5rem',
    border: '1px solid var(--line)',
    borderRadius: '0.875rem',
    padding: '0.875rem 1.25rem',
    backgroundColor: 'var(--surface)',
    textAlign: 'left',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '0.875rem',
    flexWrap: 'wrap',
  }}
>
  <div style={{ flex: 1, minWidth: '200px' }}>
    <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginBottom: '0.125rem' }}>
      Latest Update &middot; {latest.date}
    </div>
    <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--foreground)', marginBottom: '0.125rem' }}>
      {latest.title}
    </div>
    <div
      style={{
        fontSize: '0.78rem',
        color: 'var(--muted)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {latest.summary}
    </div>
  </div>
  <span style={{ fontSize: '0.9rem', color: 'var(--foreground)', flexShrink: 0 }}>
    Read More
  </span>
</motion.div>

        {/* CTA Buttons */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }}
          style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center', width: '100%' }}
        >
          <Button onClick={() => router.push('/start')} primary>Get Started</Button>
          <Button onClick={() => router.push('/join-session')}>Check In</Button>
          <Button onClick={() => router.push('/features')}>Features</Button>
        </motion.div>

        {/* Feature Pills */}
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '3rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          {['Recent check-ins', 'Group sheets', 'CSV Reports', 'Up to 15 fields'].map((text) => (
            <span key={text} style={{ padding: '0.4rem 0.8rem', border: '1px solid var(--line)', borderRadius: '999px', fontSize: '0.8rem', color: 'var(--muted)' }}>
              {text}
            </span>
          ))}
        </div>

        <section className="landing-flow" aria-labelledby="landing-flow-title">
          <div className="landing-section-heading">
            <p className="page-kicker">A simple workflow</p>
            <h2 id="landing-flow-title">From a group to a live register.</h2>
            <p>Create a group, add the attendance sheets you need, and keep every check-in together.</p>
          </div>
          <div className="landing-step-grid">
            <article className="landing-step">
              <span className="landing-step-number">01</span>
              <h3>Create a group</h3>
              <p>Organize an event, team, class, or any activity in its own space.</p>
            </article>
            <article className="landing-step">
              <span className="landing-step-number">02</span>
              <h3>Add an attendance sheet</h3>
              <p>Set the location radius and check-in window, then share a link or code.</p>
            </article>
            <article className="landing-step">
              <span className="landing-step-number">03</span>
              <h3>Follow recent check-ins</h3>
              <p>See activity on your dashboard and download a report whenever you need it.</p>
            </article>
          </div>
          <div className="landing-fields-card">
            <div>
              <p className="page-kicker">Flexible registration</p>
              <h3>Collect only the details you need.</h3>
              <p>New sheets start with name, email, and registration number. Remove any field, or add your own, up to 15 fields total.</p>
            </div>
            <div className="landing-field-chips" aria-label="Default attendee fields">
              <span>Full name <small>Removable</small></span>
              <span>Email address <small>Removable</small></span>
              <span>Registration number <small>Removable</small></span>
            </div>
          </div>
        </section>
      </main>

    </div>
  );
}

function Button({ children, onClick, primary }: { children: React.ReactNode, onClick: () => void, primary?: boolean }) {
  return (
    <motion.button
      whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}
      onClick={onClick}
      style={{
        padding: '0.8rem 1.5rem',
        backgroundColor: primary ? 'var(--primary)' : 'var(--surface)',
        color: primary ? 'var(--primary-foreground)' : 'var(--foreground)',
        border: primary ? 'none' : '1px solid var(--line)',
        borderRadius: '0.5rem',
        fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem'
      }}
    >
      {children}
    </motion.button>
  );
}

export function SASLogo() {
  return <Image src="/logo.svg" alt="SAS Logo" width={32} height={32} />;
}