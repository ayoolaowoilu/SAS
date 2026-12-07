import { createHmac, timingSafeEqual } from "node:crypto";

export const ATTENDANCE_QR_ROTATION_MS = 15_000;
const MAX_TOKEN_AGE_SLOTS = 4;

function getAttendanceQrSecret(): string | null {
  return process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || null;
}

function createSignature(code: string, slot: number, secret: string): Buffer {
  return createHmac("sha256", secret)
    .update(`attendance-qr:v1:${code.toUpperCase()}:${slot}`)
    .digest();
}

export function isAttendanceQrConfigured(): boolean {
  return getAttendanceQrSecret() !== null;
}

export function createAttendanceQrToken(code: string, now = Date.now()): string {
  const secret = getAttendanceQrSecret();
  if (!secret) throw new Error("AUTH_SECRET must be configured to enable QR check-in.");

  const slot = Math.floor(now / ATTENDANCE_QR_ROTATION_MS);
  const signature = createSignature(code, slot, secret).toString("base64url");
  return `${slot}.${signature}`;
}

export function verifyAttendanceQrToken(code: string, token: string, now = Date.now()): boolean {
  const secret = getAttendanceQrSecret();
  if (!secret) throw new Error("AUTH_SECRET must be configured to enable QR check-in.");

  const [slotText, signatureText, ...extraParts] = token.split(".");
  if (!/^\d{1,12}$/.test(slotText) || !/^[A-Za-z0-9_-]{43}$/.test(signatureText) || extraParts.length > 0) {
    return false;
  }

  const slot = Number(slotText);
  const currentSlot = Math.floor(now / ATTENDANCE_QR_ROTATION_MS);
  if (!Number.isSafeInteger(slot) || slot > currentSlot || currentSlot - slot > MAX_TOKEN_AGE_SLOTS) {
    return false;
  }

  const expected = createSignature(code, slot, secret);
  const supplied = Buffer.from(signatureText, "base64url");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
