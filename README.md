
# SAS — Smart Attendance System

<p align="center">
  <img src="./public/logo.svg" alt="SAS Logo" width="120" height="120" />
</p>

<p align="center">
  <b>A modern attendance tracking platform for teams, groups, and events.</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18.x-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/TypeScript-Ready-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-Styled-38BDF8?style=flat-square&logo=tailwind-css&logoColor=white" />
  <img src="https://img.shields.io/badge/License-MIT-green.svg?style=flat-square" />
</p>

---

## Overview

**SAS (Smart Attendance System)** is a streamlined web application for tracking attendance at groups, team activities, workshops, and events.

---

## Key Features

* **Accounts:** Sign up with email and password or Google, then return to your saved groups and attendance records.
* **Shareable attendance:** Create a sheet under a group or event and share its direct link or six-character code.
* **Registration fields:** Start with name, email, and registration number; remove any defaults or add custom fields, up to 15 total.
* **Location radius:** Check-ins are accepted only within the configured distance of the attendance location.
* **Live summaries:** Attendance counts refresh every five seconds, with recent check-ins on the dashboard and downloadable CSV reports.
* **MySQL storage:** Accounts, groups, attendance sheets, custom answers, and records are stored in MySQL.
* **Protected dashboard:** Attendance management and reports require a signed-in account; attendee check-in links stay public.
* **Type-Safe Architecture:** Built with strict TypeScript and React to ensure rock-solid performance and developer ergonomics.
* **Modern UI/UX:** Styled cleanly using Tailwind CSS and Framer Motion micro-interactions for a silky smooth experience.
* **Responsive Design:** Optimized for mobile phones, tablets, and desktop displays.

---

## Preview

<p align="center">
  <img src="./public/screenshot.png" alt="SAS Dashboard Preview" width="100%" style="border-radius: 8px;" />
</p>

---

## Tech Stack

* **Frontend:** React, TypeScript, Next.js
* **Styling:** Tailwind CSS, Framer Motion
* **Storage:** MySQL (primary); optional Redis revisions for update checks

---

## Getting Started

Follow these steps to get your local development environment running.

### Prerequisites

Make sure you have Node.js (v18+) and npm/yarn installed on your machine.

### Installation

1. **Clone the repository**
   ```bash
   git clone [https://github.com/ayoolaowoilu/sas.git](https://github.com/ayoolaowoilu/sas.git)
   cd sas

```

2. **Install dependencies**
```bash
npm install
# or
yarn install

```


3. **Create the database**

   In TiDB Cloud SQL Editor, run `CREATE DATABASE IF NOT EXISTS sas_attendance CHARACTER SET utf8mb4;` if needed, select `sas_attendance`, then run [`data.sql`](./data.sql). The script creates the tables in the selected database; it intentionally avoids `CREATE DATABASE` and `USE` so it works in editors that execute statements within the currently selected database. For a local MySQL CLI, run `mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS sas_attendance CHARACTER SET utf8mb4;"`, then `mysql -u root -p sas_attendance < data.sql`. TiDB supports this MySQL-compatible schema; foreign-key constraints require TiDB v6.6 or newer (generally available from v8.5).

4. **Configure environment variables**

   Copy `.env.example` to `.env.local`, then fill in your database credentials. For TiDB Cloud, use the host, port, username, password, and database shown in its connection settings; TLS is enabled automatically for `*.tidbcloud.com` hosts. Set `MYSQL_SSL=true` for other TLS-required hosts, or leave it `false` for local MySQL/self-hosted TiDB without TLS. Generate `AUTH_SECRET` with `npx auth secret` and add your Google OAuth `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. In Google Cloud, add `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI (and your production callback URL when deploying). Redis is optional; if configured, set the server-side `REDIS_URL` and `REDIS_TOKEN`. Redis is not used to store attendance data. Do not expose secrets with a `NEXT_PUBLIC_` prefix. If you previously used `NEXT_PUBLIC_REDIS_TOKEN`, rotate it because it may have been exposed to browsers.

5. **Run the development server**
```bash
npm run dev
# or
yarn dev

```


6. Open [http://localhost:3000](http://localhost:3000) in your browser. Create an account, then create a group or event and an attendance sheet.

### Updating an existing database

If an existing installation has not yet been upgraded for custom attendee fields, run this migration once:

```sql
ALTER TABLE attendance_sheets ADD COLUMN custom_fields JSON NULL;
UPDATE attendance_sheets SET custom_fields = JSON_ARRAY() WHERE custom_fields IS NULL;
ALTER TABLE attendance_sheets MODIFY custom_fields JSON NOT NULL;

ALTER TABLE attendance_records ADD COLUMN custom_answers JSON NULL;
UPDATE attendance_records SET custom_answers = JSON_ARRAY() WHERE custom_answers IS NULL;
ALTER TABLE attendance_records MODIFY custom_answers JSON NOT NULL;
```

For every existing installation, run this additional migration to allow organizers to remove the default name or email fields:

```sql
ALTER TABLE attendance_records MODIFY attendee_name VARCHAR(120) NULL;
ALTER TABLE attendance_records MODIFY attendee_email VARCHAR(254) NULL;
```

For QR check-ins that do not use GPS, make the saved distance optional on existing installations:

```sql
ALTER TABLE attendance_records MODIFY COLUMN distance_m SMALLINT UNSIGNED NULL;
```

New attendance sheets store their field configuration with a version marker in `custom_fields`; existing sheets continue using their original required name and email fields. The existing per-sheet unique email index still prevents duplicate check-ins when an email is collected.

### Location check-in note

Location access requires HTTPS in production (localhost is allowed for development). The default radius is 30 m (about 98 ft), measured from the captured point; that covers about 60 m across. One metre is about 3.28 ft. Organizers can set a 10–10,000 m radius. GPS check-in uses high-accuracy browser location and requires reported accuracy no worse than the smaller of the radius and 100 m. A live QR code is also shown on open attendance sheets; it rotates every 15 seconds, and signed QR tokens expire after about one minute. Attendees scan it with their phone camera and submit the form without needing GPS. QR check-ins have no distance measurement in the report. A QR screenshot or live share can still be passed on while its token is valid, so this is a practical presence check, not tamper-proof identity verification. Organizers and attendees can open GPS locations in Google Maps or OpenStreetMap, and owners can recenter an existing sheet from its summary.

---

## Project Structure

```text
├── public/           # Static assets (including image.svg logo)
├── components/       # Reusable UI components (Cards, Modals, Navbars)
├── pages / app/      # Application routes and views
├── styles/           # Global styles and Tailwind configs
└── types/            # TypeScript interfaces and type definitions

```

---

## Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the issues page.

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git origin push feature/AmazingFeature`)
5. Open a Pull Request

---

## License

Distributed under the MIT License. See `LICENSE` for more information.