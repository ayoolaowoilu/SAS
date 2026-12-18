import { createHash, randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { getDatabase } from "../../../../lib/db";
import { jsonError, readJson } from "../../../../lib/http";
import { publishAttendanceRevision } from "../../../../lib/redis-updates";
import { parseAttendanceFieldSchema } from "../../../../lib/attendance-fields";
import { isAttendanceQrConfigured, verifyAttendanceQrToken } from "../../../../lib/attendance-qr";
import { getApproximateNetworkArea } from "../../../../lib/network-area";
import { isCheckInMethod, parseCheckInMethods } from "../../../../lib/check-in-methods";
import { haversineMeters } from "../../../../lib/location";

export const runtime = "nodejs";
const MAX_LOCATION_ACCURACY_METERS = 100;

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  const body = await readJson(request);
  const legacyName = typeof body?.name === "string" ? body.name.trim() : "";
  const legacyEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const qrToken = typeof body?.qrToken === "string" ? body.qrToken : "";
  const deviceToken = typeof body?.deviceToken === "string" ? body.deviceToken : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceToken)) {
    return jsonError("Please refresh the page and try again.", 400);
  }
  const deviceTokenHash = createHash("sha256").update(deviceToken).digest("hex");
  const qrCheckIn = qrToken.length > 0;
  const requestedMethod = body?.method ?? "LINK";
  if (!isCheckInMethod(requestedMethod)) return jsonError("Choose an available check-in option.", 400);
  const method = qrCheckIn ? "QR" : requestedMethod;
  const { code: rawCode } = await context.params;
  const code = rawCode.toUpperCase();
  const ipArea = method === "AREA" ? getApproximateNetworkArea(request.headers) : null;
  const latitude = body?.latitude;
  const longitude = body?.longitude;
  const accuracyM = body?.accuracyM;
  const rawAnswers = body?.customAnswers;
  const customAnswers = rawAnswers === undefined ? [] : rawAnswers;
  if (!Array.isArray(customAnswers) || customAnswers.some((answer) => typeof answer !== "string" || answer.length > 500)) {
    return jsonError("One of your answers is too long. Shorten it and try again.", 400);
  }
  if (qrCheckIn) {
    if (!isAttendanceQrConfigured()) {
      return jsonError("QR check-in is unavailable. Choose another option or ask the organizer for help.", 503);
    }
    if (!verifyAttendanceQrToken(code, qrToken)) {
      return jsonError("This code has expired. Scan the organizer’s code again.", 403);
    }
  }

  try {
    const connection = await getDatabase().getConnection();
    let revision: number;
    let distanceM: number | null = null;
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute<RowDataPacket[]>(
        `SELECT id, latitude, longitude, radius_m, check_in_methods, starts_at, ends_at, status, custom_fields
         FROM attendance_sheets WHERE code = ? LIMIT 1 FOR UPDATE`,
        [code],
      );
      const sheet = rows[0];
      if (!sheet) {
        await connection.rollback();
        return jsonError("We couldn’t find this attendance sheet. Check the link or code and try again.", 404);
      }
      const now = Date.now();
      if (sheet.status !== "active" || new Date(sheet.starts_at).getTime() > now || new Date(sheet.ends_at).getTime() <= now) {
        await connection.rollback();
        return jsonError("This attendance sheet is closed.", 410);
      }
      const [existingDeviceCheckIns] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM attendance_records WHERE sheet_id = ? AND device_token_hash = ? LIMIT 1",
        [sheet.id, deviceTokenHash],
      );
      if (existingDeviceCheckIns.length > 0) {
        await connection.rollback();
        return jsonError("You have already checked in.", 409);
      }
      const methods = parseCheckInMethods(
        sheet.check_in_methods,
        sheet.latitude !== null && sheet.latitude !== undefined
          && sheet.longitude !== null && sheet.longitude !== undefined
          && sheet.radius_m !== null && sheet.radius_m !== undefined,
      );
      if (!methods.includes(method)) {
        await connection.rollback();
        return jsonError("That option isn’t available for this attendance sheet.", 400);
      }
      if (method === "QR" && !qrCheckIn) {
        await connection.rollback();
        return jsonError("Scan the organizer’s code to check in.", 400);
      }
      if (method === "GPS") {
        if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
          || typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
          await connection.rollback();
          return jsonError("We couldn’t check your location. Try again or choose another option.", 400);
        }
        if (typeof accuracyM !== "number" || !Number.isFinite(accuracyM) || accuracyM < 0
          || sheet.latitude === null || sheet.longitude === null || sheet.radius_m === null) {
          await connection.rollback();
          return jsonError("Location check-in isn’t available for this sheet. Choose another option or ask the organizer for help.", 400);
        }
        const accuracyLimitM = Math.min(MAX_LOCATION_ACCURACY_METERS, Number(sheet.radius_m));
        if (accuracyM > accuracyLimitM) {
          await connection.rollback();
          return jsonError("We couldn’t confirm your location. Try again or choose another check-in option.", 400);
        }
        const measuredDistanceM = haversineMeters(
          { latitude: Number(sheet.latitude), longitude: Number(sheet.longitude) },
          { latitude, longitude },
        );
        distanceM = Math.round(measuredDistanceM);
        if (measuredDistanceM > Number(sheet.radius_m)) {
          await connection.rollback();
          return jsonError("You’re too far from the activity. Move closer or choose another check-in option.", 403);
        }
      }
      const fieldSchema = parseAttendanceFieldSchema(sheet.custom_fields);
      const fields = fieldSchema.fields;
      if (customAnswers.length !== fields.length) {
        await connection.rollback();
        return jsonError("Fill in the requested information to continue.", 400);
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
          return jsonError("Enter a name between 2 and 120 characters.", 400);
        }
        if (emailValue && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue) || emailValue.length > 254)) {
          await connection.rollback();
          return jsonError("Enter a valid email address.", 400);
        }
        if (registrationNumber.length > 120) {
          await connection.rollback();
          return jsonError("Your registration number is too long. Shorten it and try again.", 400);
        }
        attendeeName = nameValue || null;
        attendeeEmail = emailValue || null;
      }

      await connection.execute(
        `INSERT INTO attendance_records
         (id, sheet_id, attendee_name, attendee_email, device_token_hash, checked_in_at, distance_m, check_in_method, ip_area, custom_answers)
         VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(3), ?, ?, ?, ?)`,
        [randomUUID(), sheet.id, attendeeName, attendeeEmail, deviceTokenHash, distanceM, method, ipArea, JSON.stringify(answers)],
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
    return Response.json({
      ok: true,
      method: method.toLowerCase(),
      ipArea,
      distanceM,
      checkedInAt: new Date().toISOString(),
    }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") {
      if ("message" in error && typeof error.message === "string" && error.message.includes("uq_attendee_device_per_sheet")) {
        return jsonError("You have already checked in.", 409);
      }
      return jsonError("You have already checked in.", 409);
    }
    console.error("[Attendance] Check-in failed:", error);
    return jsonError("We couldn’t record your check-in. Please try again.", 500);
  }
}
