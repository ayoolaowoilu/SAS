import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { getDatabase } from "../../../../lib/db";
import { jsonError, readJson } from "../../../../lib/http";
import { publishAttendanceRevision } from "../../../../lib/redis-updates";
import { parseAttendanceFieldSchema } from "../../../../lib/attendance-fields";
import { getLocationAccuracyLimit, MAX_LOCATION_ACCURACY_METERS } from "../../../../lib/location";
import { isAttendanceQrConfigured, verifyAttendanceQrToken } from "../../../../lib/attendance-qr";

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
  const legacyName = typeof body?.name === "string" ? body.name.trim() : "";
  const legacyEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const latitude = body?.latitude;
  const longitude = body?.longitude;
  const accuracyM = body?.accuracyM;
  const qrToken = typeof body?.qrToken === "string" ? body.qrToken : "";
  const qrCheckIn = qrToken.length > 0;
  const { code: rawCode } = await context.params;
  const code = rawCode.toUpperCase();
  let deviceLocation: { latitude: number; longitude: number; accuracyM: number } | null = null;
  const rawAnswers = body?.customAnswers;
  const customAnswers = rawAnswers === undefined ? [] : rawAnswers;
  if (!Array.isArray(customAnswers) || customAnswers.some((answer) => typeof answer !== "string" || answer.length > 500)) {
    return jsonError("Custom answers must be text of 500 characters or fewer.", 400);
  }
  if (qrCheckIn) {
    if (!isAttendanceQrConfigured()) {
      return jsonError("QR check-in is unavailable. Configure AUTH_SECRET on the server.", 503);
    }
    if (!verifyAttendanceQrToken(code, qrToken)) {
      return jsonError("This QR code has expired. Scan the live code again and submit promptly.", 403);
    }
  } else {
    if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return jsonError("Scan the organizer's live QR code or allow location access to check in.", 400);
    }
    if (typeof accuracyM !== "number" || !Number.isFinite(accuracyM) || accuracyM < 0) {
      return jsonError("Capture your location using this device before checking in.", 400);
    }
    if (accuracyM > MAX_LOCATION_ACCURACY_METERS) {
      return jsonError(`Your device location is too imprecise (about ±${Math.round(accuracyM)} m) to check in. Turn on Precise Location or scan the organizer's live QR code.`, 403);
    }
    deviceLocation = { latitude, longitude, accuracyM };
  }

  try {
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
      if (deviceLocation) {
        const accuracyLimitM = getLocationAccuracyLimit(Number(sheet.radius_m));
        if (deviceLocation.accuracyM > accuracyLimitM) {
          await connection.rollback();
          return jsonError(`Your best location fix is about ±${Math.round(deviceLocation.accuracyM)} m. This activity needs a fix within ${accuracyLimitM} m. Enable Precise Location or scan the organizer's live QR code.`, 403);
        }
      }
      const fieldSchema = parseAttendanceFieldSchema(sheet.custom_fields);
      const fields = fieldSchema.fields;
      if (customAnswers.length !== fields.length) {
        await connection.rollback();
        return jsonError("Complete the custom fields for this attendance sheet.", 400);
      }
      const answers = customAnswers.map((answer: string) => answer.trim());
      if (fields.some((field, index) => field.required && !answers[index])) {
        await connection.rollback();
        return jsonError("Complete all required custom fields before checking in.", 400);
      }
      let attendeeName: string | null;
      let attendeeEmail: string | null;
      if (fieldSchema.version === 1) {
        if (legacyName.length < 2 || legacyName.length > 120) {
          await connection.rollback();
          return jsonError("Enter your name (2 to 120 characters).", 400);
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(legacyEmail) || legacyEmail.length > 254) {
          await connection.rollback();
          return jsonError("Enter a valid email address.", 400);
        }
        attendeeName = legacyName;
        attendeeEmail = legacyEmail;
      } else {
        const nameIndex = fields.findIndex((field) => field.key === "name");
        const emailIndex = fields.findIndex((field) => field.key === "email");
        const registrationNumberIndex = fields.findIndex((field) => field.key === "registration_number");
        if (emailIndex >= 0) answers[emailIndex] = answers[emailIndex].toLowerCase();
        const nameValue = nameIndex >= 0 ? answers[nameIndex] : "";
        const emailValue = emailIndex >= 0 ? answers[emailIndex] : "";
        const registrationNumber = registrationNumberIndex >= 0 ? answers[registrationNumberIndex] : "";
        if (nameValue && (nameValue.length < 2 || nameValue.length > 120)) {
          await connection.rollback();
          return jsonError("Name must be between 2 and 120 characters.", 400);
        }
        if (emailValue && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue) || emailValue.length > 254)) {
          await connection.rollback();
          return jsonError("Enter a valid email address.", 400);
        }
        if (registrationNumber.length > 120) {
          await connection.rollback();
          return jsonError("Registration number must be 120 characters or fewer.", 400);
        }
        attendeeName = nameValue || null;
        attendeeEmail = emailValue || null;
      }

      let distanceM: number | null = null;
      if (deviceLocation) {
        const measuredDistanceM = distanceInMetres(
          Number(sheet.latitude),
          Number(sheet.longitude),
          deviceLocation.latitude,
          deviceLocation.longitude,
        );
        distanceM = measuredDistanceM;
        if (measuredDistanceM > Number(sheet.radius_m)) {
          await connection.rollback();
          return jsonError(`Your device estimates you are about ${Math.round(measuredDistanceM)} m from the activity location (location accuracy about ±${Math.round(deviceLocation.accuracyM)} m). The allowed radius is ${sheet.radius_m} m. Compare the map locations below and make sure Precise Location is enabled, or scan the organizer's live QR code.`, 403);
        }
      }

      await connection.execute(
        `INSERT INTO attendance_records (id, sheet_id, attendee_name, attendee_email, checked_in_at, distance_m, custom_answers)
         VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3), ?, ?)`,
        [randomUUID(), sheet.id, attendeeName, attendeeEmail, distanceM === null ? null : Math.round(distanceM), JSON.stringify(answers)],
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
    return Response.json({ ok: true, method: qrCheckIn ? "qr" : "gps", checkedInAt: new Date().toISOString() }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") {
      return jsonError("This email has already been used to check in.", 409);
    }
    console.error("[Attendance] Check-in failed:", error);
    return jsonError("Could not record attendance. Please try again.", 500);
  }
}
