import { Redis } from "@upstash/redis";

let redis: Redis | null = null;

function getRedis(): Redis | null {
  const url = process.env.REDIS_URL;
  const token = process.env.REDIS_TOKEN;
  if (!url || !token) return null;
  if (!redis) redis = new Redis({ url, token });
  return redis;
}

function revisionKey(code: string): string {
  return `sas:attendance:revision:${code}`;
}

export async function getAttendanceRevision(code: string): Promise<string | null> {
  const client = getRedis();
  if (!client) return null;
  try {
    const revision = await client.get<string | number>(revisionKey(code));
    return revision === null || revision === undefined ? null : String(revision);
  } catch (error) {
    console.error("[Redis] Could not read attendance revision; using MySQL polling:", error);
    return null;
  }
}

export async function publishAttendanceRevision(code: string, revision: number): Promise<void> {
  const client = getRedis();
  if (!client) return;
  try {
    await client.set(revisionKey(code), String(revision));
  } catch (error) {
    console.error("[Redis] Could not publish attendance revision; MySQL remains authoritative:", error);
  }
}
