import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "../../../lib/auth";
import { getDatabase } from "../../../lib/db";
import { jsonError } from "../../../lib/http";
import { getAttendanceRevision } from "../../../lib/redis-updates";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code: rawCode } = await context.params;
    const code = rawCode.toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return jsonError("Attendance code is invalid.", 400);
    const [rows] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT a.id, a.title, a.code, a.latitude, a.longitude, a.radius_m, a.starts_at,
              a.ends_at, a.status, a.revision, c.name AS class_name, c.course_code, c.lecturer_id
       FROM attendance_sheets a
       JOIN class_sessions c ON c.id = a.class_session_id
       WHERE a.code = ? LIMIT 1`,
      [code],
    );
    const sheet = rows[0];
    if (!sheet) return jsonError("Attendance sheet not found.", 404);

    const user = await getCurrentUser();
    const isLecturer = Boolean(user && user.id === sheet.lecturer_id);
    const revision = await getAttendanceRevision(code);
    const since = new URL(request.url).searchParams.get("since");
    if (isLecturer && revision && since === revision && String(sheet.revision) === revision) {
      return Response.json({ unchanged: true, revision, isLecturer });
    }

    let attendees: RowDataPacket[] = [];
    if (isLecturer) {
      const [records] = await getDatabase().execute<RowDataPacket[]>(
        `SELECT attendee_name, attendee_email, checked_in_at, distance_m
         FROM attendance_records WHERE sheet_id = ? ORDER BY checked_in_at ASC`,
        [sheet.id],
      );
      attendees = records;
    }
    const publicSheet = {
      title: sheet.title,
      code: sheet.code,
      radius_m: sheet.radius_m,
      starts_at: sheet.starts_at,
      ends_at: sheet.ends_at,
      status: sheet.status,
      revision: sheet.revision,
      class_name: sheet.class_name,
      course_code: sheet.course_code,
    };
    return Response.json({ sheet: publicSheet, attendees, isLecturer, revision });
  } catch (error) {
    console.error("[Attendance] Could not load sheet:", error);
    return jsonError("Could not load this attendance sheet.", 500);
  }
}
