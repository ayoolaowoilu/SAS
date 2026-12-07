import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { auth as nextAuth } from "../../auth";
import { getDatabase } from "./db";

const SESSION_COOKIE = "sas_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
}

function scrypt(password: string, salt: Buffer, keyLength: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, 64);
  return `${salt.toString("hex")}:${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [saltHex, keyHex] = storedHash.split(":");
  if (!saltHex || !keyHex || !/^[a-f0-9]+$/i.test(saltHex) || !/^[a-f0-9]+$/i.test(keyHex)) return false;
  const salt = Buffer.from(saltHex, "hex");
  const expectedKey = Buffer.from(keyHex, "hex");
  const actualKey = await scrypt(password, salt, expectedKey.length);
  return actualKey.length === expectedKey.length && timingSafeEqual(actualKey, expectedKey);
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createLoginSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  await getDatabase().execute(
    "INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
    [hashToken(token), userId, expiresAt],
  );
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) {
    const [rows] = await getDatabase().execute(
      `SELECT u.id, u.name, u.email
       FROM auth_sessions a
       JOIN users u ON u.id = a.user_id
       WHERE a.token_hash = ? AND a.expires_at > UTC_TIMESTAMP()
       LIMIT 1`,
      [hashToken(token)],
    );
    const user = (rows as AuthenticatedUser[])[0];
    if (user) return user;
  }

  if (!process.env.AUTH_SECRET && !process.env.NEXTAUTH_SECRET) return null;
  const nextAuthSession = await nextAuth();
  if (!nextAuthSession?.user?.id || !nextAuthSession.user.email) return null;
  return {
    id: nextAuthSession.user.id,
    name: nextAuthSession.user.name || nextAuthSession.user.email,
    email: nextAuthSession.user.email,
  };
}

export async function deleteLoginSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await getDatabase().execute("DELETE FROM auth_sessions WHERE token_hash = ?", [hashToken(token)]);
  }
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
