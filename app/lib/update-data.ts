export interface UpdateEntry {
  id: string; 
  date: string; 
  tag: string; 
  title: string;
  summary: string; 
  body: string[];
}

export const UPDATE_STORAGE_KEY = "sas_last_read_update1.0";

export const UPDATES: UpdateEntry[] = [
  {
    id: "2026-12-07-workspace-flow",
    date: "December 7, 2026",
    tag: "Workspace flow",
    title: "A clearer way to manage attendance",
    summary:
      "The dashboard now highlights recent check-ins and groups. Open a group to manage its sheets, with removable name, email, and registration-number fields on new sheets.",
    body: [
      "The dashboard now brings your groups, sheet totals, check-in totals, and recent activity together. Each outlined group card opens a dedicated page for that group.",
      "Inside a group, all its attendance sheets are listed together and the Add attendance sheet action stays at the top. Creating a group and creating a sheet are now separate steps.",
      "New sheets start with full name, email address, and registration number. Remove any defaults you do not need, mark fields required or optional, and add custom fields up to 15 fields total.",
      "When a sheet collects an email address, it prevents duplicate check-ins with that email. If email collection is removed, email-based duplicate prevention is unavailable.",
    ],
  },
  {
    id: "2026-09-05",
    date: "September 5, 2026",
    tag: "Mobile + Sharing",
    title: "Mobile sharing & custom attendance fields",
    summary:
      "Share a direct attendance link and collect up to 15 custom attendee fields alongside names and emails.",
    body: [
      "Attendance sheets can now include up to 15 custom fields. Organizers choose which fields are required, and attendees complete them when checking in.",
      "Share a direct link to the check-in page using the device's share sheet, or copy the link when native sharing is unavailable.",
      "Custom responses are saved with attendance records, shown in the owner-only summary, and included in CSV exports.",
    ],
  },
  {
    id: "2026-08-20",
    date: "August 20, 2026",
    tag: "Customization",
    title: "Choose the details you want to collect",
    summary:
      "Attendance sheets can include custom fields alongside the attendee's name and email.",
    body: [
      "Every event is different. Organizers can add optional or required questions to collect details relevant to their group.",
      "Name and email remain the standard check-in fields, with email preventing duplicate entries for each attendance sheet.",
    ],
  },
  {
    id: "2026-08-01",
    date: "August 1, 2026",
    tag: "Launch",
    title: "Why we built SAS",
    summary:
      "SAS (Smart Attendance System) makes attendance easier for groups and events.",
    body: [
      "SAS started with a simple idea: attendance should be easy to organize and quick to record, whether for a team, class, workshop, or event.",
      "An organizer creates a sheet and shares its link or code; attendees check in from their devices, and the summary updates automatically.",
      "Attendance data is stored in MySQL and can be exported as a CSV report.",
      "This page is where we'll announce every improvement as SAS grows. Check back whenever the update popup appears.",
    ],
  },
];