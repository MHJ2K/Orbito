import { spawnSync } from "node:child_process";
import {
  existsSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// Project sites live under https://<user>.github.io/<repo>/; the workflow
// passes actions/configure-pages' base_path instead (which is "" for custom
// domains or user sites).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/Orbito";

const nextBin = join(root, "node_modules", "next", "dist", "bin", "next");
const result = spawnSync(process.execPath, [nextBin, "build"], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    ORBITO_STATIC_EXPORT: "1",
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}
if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

const outDir = join(root, "out");
if (
  !existsSync(join(outDir, "index.html")) ||
  !existsSync(join(outDir, "404.html"))
) {
  console.error("Static export did not produce out/index.html and out/404.html.");
  process.exit(1);
}

// Next 16 on Windows writes segment prefetch files with path separators in
// their names (e.g. `tasks/__next.tasks/__PAGE__.txt`) while the client
// requests dotted names (`tasks/__next.tasks.__PAGE__.txt`). Flatten any such
// directories so local Windows exports match the Linux build GitHub Actions
// produces. On Linux/macOS the files are already flat, so this is a no-op.
function flattenSegmentDirectories(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const fullPath = join(directory, entry.name);
    if (entry.name.startsWith("__next.")) {
      flattenSegmentDirectory(directory, entry.name, fullPath);
    } else {
      flattenSegmentDirectories(fullPath);
    }
  }
}

function flattenSegmentDirectory(parentDir, prefix, currentDir) {
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    const source = join(currentDir, entry.name);
    const name = `${prefix}.${entry.name}`;
    if (entry.isDirectory()) {
      flattenSegmentDirectory(parentDir, name, source);
    } else {
      renameSync(source, join(parentDir, name));
    }
  }
  rmSync(currentDir, { recursive: true, force: true });
}

flattenSegmentDirectories(outDir);

// Jekyll ignores files and folders that start with an underscore (_next), and
// GitHub Pages serves 404.html for project URLs that only exist client-side.
writeFileSync(join(outDir, ".nojekyll"), "");

console.log(
  `Static export ready in out/ (base path: ${basePath || "/"}).`
);
