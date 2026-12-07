import NewAttendancePage from "./new-attendance-page";

export default async function NewAttendanceSheetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <NewAttendancePage groupId={id} />;
}
