import { ProjectDetailShell } from "@/components/projects/project-detail-shell";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectDetailShell projectId={id} />;
}
