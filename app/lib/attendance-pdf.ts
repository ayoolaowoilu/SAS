import type { AttendanceField } from "./attendance-fields";
import type { CheckInMethod } from "./check-in-methods";
import { attendanceExportFilename } from "./attendance-export-filename";

export interface AttendancePdfSheet {
  title: string;
  code: string;
  group_name: string;
  fields_version: 1 | 2;
  custom_fields: AttendanceField[];
}

export interface AttendancePdfAttendee {
  attendee_name: string | null;
  attendee_email: string | null;
  checked_in_at: string;
  distance_m: number | null;
  check_in_method: CheckInMethod;
  ip_area: string | null;
  custom_answers: string[];
}

function getMethodLabel(method: CheckInMethod): string {
  return ({
    GPS: "Near the activity",
    AREA: "Area estimate",
    QR: "QR code",
    LINK: "Share link",
  })[method];
}

export async function downloadAttendancePdf(
  sheet: AttendancePdfSheet,
  attendees: AttendancePdfAttendee[],
): Promise<void> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const pdf = new jsPDF({ orientation: "landscape", format: "a4" });
  const extraHeaders = ["Checked in", "Distance from activity", "How they checked in", "Area estimate"];
  const headers = sheet.fields_version === 1
    ? ["Name", "Email", ...sheet.custom_fields.map((field) => field.label), ...extraHeaders]
    : [...sheet.custom_fields.map((field) => field.label), ...extraHeaders];
  const body = attendees.map((attendee) => {
    const registration = sheet.fields_version === 1
      ? [
          attendee.attendee_name || "—",
          attendee.attendee_email || "—",
          ...sheet.custom_fields.map((_, index) => attendee.custom_answers[index] || "—"),
        ]
      : sheet.custom_fields.map((_, index) => attendee.custom_answers[index] || "—");
    return [
      ...registration,
      new Date(attendee.checked_in_at).toLocaleString(),
      attendee.distance_m === null ? "—" : `${attendee.distance_m} m`,
      getMethodLabel(attendee.check_in_method),
      attendee.ip_area || "—",
    ];
  });

  pdf.setFontSize(16);
  pdf.text(sheet.title, 28, 30);
  pdf.setFontSize(9);
  pdf.text(`${sheet.group_name} · ${sheet.code} · ${attendees.length} checked in`, 28, 48);
  autoTable(pdf, {
    head: [headers],
    body,
    startY: 62,
    margin: { left: 28, right: 28 },
    styles: { fontSize: 7, cellPadding: 4, overflow: "linebreak" },
    headStyles: { fillColor: [17, 17, 17] },
    theme: "grid",
  });
  pdf.save(attendanceExportFilename(sheet.title, sheet.code, "pdf"));
}
