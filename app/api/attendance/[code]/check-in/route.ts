import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { getDatabase } from "../../../../lib/db";
import { jsonError, readJson } from "../../../../lib/http";
import { publishAttendanceRevision } from "../../../../lib/redis-updates";
import { parseAttendanceFields } from "../../../../lib/attendance-fields";

export const runtime = "nodejs";

function distanceInMetres(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLon = radians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  const clampedA = Math.min(1, Math.max(0, a));
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));
}

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  const body = await readJson(request);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const latitude = body?.latitude;
  const longitude = body?.longitude;
  const rawAnswers = body?.customAnswers;
  const customAnswers = rawAnswers === undefined ? [] : rawAnswers;
  if (name.length < 2 || name.length > 120) return jsonError("Enter your name (2 to 120 characters).", 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return jsonError("Enter a valid email address.", 400);
  if (!Array.isArray(customAnswers) || customAnswers.some((answer) => typeof answer !== "string" || answer.length > 500)) {
    return jsonError("Custom answers must be text of 500 characters or fewer.", 400);
  }
  if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
    || typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return jsonError("Allow location access so we can confirm you are near the activity location.", 400);
  }

  try {
    const { code: rawCode } = await context.params;
    const code = rawCode.toUpperCase();
    const connection = await getDatabase().getConnection();
    let revision: number;
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute<RowDataPacket[]>(
        `SELECT id, latitude, longitude, radius_m, starts_at, ends_at, status, custom_fields
         FROM attendance_sheets WHERE code = ? LIMIT 1 FOR UPDATE`,
        [code],
      );
      const sheet = rows[0];
      if (!sheet) {
        await connection.rollback();
        return jsonError("Attendance sheet not found.", 404);
      }
      const now = Date.now();
      if (sheet.status !== "active" || new Date(sheet.starts_at).getTime() > now || new Date(sheet.ends_at).getTime() <= now) {
        await connection.rollback();
        return jsonError("This attendance sheet is closed.", 410);
      }
      const fields = parseAttendanceFields(sheet.custom_fields);
      if (customAnswers.length !== fields.length) {
        await connection.rollback();
        return jsonError("Complete the custom fields for this attendance sheet.", 400);
      }
      const answers = customAnswers.map((answer: string) => answer.trim());
      if (fields.some((field, index) => field.required && !answers[index])) {
        await connection.rollback();
        return jsonError("Complete all required custom fields before checking in.", 400);
      }
      const distanceM = distanceInMetres(Number(sheet.latitude), Number(sheet.longitude), latitude, longitude);
      if (distanceM > Number(sheet.radius_m)) {
        await connection.rollback();
        return jsonError(`You are ${Math.round(distanceM)} metres away. Move within ${sheet.radius_m} metres of the attendance location.`, 403);
      }

      await connection.execute(
        `INSERT INTO attendance_records (id, sheet_id, attendee_name, attendee_email, checked_in_at, distance_m, custom_answers)
         VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3), ?, ?)`,
        [randomUUID(), sheet.id, name, email, Math.round(distanceM), JSON.stringify(answers)],
      );
      await connection.execute("UPDATE attendance_sheets SET revision = revision + 1 WHERE id = ?", [sheet.id]);
      const [revisionRows] = await connection.execute<RowDataPacket[]>(
        "SELECT revision FROM attendance_sheets WHERE id = ?",
        [sheet.id],
      );
      revision = Number(revisionRows[0].revision);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    await publishAttendanceRevision(code, revision);
    return Response.json({ ok: true, checkedInAt: new Date().toISOString() }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") {
      return jsonError("This email has already been used to check in.", 409);
    }
    console.error("[Attendance] Check-in failed:", error);
    return jsonError("Could not record attendance. Please try again.", 500);
  }
}
