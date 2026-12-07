import GroupDetailClient from "./group-detail-client";

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GroupDetailClient groupId={id} />;
}
