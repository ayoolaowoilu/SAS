import { createLoginSession, verifyPassword } from "../../../lib/auth";
import { getDatabase } from "../../../lib/db";
import { jsonError, readJson } from "../../../lib/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await readJson(request);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password) return jsonError("Enter your email and password.", 400);

  try {
    const [rows] = await getDatabase().execute(
      "SELECT id, name, email, password_hash FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    const user = (rows as Array<{ id: string; name: string; email: string; password_hash: string | null }>)[0];
    if (!user || !user.password_hash || !(await verifyPassword(password, user.password_hash))) {
      return jsonError("Email or password is incorrect.", 401);
    }
    await createLoginSession(user.id);
    return Response.json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    console.error("[Auth] Login failed:", error);
    return jsonError("Could not sign in. Please try again.", 500);
  }
}
