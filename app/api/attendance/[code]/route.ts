import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "../../../lib/auth";
import { getDatabase } from "../../../lib/db";
import { jsonError } from "../../../lib/http";
import { getAttendanceRevision } from "../../../lib/redis-updates";
import { parseAttendanceAnswers, parseAttendanceFieldSchema } from "../../../lib/attendance-fields";
import { parseCheckInMethods } from "../../../lib/check-in-methods";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code: rawCode } = await context.params;
    const code = rawCode.toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return jsonError("Attendance code is invalid.", 400);
    const [rows] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT a.id, a.class_session_id, a.title, a.code, a.latitude, a.longitude, a.radius_m, a.check_in_methods,
              a.starts_at, a.ends_at, a.status, a.revision, a.custom_fields, c.name AS group_name,
              c.course_code AS reference_code, c.lecturer_id
       FROM attendance_sheets a
       JOIN class_sessions c ON c.id = a.class_session_id
       WHERE a.code = ? LIMIT 1`,
      [code],
    );
    const sheet = rows[0];
    if (!sheet) return jsonError("Attendance sheet not found.", 404);

    const user = await getCurrentUser();
    const isOwner = Boolean(user && user.id === sheet.lecturer_id);
    const revision = await getAttendanceRevision(code);
    const since = new URL(request.url).searchParams.get("since");
    if (isOwner && revision && since === revision && String(sheet.revision) === revision) {
      return Response.json({ unchanged: true, revision, isOwner });
    }

    const fieldSchema = parseAttendanceFieldSchema(sheet.custom_fields);
    const customFields = fieldSchema.fields;
    let attendees: RowDataPacket[] = [];
    if (isOwner) {
      const [records] = await getDatabase().execute<RowDataPacket[]>(
        `SELECT id, attendee_name, attendee_email, checked_in_at, distance_m, check_in_method, ip_area, custom_answers
         FROM attendance_records WHERE sheet_id = ? ORDER BY checked_in_at ASC`,
        [sheet.id],
      );
      attendees = records.map((record) => ({
        ...record,
        custom_answers: parseAttendanceAnswers(record.custom_answers, customFields.length),
      }));
    }
    const publicSheet = {
      title: sheet.title,
      code: sheet.code,
      radius_m: sheet.radius_m === null ? null : Number(sheet.radius_m),
      check_in_methods: parseCheckInMethods(
        sheet.check_in_methods,
        sheet.latitude !== null && sheet.latitude !== undefined
          && sheet.longitude !== null && sheet.longitude !== undefined
          && sheet.radius_m !== null && sheet.radius_m !== undefined,
      ),
      starts_at: sheet.starts_at,
      ends_at: sheet.ends_at,
      status: sheet.status,
      revision: sheet.revision,
      reference_code: sheet.reference_code,
      group_name: sheet.group_name,
      class_session_id: sheet.class_session_id,
      fields_version: fieldSchema.version,
      custom_fields: customFields,
    };
    return Response.json({ sheet: publicSheet, attendees, isOwner, revision });
  } catch (error) {
    console.error("[Attendance] Could not load sheet:", error);
    return jsonError("Could not load this attendance sheet.", 500);
  }
}
