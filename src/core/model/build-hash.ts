import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { compareUtf8 } from "../sorting.ts";
import { shortHash } from "./canonical-json.ts";

const hashedFolders = ["src", join("dist", "viewer")];

// Identifies Hawat's own code and viewer: two reviews with the same fingerprint come from the
// same build. Every file under src/ and dist/viewer/, sorted by path, as path, NUL, bytes.
export function computeBuildHash(rootDirectory: string): string {
  const files = hashedFolders
    .flatMap((folder) => listFiles(join(rootDirectory, folder)))
    .map((file) => relative(rootDirectory, file).split(sep).join("/"))
    .toSorted(compareUtf8);
  const content = files.flatMap((file) => [
    Buffer.from(`${file}\0`),
    readFileSync(join(rootDirectory, file)),
  ]);
  return shortHash(Buffer.concat(content));
}

function listFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  // A symlink is neither a file nor a directory here: it is skipped, never followed.
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return listFiles(join(directory, entry.name));
    return entry.isFile() ? [join(directory, entry.name)] : [];
  });
}
