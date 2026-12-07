import { randomUUID } from "node:crypto";
import { createLoginSession, hashPassword } from "../../../lib/auth";
import { getDatabase } from "../../../lib/db";
import { jsonError, readJson } from "../../../lib/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await readJson(request);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const confirmPassword = typeof body?.confirmPassword === "string" ? body.confirmPassword : "";

  if (name.length < 2 || name.length > 100) return jsonError("Enter a name between 2 and 100 characters.", 400);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError("Enter a valid email address.", 400);
  if (password.length < 10 || password.length > 128) return jsonError("Password must be between 10 and 128 characters.", 400);
  if (password !== confirmPassword) return jsonError("Passwords do not match.", 400);

  try {
    const id = randomUUID();
    const passwordHash = await hashPassword(password);
    await getDatabase().execute(
      "INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)",
      [id, name, email, passwordHash],
    );
    await createLoginSession(id);
    return Response.json({ user: { id, name, email } }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") {
      return jsonError("An account with this email already exists.", 409);
    }
    console.error("[Auth] Registration failed:", error);
    return jsonError("Could not create the account. Please try again.", 500);
  }
}
