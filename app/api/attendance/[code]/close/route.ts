import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "../../../../lib/auth";
import { getDatabase } from "../../../../lib/db";
import { jsonError } from "../../../../lib/http";
import { publishAttendanceRevision } from "../../../../lib/redis-updates";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please sign in.", 401);
    const { code: rawCode } = await context.params;
    const code = rawCode.toUpperCase();
    const [result] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT a.id FROM attendance_sheets a
       JOIN class_sessions c ON c.id = a.class_session_id
       WHERE a.code = ? AND c.lecturer_id = ? LIMIT 1`,
      [code, user.id],
    );
    if (result.length === 0) return jsonError("Attendance sheet not found.", 404);
    await getDatabase().execute("UPDATE attendance_sheets SET status = 'closed', revision = revision + 1 WHERE code = ?", [code]);
    const [revisions] = await getDatabase().execute<RowDataPacket[]>(
      "SELECT revision FROM attendance_sheets WHERE code = ?",
      [code],
    );
    await publishAttendanceRevision(code, Number(revisions[0].revision));
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[Attendance] Could not close sheet:", error);
    return jsonError("Could not close the attendance sheet.", 500);
  }
}
