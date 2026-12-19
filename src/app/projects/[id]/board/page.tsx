import { ProjectBoardShell } from "@/components/projects/project-board-shell";
import { STATIC_EXPORT_PLACEHOLDER_ID } from "@/lib/routing/static-export";

/** Required by static export; real ids are resolved client-side on 404.html. */
export function generateStaticParams() {
  return [{ id: STATIC_EXPORT_PLACEHOLDER_ID }];
}

export default async function ProjectBoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectBoardShell projectId={id} />;
}
