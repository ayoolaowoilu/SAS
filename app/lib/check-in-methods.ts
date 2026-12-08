export const CHECK_IN_METHODS = ["LINK", "QR", "AREA", "GPS"] as const;

export type CheckInMethod = typeof CHECK_IN_METHODS[number];

export const LEGACY_CHECK_IN_METHODS: CheckInMethod[] = ["LINK", "QR"];

export function isCheckInMethod(value: unknown): value is CheckInMethod {
  return typeof value === "string" && CHECK_IN_METHODS.some((method) => method === value);
}

export function normalizeCheckInMethods(value: unknown): CheckInMethod[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > CHECK_IN_METHODS.length) return null;
  const methods: CheckInMethod[] = [];
  for (const method of value) {
    if (!isCheckInMethod(method) || methods.includes(method)) {
      return null;
    }
    methods.push(method);
  }
  return methods;
}

export function parseCheckInMethods(value: unknown, hasGpsReference: boolean): CheckInMethod[] {
  const parsed = typeof value === "string" ? JSON.parse(value) as unknown : value;
  if (parsed === null || parsed === undefined) {
    return hasGpsReference ? [...LEGACY_CHECK_IN_METHODS, "GPS"] : [...LEGACY_CHECK_IN_METHODS];
  }
  const methods = normalizeCheckInMethods(parsed);
  if (!methods) throw new Error("Attendance check-in methods are invalid.");
  return methods;
}
