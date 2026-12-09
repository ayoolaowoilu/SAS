export type AttendanceExportFormat = "csv" | "json" | "pdf";

export function attendanceExportFilename(
  sheetTitle: string,
  code: string,
  format: AttendanceExportFormat,
): string {
  const safeTitle = sheetTitle
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "");
  const safeCode = code.replace(/[^a-zA-Z0-9_-]/g, "") || "sheet";
  return `${safeTitle || "Attendance"}_${safeCode}.${format}`;
}

export function attendanceExportContentDisposition(filename: string): string {
  const fallbackFilename = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const encodedFilename = encodeURIComponent(filename).replace(/['()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${fallbackFilename}"; filename*=UTF-8''${encodedFilename}`;
}
