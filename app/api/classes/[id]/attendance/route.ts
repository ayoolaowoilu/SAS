import { randomInt, randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { getCurrentUser } from "../../../../lib/auth";
import { getDatabase } from "../../../../lib/db";
import { jsonError, readJson } from "../../../../lib/http";
import { publishAttendanceRevision } from "../../../../lib/redis-updates";
import { normalizeAttendanceFields } from "../../../../lib/attendance-fields";
import { normalizeCheckInMethods } from "../../../../lib/check-in-methods";

export const runtime = "nodejs";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_LOCATION_ACCURACY_METERS = 100;

function generateCode(): string {
  return Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const body = await readJson(request);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const durationMinutes = Number(body?.durationMinutes);
  const customFields = normalizeAttendanceFields(body?.customFields ?? []);
  const checkInMethods = normalizeCheckInMethods(body?.checkInMethods);

  if (title.length < 2 || title.length > 160) return jsonError("Attendance title must be between 2 and 160 characters.", 400);
  if (!customFields) return jsonError("Add up to 15 custom fields, each with a label of 1 to 80 characters.", 400);
  if (!checkInMethods) return jsonError("Choose at least one valid check-in method.", 400);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 720) {
    return jsonError("Duration must be between 5 minutes and 12 hours.", 400);
  }
  const latitude = body?.latitude;
  const longitude = body?.longitude;
  const accuracyM = body?.accuracyM;
  const radiusM = Number(body?.radiusM);
  if (checkInMethods.includes("GPS")) {
    if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return jsonError("Capture the activity location before enabling GPS check-in.", 400);
    }
    if (typeof accuracyM !== "number" || !Number.isFinite(accuracyM) || accuracyM < 0
      || !Number.isInteger(radiusM) || radiusM < 10 || radiusM > 10000) {
      return jsonError("Capture a valid location and choose a radius from 10 to 10,000 metres.", 400);
    }
    const accuracyLimitM = Math.min(MAX_LOCATION_ACCURACY_METERS, radiusM);
    if (accuracyM > accuracyLimitM) {
      return jsonError(`The activity location is only accurate to about ±${Math.round(accuracyM)} m. GPS check-in needs a fix within ${accuracyLimitM} m. Try a mobile phone outdoors or choose another method.`, 400);
    }
  }

  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please sign in.", 401);
    const { id: classId } = await context.params;
    const [classes] = await getDatabase().execute<RowDataPacket[]>(
      "SELECT id FROM class_sessions WHERE id = ? AND lecturer_id = ? LIMIT 1",
      [classId, user.id],
    );
    if (classes.length === 0) return jsonError("Group or event not found.", 404);

    let code = "";
    let inserted = false;
    for (let attempt = 0; attempt < 5 && !inserted; attempt++) {
      code = generateCode();
      try {
        await getDatabase().execute<ResultSetHeader>(
          `INSERT INTO attendance_sheets
           (id, class_session_id, title, code, latitude, longitude, radius_m, starts_at, ends_at, status, custom_fields, check_in_methods)
           VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3), DATE_ADD(UTC_TIMESTAMP(3), INTERVAL ? MINUTE), 'active', ?, ?)`,
          [
            randomUUID(),
            classId,
            title,
            code,
            checkInMethods.includes("GPS") ? Number(latitude) : null,
            checkInMethods.includes("GPS") ? Number(longitude) : null,
            checkInMethods.includes("GPS") ? radiusM : null,
            durationMinutes,
            JSON.stringify({ version: 2, fields: customFields }),
            JSON.stringify(checkInMethods),
          ],
        );
        inserted = true;
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY")) throw error;
      }
    }
    if (!inserted) return jsonError("Could not generate an attendance code. Please try again.", 503);
    await publishAttendanceRevision(code, 0);
    return Response.json({ code, title, durationMinutes, checkInMethods }, { status: 201 });
  } catch (error) {
    console.error("[Attendance] Could not create sheet:", error);
    return jsonError("Could not create the attendance sheet.", 500);
  }
}
