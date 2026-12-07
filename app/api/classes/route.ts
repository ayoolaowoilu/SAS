import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "../../lib/auth";
import { getDatabase } from "../../lib/db";
import { jsonError, readJson } from "../../lib/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please sign in.", 401);
    const [classes] = await getDatabase().execute<RowDataPacket[]>(
      "SELECT id, name, course_code, created_at FROM class_sessions WHERE lecturer_id = ? ORDER BY created_at DESC",
      [user.id],
    );
    const [sheets] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT a.id, a.class_session_id, a.title, a.code, a.radius_m, a.starts_at, a.ends_at,
              a.status, a.created_at,
              (SELECT COUNT(*) FROM attendance_records r WHERE r.sheet_id = a.id) AS attendee_count
       FROM attendance_sheets a
       JOIN class_sessions c ON c.id = a.class_session_id
       WHERE c.lecturer_id = ?
       ORDER BY a.created_at DESC`,
      [user.id],
    );
    const [recentActivity] = await getDatabase().execute<RowDataPacket[]>(
      `SELECT r.id, r.checked_in_at, a.title AS sheet_title, a.code,
              c.id AS class_session_id, c.name AS group_name,
              COALESCE(NULLIF(r.attendee_name, ''), NULLIF(r.attendee_email, ''), 'Attendee') AS attendee_label
       FROM attendance_records r
       JOIN attendance_sheets a ON a.id = r.sheet_id
       JOIN class_sessions c ON c.id = a.class_session_id
       WHERE c.lecturer_id = ?
       ORDER BY r.checked_in_at DESC
       LIMIT 12`,
      [user.id],
    );
    return Response.json({ classes, sheets, recentActivity });
  } catch (error) {
    console.error("[Groups] Could not load groups:", error);
    return jsonError("Could not load your groups.", 500);
  }
}

export async function POST(request: Request) {
  const body = await readJson(request);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const courseCode = typeof body?.courseCode === "string" ? body.courseCode.trim() : "";
  if (name.length < 2 || name.length > 160) return jsonError("Group or event name must be between 2 and 160 characters.", 400);
  if (courseCode.length > 40) return jsonError("Reference code must be 40 characters or fewer.", 400);

  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please sign in.", 401);
    const id = randomUUID();
    await getDatabase().execute(
      "INSERT INTO class_sessions (id, lecturer_id, name, course_code) VALUES (?, ?, ?, ?)",
      [id, user.id, name, courseCode || null],
    );
    return Response.json({ id, name, course_code: courseCode || null }, { status: 201 });
  } catch (error) {
    console.error("[Groups] Could not create group:", error);
    return jsonError("Could not create the group or event.", 500);
  }
}
