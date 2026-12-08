import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "../../../../lib/auth";
import { createAttendanceQrToken, isAttendanceQrConfigured } from "../../../../lib/attendance-qr";
import { getDatabase } from "../../../../lib/db";
import { jsonError } from "../../../../lib/http";
import { parseCheckInMethods } from "../../../../lib/check-in-methods";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please sign in.", 401);

    const { code: rawCode } = await context.params;
    const code = rawCode.toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return jsonError("Attendance code is invalid.", 400);

    const [rows] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT a.status, a.starts_at, a.ends_at, a.check_in_methods, a.latitude, a.longitude, c.lecturer_id
       FROM attendance_sheets a
       JOIN class_sessions c ON c.id = a.class_session_id
       WHERE a.code = ? LIMIT 1`,
      [code],
    );
    const sheet = rows[0];
    if (!sheet || sheet.lecturer_id !== user.id) return jsonError("Attendance sheet not found.", 404);
    if (sheet.status !== "active" || new Date(sheet.ends_at).getTime() <= Date.now()) {
      return jsonError("This attendance sheet is closed.", 410);
    }
    if (new Date(sheet.starts_at).getTime() > Date.now()) {
      return jsonError("This attendance sheet has not opened yet.", 409);
    }
    const methods = parseCheckInMethods(
      sheet.check_in_methods,
      sheet.latitude !== null && sheet.latitude !== undefined
        && sheet.longitude !== null && sheet.longitude !== undefined
        && sheet.radius_m !== null && sheet.radius_m !== undefined,
    );
    if (!methods.includes("QR")) return jsonError("QR check-in is not enabled for this attendance sheet.", 403);
    if (!isAttendanceQrConfigured()) {
      return jsonError("QR check-in is unavailable. Configure AUTH_SECRET on the server.", 503);
    }

    return Response.json(
      { token: createAttendanceQrToken(code) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[Attendance] Could not create QR token:", error);
    return jsonError("Could not prepare the live QR code.", 500);
  }
}
