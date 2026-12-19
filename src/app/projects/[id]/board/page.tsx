import { ProjectBoardShell } from "@/components/projects/project-board-shell";

export default async function ProjectBoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectBoardShell projectId={id} />;
}
