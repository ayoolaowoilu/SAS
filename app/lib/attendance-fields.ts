export type AttendanceFieldKey = "name" | "email" | "registration_number";

export interface AttendanceField {
  key?: AttendanceFieldKey;
  label: string;
  required: boolean;
}

export interface AttendanceFieldSchema {
  version: 1 | 2;
  fields: AttendanceField[];
}

export const MAX_ATTENDANCE_FIELDS = 15;

export const DEFAULT_ATTENDANCE_FIELDS: AttendanceField[] = [
  { key: "name", label: "Full name", required: true },
  { key: "email", label: "Email address", required: true },
  { key: "registration_number", label: "Registration number", required: false },
];

export function normalizeAttendanceFields(value: unknown): AttendanceField[] | null {
  if (!Array.isArray(value) || value.length > MAX_ATTENDANCE_FIELDS) return null;

  const fields: AttendanceField[] = [];
  const keys = new Set<AttendanceFieldKey>();
  for (const field of value) {
    if (!field || typeof field !== "object" || Array.isArray(field) || !("label" in field) || !("required" in field)) return null;
    const label = field.label;
    const required = field.required;
    const key = "key" in field ? field.key : undefined;
    if (typeof label !== "string" || label.trim().length < 1
      || label.trim().length > 80 || typeof required !== "boolean"
      || (key !== undefined && key !== "name" && key !== "email" && key !== "registration_number")
      || (key !== undefined && keys.has(key))) {
      return null;
    }
    if (key !== undefined) keys.add(key);
    fields.push({ ...(key ? { key } : {}), label: label.trim(), required });
  }
  return fields;
}

export function parseAttendanceFieldSchema(value: unknown): AttendanceFieldSchema {
  const parsed = typeof value === "string" ? JSON.parse(value) as unknown : value;
  if (Array.isArray(parsed)) {
    const fields = normalizeAttendanceFields(parsed);
    if (!fields) throw new Error("Attendance fields are invalid.");
    return { version: 1, fields };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)
    || !("version" in parsed) || parsed.version !== 2 || !("fields" in parsed)) {
    throw new Error("Attendance fields are invalid.");
  }
  const fields = normalizeAttendanceFields(parsed.fields);
  if (!fields) throw new Error("Attendance fields are invalid.");
  return { version: 2, fields };
}

export function parseAttendanceFields(value: unknown): AttendanceField[] {
  return parseAttendanceFieldSchema(value).fields;
}

export function parseAttendanceAnswers(value: unknown, fieldCount: number): string[] {
  const parsed = typeof value === "string" ? JSON.parse(value) as unknown : value;
  if (!Array.isArray(parsed) || parsed.length !== fieldCount) throw new Error("Attendance answers are invalid.");
  const answers: string[] = [];
  for (const answer of parsed) {
    if (typeof answer !== "string") throw new Error("Attendance answers are invalid.");
    answers.push(answer);
  }
  return answers;
}
