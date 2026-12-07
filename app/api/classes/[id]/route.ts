import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "../../../lib/auth";
import { getDatabase } from "../../../lib/db";
import { jsonError } from "../../../lib/http";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please sign in.", 401);
    const { id } = await context.params;
    const [groups] = await getDatabase().execute<RowDataPacket[]>(
      "SELECT id, name, course_code, created_at FROM class_sessions WHERE id = ? AND lecturer_id = ? LIMIT 1",
      [id, user.id],
    );
    const group = groups[0];
    if (!group) return jsonError("Group or event not found.", 404);
    const [sheets] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT a.id, a.class_session_id, a.title, a.code, a.radius_m, a.starts_at, a.ends_at,
              a.status, a.created_at,
              (a.status = 'active' AND a.ends_at > UTC_TIMESTAMP(3)) AS is_open,
              (SELECT COUNT(*) FROM attendance_records r WHERE r.sheet_id = a.id) AS attendee_count
       FROM attendance_sheets a
       WHERE a.class_session_id = ?
       ORDER BY a.created_at DESC`,
      [id],
    );
    return Response.json({ group, sheets });
  } catch (error) {
    console.error("[Groups] Could not load group:", error);
    return jsonError("Could not load this group or event.", 500);
  }
}
