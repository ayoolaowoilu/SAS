export interface AttendanceField {
  label: string;
  required: boolean;
}

export const MAX_ATTENDANCE_FIELDS = 15;

export function normalizeAttendanceFields(value: unknown): AttendanceField[] | null {
  if (!Array.isArray(value) || value.length > MAX_ATTENDANCE_FIELDS) return null;

  const fields: AttendanceField[] = [];
  for (const field of value) {
    if (!field || typeof field !== "object" || Array.isArray(field) || !("label" in field) || !("required" in field)) return null;
    const label = field.label;
    const required = field.required;
    if (typeof label !== "string" || label.trim().length < 1
      || label.trim().length > 80 || typeof required !== "boolean") {
      return null;
    }
    fields.push({ label: label.trim(), required });
  }
  return fields;
}

export function parseAttendanceFields(value: unknown): AttendanceField[] {
  const parsed = typeof value === "string" ? JSON.parse(value) as unknown : value;
  const fields = normalizeAttendanceFields(parsed);
  if (!fields) throw new Error("Attendance fields are invalid.");
  return fields;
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
