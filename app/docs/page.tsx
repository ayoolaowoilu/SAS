import Link from "next/link";
import Navbar from "../components/navbar";

const checkInMethods = [
  {
    name: "Share link",
    location: "No location needed",
    description: "Attendees open the link and submit the form. This is the simplest no-location option.",
  },
  {
    name: "QR code",
    location: "No location needed",
    description: "Attendees scan the organizer’s code with a phone camera.",
  },
  {
    name: "Area estimate",
    location: "No location needed",
    description: "Shows a rough idea of the attendee’s area. It may not always be available or correct.",
  },
  {
    name: "Near the activity",
    location: "Uses your location",
    description: "Checks that attendees are close to the place set for the activity.",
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
              <p>Select how attendees can check in. Sheets start with a share link and QR code. You can also offer an area estimate or check that people are near the activity. Choose the name, email, registration number, and other details you need (up to 15 fields).</p>
            </li>
            <li>
              <h3>Share and manage check-ins</h3>
              <p>Share the attendance link or six-character code. The live summary updates every five seconds; download a CSV, PDF, or JSON report named with the sheet title and code whenever you need.</p>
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
          <p className="guide-intro">The organizer chooses which options are available for each sheet. A share link or QR code won’t ask to use your location. Leave the location options off if you don’t want them.</p>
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
            <strong>Near the activity:</strong> The organizer sets the activity place and how close attendees need to be. A phone used outside usually gives the best result. Computers and indoor spaces may show the wrong place. Attendees can choose another option instead.
          </aside>
          <p className="form-note">The area estimate may be wrong. An attendee’s location is only used to check distance and is not saved.</p>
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
            <li><p>Choose one of the options enabled for the sheet. Scanning the QR code selects it automatically. Your location is only used if you choose <strong>Near the activity</strong>.</p></li>
            <li><p>Select <strong>Check in</strong> and wait for confirmation. If the QR code has expired, wait for it to refresh and scan again.</p></li>
          </ol>
          <p className="form-note">You can check in once from each device for a sheet. People sharing a device share this limit. No account is needed.</p>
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
              <summary>Do I have to share where I am?</summary>
              <p>No. A share link or QR code does not use your location. The other options are up to you.</p>
            </details>
            <details>
              <summary>Why does it say I’m too far away?</summary>
              <p>Your device may not be showing the right place. Try using your phone outside, move closer to the activity, or choose another option.</p>
            </details>
            <details>
              <summary>Why is my area estimate missing or wrong?</summary>
              <p>It is only a rough estimate and may not always be available or correct.</p>
            </details>
            <details>
              <summary>Why does it say I have already checked in?</summary>
              <p>You can check in once from each device for a sheet. This helps prevent repeat check-ins, but it can’t confirm who is using the device.</p>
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
