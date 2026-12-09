import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "../../../../lib/auth";
import { getDatabase } from "../../../../lib/db";
import { jsonError } from "../../../../lib/http";
import { parseAttendanceAnswers, parseAttendanceFieldSchema } from "../../../../lib/attendance-fields";
import { attendanceExportContentDisposition, attendanceExportFilename } from "../../../../lib/attendance-export-filename";

export const runtime = "nodejs";

function csvCell(value: unknown): string {
  let text = value instanceof Date ? value.toISOString() : String(value ?? "");
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please sign in.", 401);
    const { code: rawCode } = await context.params;
    const code = rawCode.toUpperCase();
    const [sheets] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT a.id, a.title, a.status, a.ends_at, a.custom_fields,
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
    const status = sheet.status === "active" && new Date(sheet.ends_at).getTime() > Date.now() ? "Open" : "Closed";
    const [rows] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT attendee_name, attendee_email, checked_in_at, distance_m, check_in_method, ip_area, custom_answers
       FROM attendance_records WHERE sheet_id = ? ORDER BY checked_in_at ASC`,
      [sheet.id],
    );
    const methodLabel = (method: string) => ({
      GPS: "Near the activity",
      AREA: "Area estimate",
      QR: "QR code",
      LINK: "Share link",
    }[method] || method);

    if (new URL(request.url).searchParams.get("format") === "json") {
      const report = {
        sheet: {
          title: sheet.title,
          groupOrEvent: sheet.group_name,
          reference: sheet.reference_code,
          code,
          status,
          attendeeCount: rows.length,
        },
        attendees: rows.map((row) => {
          const answers = parseAttendanceAnswers(row.custom_answers, fields.length);
          const responses = Object.fromEntries(fields.map((field, index) => [field.label, answers[index] || ""]));
          return {
            ...(fieldSchema.version === 1 ? { name: row.attendee_name, email: row.attendee_email } : {}),
            responses,
            checkedInAt: row.checked_in_at,
            distanceFromActivityMeters: row.distance_m === null ? null : Number(row.distance_m),
            checkInMethod: methodLabel(String(row.check_in_method)),
            area: row.ip_area,
          };
        }),
      };
      const filename = attendanceExportFilename(String(sheet.title), code, "json");
      return new Response(JSON.stringify(report, null, 2), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": attendanceExportContentDisposition(filename),
          "Cache-Control": "no-store",
        },
      });
    }

    const lines = [
      [csvCell("Attendance sheet"), csvCell(sheet.title)].join(","),
      [csvCell("Group or event"), csvCell(sheet.group_name)].join(","),
      [csvCell("Reference"), csvCell(sheet.reference_code)].join(","),
      [csvCell("Share code"), csvCell(code)].join(","),
      [csvCell("Status"), csvCell(status)].join(","),
      [csvCell("Attendees"), csvCell(rows.length)].join(","),
      "",
      (fieldSchema.version === 1
        ? ["Name", "Email", "Checked in", "Distance from activity (m)", "How they checked in", "Area estimate", ...fields.map((field) => field.label)]
        : [...fields.map((field) => field.label), "Checked in", "Distance from activity (m)", "How they checked in", "Area estimate"]
      ).map(csvCell).join(","),
      ...rows.map((row) => {
        const answers = parseAttendanceAnswers(row.custom_answers, fields.length);
        const values = fieldSchema.version === 1
          ? [row.attendee_name, row.attendee_email, row.checked_in_at, row.distance_m, methodLabel(String(row.check_in_method)), row.ip_area, ...answers]
          : [...answers, row.checked_in_at, row.distance_m, methodLabel(String(row.check_in_method)), row.ip_area];
        return values.map(csvCell).join(",");
      }),
    ];
    const filename = attendanceExportFilename(String(sheet.title), code, "csv");
    return new Response(`\uFEFF${lines.join("\r\n")}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": attendanceExportContentDisposition(filename),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[Attendance] Could not export report:", error);
    return jsonError("Could not export the attendance summary.", 500);
  }
}
