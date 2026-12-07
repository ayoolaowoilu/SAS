import { getCurrentUser } from "../../../lib/auth";
import { jsonError } from "../../../lib/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please sign in.", 401);
    return Response.json({ user });
  } catch (error) {
    console.error("[Auth] Could not read current user:", error);
    return jsonError("Could not load your account.", 500);
  }
}
