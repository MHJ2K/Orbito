import { ProjectDetailShell } from "@/components/projects/project-detail-shell";
import { STATIC_EXPORT_PLACEHOLDER_ID } from "@/lib/routing/static-export";

/** Required by static export; real ids are resolved client-side on 404.html. */
export function generateStaticParams() {
  return [{ id: STATIC_EXPORT_PLACEHOLDER_ID }];
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectDetailShell projectId={id} />;
}
