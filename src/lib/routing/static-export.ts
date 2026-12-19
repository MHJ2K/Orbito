/**
 * Project ids are created in the browser (IndexedDB), so no real project id
 * exists when the static GitHub Pages build runs. Dynamic routes export a
 * single placeholder page and GitHub Pages serves `404.html` (see
 * `src/app/not-found.tsx`) for `/projects/<id>` and `/projects/<id>/board`,
 * where the real id is read from the URL on the client.
 */
export const STATIC_EXPORT_PLACEHOLDER_ID = "_placeholder";

export type ProjectRouteTarget =
  | { view: "overview"; projectId: string }
  | { view: "board"; projectId: string };

function stripBasePath(pathname: string, basePath: string): string {
  const normalizedBase = basePath.replace(/\/+$/, "");
  if (
    normalizedBase &&
    (pathname === normalizedBase || pathname.startsWith(`${normalizedBase}/`))
  ) {
    return pathname.slice(normalizedBase.length) || "/";
  }
  return pathname;
}

/**
 * Resolves a pathname to a project overview or board route.
 * Returns null for anything that is not a project route.
 */
export function parseProjectRoute(
  pathname: string,
  basePath: string = process.env.NEXT_PUBLIC_BASE_PATH ?? ""
): ProjectRouteTarget | null {
  const segments = stripBasePath(pathname, basePath)
    .split("/")
    .filter(Boolean);

  if (segments[0] !== "projects") return null;
  if (segments.length !== 2 && segments.length !== 3) return null;

  const rawId = segments[1];
  if (!rawId) return null;

  let projectId: string;
  try {
    projectId = decodeURIComponent(rawId);
  } catch {
    return null;
  }
  if (!projectId) return null;

  if (segments.length === 2) return { view: "overview", projectId };
  if (segments[2] === "board") return { view: "board", projectId };
  return null;
}
