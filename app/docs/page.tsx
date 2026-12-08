import Link from "next/link";
import Navbar from "../components/navbar";

const checkInMethods = [
  {
    name: "Share link",
    location: "No device location",
    description: "Attendees open the link and submit the form. This is the simplest no-location option.",
  },
  {
    name: "Live QR code",
    location: "No device location",
    description: "Attendees scan the organizer’s rotating code with a phone camera. A fresh scan selects QR check-in automatically.",
  },
  {
    name: "Approximate area",
    location: "No GPS permission",
    description: "Adds a rough area estimate from the attendee’s internet connection. It can be unavailable or inaccurate and is saved only when chosen.",
  },
  {
    name: "GPS proximity",
    location: "Requests device location",
    description: "Checks the attendee’s reported position against the activity location and radius set by the organizer.",
  },
];

export default function UserGuidePage() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="page-main page-main--narrow guide-page">
        <header className="guide-hero">
          <p className="page-kicker">Help and instructions</p>
          <h1 className="page-title">How to use SAS</h1>
          <p className="page-description">
            Create an attendance sheet, choose how people can check in, and keep the results together.
            Attendees do not need an account.
          </p>
        </header>

        <nav className="guide-toc" aria-label="Guide sections">
          <a href="#organizers">For organizers</a>
          <a href="#methods">Check-in options</a>
          <a href="#attendees">For attendees</a>
          <a href="#help">Common questions</a>
        </nav>

        <section className="panel guide-section" id="organizers" aria-labelledby="organizers-title">
          <div className="guide-section-heading">
            <span className="guide-step-number" aria-hidden="true">01</span>
            <div>
              <p className="page-kicker">Setup</p>
              <h2 className="panel-title" id="organizers-title">For organizers</h2>
            </div>
          </div>
          <ol className="guide-steps">
            <li>
              <h3>Sign in and create a group</h3>
              <p>Choose <strong>Get Started</strong> to create an account, or sign in with email or Google. From your workspace, add a group or event to keep related sheets together.</p>
            </li>
            <li>
              <h3>Add an attendance sheet</h3>
              <p>Open the group, select <strong>Add attendance sheet</strong>, enter a title, and choose how long check-in stays open (5 minutes to 12 hours).</p>
            </li>
            <li>
              <h3>Choose methods and registration fields</h3>
              <p>Select the check-in methods attendees may use. Sheets start with share link and QR enabled. You can turn on approximate area or GPS, and choose the name, email, registration number, and custom fields you need (up to 15 fields).</p>
            </li>
            <li>
              <h3>Share and manage check-ins</h3>
              <p>Share the attendance link or six-character code. The live summary updates every five seconds; download a CSV report or close the sheet whenever you need.</p>
            </li>
          </ol>
        </section>

        <section className="panel guide-section" id="methods" aria-labelledby="methods-title">
          <div className="guide-section-heading">
            <span className="guide-step-number" aria-hidden="true">02</span>
            <div>
              <p className="page-kicker">Pick what fits</p>
              <h2 className="panel-title" id="methods-title">Check-in options</h2>
            </div>
          </div>
          <p className="guide-intro">The organizer chooses which options are available for each sheet. Link and QR do not ask for device location. Keep those enabled and leave the location options off for check-in without location.</p>
          <div className="guide-method-grid">
            {checkInMethods.map((method) => (
              <article className="guide-method-card" key={method.name}>
                <span className="guide-method-location">{method.location}</span>
                <h3>{method.name}</h3>
                <p>{method.description}</p>
              </article>
            ))}
          </div>
          <aside className="guide-callout">
            <strong>GPS setup:</strong> The organizer must capture the activity location and set a radius (10–10,000 metres; 30 metres by default). A mobile phone with Precise Location enabled is recommended. Computers and indoor readings can be inaccurate. Attendees can choose another enabled method instead.
          </aside>
          <p className="form-note">Approximate area is an estimate, not proof of someone’s exact location. Attendee GPS coordinates are used to calculate distance and are not saved.</p>
        </section>

        <section className="panel guide-section" id="attendees" aria-labelledby="attendees-title">
          <div className="guide-section-heading">
            <span className="guide-step-number" aria-hidden="true">03</span>
            <div>
              <p className="page-kicker">Check in</p>
              <h2 className="panel-title" id="attendees-title">For attendees</h2>
            </div>
          </div>
          <ol className="guide-steps">
            <li><p>Open the link from the organizer, or choose <strong>Check In</strong> and enter the six-character code. The code is not case-sensitive.</p></li>
            <li><p>Complete the requested registration fields.</p></li>
            <li><p>Choose one of the methods enabled for the sheet. Scanning the live QR code selects QR automatically. Device location is only requested if you choose GPS.</p></li>
            <li><p>Select <strong>Check in</strong> and wait for confirmation. If the QR code has expired, wait for it to refresh and scan again.</p></li>
          </ol>
          <p className="form-note">Each browser can check in once per sheet, including shared devices. If the sheet collects email, each email address can also be used once. No account is needed to check in.</p>
        </section>

        <section className="panel guide-section" id="help" aria-labelledby="help-title">
          <div className="guide-section-heading">
            <span className="guide-step-number" aria-hidden="true">04</span>
            <div>
              <p className="page-kicker">Troubleshooting</p>
              <h2 className="panel-title" id="help-title">Common questions</h2>
            </div>
          </div>
          <div className="guide-faq">
            <details>
              <summary>Do I have to share my location?</summary>
              <p>No. Use an enabled share link or QR option. Approximate area and GPS are optional methods.</p>
            </details>
            <details>
              <summary>Why is my GPS position inaccurate?</summary>
              <p>Many computers do not have GPS, and indoor spaces can weaken location signals. Try a mobile phone outdoors with Precise Location enabled, or select another enabled method.</p>
            </details>
            <details>
              <summary>Why is the approximate area missing or wrong?</summary>
              <p>It is a rough estimate from the internet connection. It may be unavailable or inaccurate, for example when using a VPN or mobile network.</p>
            </details>
            <details>
              <summary>Why can’t I check in again with my email?</summary>
              <p>Each browser can check in once per sheet. When email is collected, the same address can also be used once. Clearing browser data or switching browsers can reset the browser limit, so it is a practical duplicate check, not identity verification.</p>
            </details>
          </div>
        </section>

        <div className="guide-actions">
          <Link className="button button-primary" href="/start">Create an attendance sheet</Link>
          <Link className="button button-secondary" href="/join-session">Check in with a code</Link>
        </div>
      </main>
    </div>
  );
}
