
# SAS — Smart Attendance System

<p align="center">
  <img src="./public/logo.svg" alt="SAS Logo" width="120" height="120" />
</p>

<p align="center">
  <b>A modern, lightning-fast, and reliable attendance tracking platform built for modern teams and institutions.</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18.x-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/TypeScript-Ready-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-Styled-38BDF8?style=flat-square&logo=tailwind-css&logoColor=white" />
  <img src="https://img.shields.io/badge/License-MIT-green.svg?style=flat-square" />
</p>

---

## Overview

**SAS (Smart Attendance System)** is a streamlined web application engineered to eliminate the friction of traditional roll calls. Whether you are managing a classroom, a corporate team, or workshop sessions, SAS gives you real-time tracking, seamless session management, and instant analytics with type-safe reliability.

---

## Key Features

* **Lecturer accounts:** Sign up and return to your saved classes and attendance records.
* **Attendance codes:** Create attendance sheets under a class session and share the six-character code.
* **Location radius:** Check-ins are accepted only within the configured distance of the lecturer's captured location.
* **Live summaries:** Attendance counts refresh every five seconds, with downloadable CSV reports.
* **MySQL storage:** Accounts, classes, attendance sheets, and records are stored in MySQL.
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

   Run [`data.sql`](./data.sql) in MySQL (for example, in MySQL Workbench or with `mysql -u root -p < data.sql`). This creates the database and all required tables.

4. **Configure environment variables**

   Copy `.env.example` to `.env.local`, then fill in your MySQL credentials. Generate `AUTH_SECRET` with `npx auth secret` and add your Google OAuth `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. In Google Cloud, add `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI (and your production callback URL when deploying). Redis is optional; if configured, set the server-side `REDIS_URL` and `REDIS_TOKEN`. Redis is not used to store attendance data. Do not expose secrets with a `NEXT_PUBLIC_` prefix. If you previously used `NEXT_PUBLIC_REDIS_TOKEN`, rotate it because it may have been exposed to browsers.

5. **Run the development server**
```bash
npm run dev
# or
yarn dev

```


6. Open [http://localhost:3000](http://localhost:3000) in your browser. Create a lecturer account, then create a class session and attendance sheet.

### Location check-in note

Location access requires HTTPS in production (localhost is allowed for development). The server checks the submitted browser coordinates against the lecturer's captured coordinates and the configured radius. Browser geolocation is a proximity check, not tamper-proof proof of physical presence; clients capable of spoofing their location can bypass it.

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