import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "../../../../lib/auth";
import { getDatabase } from "../../../../lib/db";
import { jsonError } from "../../../../lib/http";
import { parseAttendanceAnswers, parseAttendanceFieldSchema } from "../../../../lib/attendance-fields";

export const runtime = "nodejs";

function csvCell(value: unknown): string {
  let text = value instanceof Date ? value.toISOString() : String(value ?? "");
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(_request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please sign in.", 401);
    const { code: rawCode } = await context.params;
    const code = rawCode.toUpperCase();
    const [sheets] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT a.id, a.title, a.radius_m, a.status, a.ends_at, a.custom_fields,
              c.name AS group_name, c.course_code AS reference_code, c.lecturer_id
       FROM attendance_sheets a
       JOIN class_sessions c ON c.id = a.class_session_id
       WHERE a.code = ? LIMIT 1`,
      [code],
    );
    const sheet = sheets[0];
    if (!sheet || sheet.lecturer_id !== user.id) return jsonError("Attendance sheet not found.", 404);
    const fieldSchema = parseAttendanceFieldSchema(sheet.custom_fields);
    const fields = fieldSchema.fields;
    const [rows] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT attendee_name, attendee_email, checked_in_at, distance_m, custom_answers
       FROM attendance_records WHERE sheet_id = ? ORDER BY checked_in_at ASC`,
      [sheet.id],
    );
    const lines = [
      [csvCell("Attendance sheet"), csvCell(sheet.title)].join(","),
      [csvCell("Group or event"), csvCell(sheet.group_name)].join(","),
      [csvCell("Reference"), csvCell(sheet.reference_code)].join(","),
      [csvCell("Share code"), csvCell(code)].join(","),
      [csvCell("Location radius"), csvCell(`${sheet.radius_m} metres`)].join(","),
      [csvCell("Status"), csvCell(sheet.status === "active" && new Date(sheet.ends_at).getTime() > Date.now() ? "Open" : "Closed")].join(","),
      [csvCell("Attendees"), csvCell(rows.length)].join(","),
      "",
      (fieldSchema.version === 1
        ? ["Name", "Email", "Checked in (UTC)", "Distance from activity location (m)", "Verification method", ...fields.map((field) => field.label)]
        : [...fields.map((field) => field.label), "Checked in (UTC)", "Distance from activity location (m)", "Verification method"]
      ).map(csvCell).join(","),
      ...rows.map((row) => {
        const answers = parseAttendanceAnswers(row.custom_answers, fields.length);
        const verificationMethod = row.distance_m === null ? "QR" : "GPS";
        const values = fieldSchema.version === 1
          ? [row.attendee_name, row.attendee_email, row.checked_in_at, row.distance_m, verificationMethod, ...answers]
          : [...answers, row.checked_in_at, row.distance_m, verificationMethod];
        return values.map(csvCell).join(",");
      }),
    ];
    return new Response(`\uFEFF${lines.join("\r\n")}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${code}_attendance.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[Attendance] Could not export report:", error);
    return jsonError("Could not export the attendance summary.", 500);
  }
}
