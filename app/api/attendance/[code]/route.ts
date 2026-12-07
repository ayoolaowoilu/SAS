import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "../../../lib/auth";
import { getDatabase } from "../../../lib/db";
import { jsonError, readJson } from "../../../lib/http";
import { getAttendanceRevision, publishAttendanceRevision } from "../../../lib/redis-updates";
import { parseAttendanceAnswers, parseAttendanceFieldSchema } from "../../../lib/attendance-fields";
import { getLocationAccuracyLimit, MAX_LOCATION_ACCURACY_METERS } from "../../../lib/location";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ code: string }> }) {
  const body = await readJson(request);
  const latitude = body?.latitude;
  const longitude = body?.longitude;
  const accuracyM = body?.accuracyM;
  if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
    || typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return jsonError("Capture a valid device location before updating the activity location.", 400);
  }
  if (typeof accuracyM !== "number" || !Number.isFinite(accuracyM) || accuracyM < 0
    || accuracyM > MAX_LOCATION_ACCURACY_METERS) {
    return jsonError(`Your device location must be accurate to within ${MAX_LOCATION_ACCURACY_METERS} m. Turn on Precise Location and try again.`, 400);
  }

  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please sign in.", 401);
    const { code: rawCode } = await context.params;
    const code = rawCode.toUpperCase();
    const [rows] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT a.id, a.radius_m FROM attendance_sheets a
       JOIN class_sessions c ON c.id = a.class_session_id
       WHERE a.code = ? AND c.lecturer_id = ? LIMIT 1`,
      [code, user.id],
    );
    if (rows.length === 0) return jsonError("Attendance sheet not found.", 404);
    const accuracyLimitM = getLocationAccuracyLimit(Number(rows[0].radius_m));
    if (accuracyM > accuracyLimitM) {
      return jsonError(`Your best location fix is about ±${Math.round(accuracyM)} m. This activity needs a fix within ${accuracyLimitM} m. Enable Precise Location or create a replacement sheet with a wider radius.`, 400);
    }

    await getDatabase().execute(
      "UPDATE attendance_sheets SET latitude = ?, longitude = ?, revision = revision + 1 WHERE id = ?",
      [latitude, longitude, rows[0].id],
    );
    const [revisionRows] = await getDatabase().execute<RowDataPacket[]>(
      "SELECT revision FROM attendance_sheets WHERE id = ?",
      [rows[0].id],
    );
    await publishAttendanceRevision(code, Number(revisionRows[0].revision));
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[Attendance] Could not update activity location:", error);
    return jsonError("Could not update the activity location. Please try again.", 500);
  }
}

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code: rawCode } = await context.params;
    const code = rawCode.toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return jsonError("Attendance code is invalid.", 400);
    const [rows] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT a.id, a.class_session_id, a.title, a.code, a.latitude, a.longitude, a.radius_m, a.starts_at,
              a.ends_at, a.status, a.revision, a.custom_fields, c.name AS group_name,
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
        `SELECT id, attendee_name, attendee_email, checked_in_at, distance_m, custom_answers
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
      radius_m: sheet.radius_m,
      starts_at: sheet.starts_at,
      ends_at: sheet.ends_at,
      status: sheet.status,
      revision: sheet.revision,
      reference_code: sheet.reference_code,
      group_name: sheet.group_name,
      class_session_id: sheet.class_session_id,
      latitude: Number(sheet.latitude),
      longitude: Number(sheet.longitude),
      fields_version: fieldSchema.version,
      custom_fields: customFields,
    };
    return Response.json({ sheet: publicSheet, attendees, isOwner, revision });
  } catch (error) {
    console.error("[Attendance] Could not load sheet:", error);
    return jsonError("Could not load this attendance sheet.", 500);
  }
}
