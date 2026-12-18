import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { compareUtf8 } from "../sorting.ts";

const hashedFolders = ["src", join("dist", "viewer")];

// Identifies Hawat's own code and viewer: two reviews with the same fingerprint come from the
// same build. Every file under src/ and dist/viewer/, sorted by path, as path, NUL, bytes.
export function computeBuildHash(rootDirectory: string): string {
  const files = hashedFolders
    .flatMap((folder) => listFiles(join(rootDirectory, folder)))
    .map((file) => relative(rootDirectory, file).split(sep).join("/"))
    .toSorted(compareUtf8);
  const hash = createHash("sha256");
  for (const file of files) {
    hash
      .update(file)
      .update("\0")
      .update(readFileSync(join(rootDirectory, file)));
  }
  return hash.digest("hex").slice(0, 12);
}

function listFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? listFiles(join(directory, entry.name)) : [join(directory, entry.name)],
  );
}
