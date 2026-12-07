import { deleteLoginSession } from "../../../lib/auth";
import { jsonError } from "../../../lib/http";

export const runtime = "nodejs";

export async function POST() {
  try {
    await deleteLoginSession();
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[Auth] Logout failed:", error);
    return jsonError("Could not sign out. Please try again.", 500);
  }
}
