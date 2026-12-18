import type { Language } from "../model/change-model.ts";
import { gitlinkMode, symlinkMode } from "../snapshot/commit-snapshot.ts";

const lockfiles = new Set([
  "pnpm-lock.yaml",
  "package-lock.json",
  "npm-shrinkwrap.json",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
]);

const languageByExtension: Record<string, Language> = {
  ".ts": "typescript",
  ".tsx": "tsx",
  ".js": "javascript",
  ".jsx": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".html": "html",
  ".css": "css",
};

export const isLockfile = (path: string) => lockfiles.has(path.slice(path.lastIndexOf("/") + 1));

// Symlinks and submodules are other files whatever their name.
export const isSpecialMode = (mode: string) => mode === symlinkMode || mode === gitlinkMode;

export function languageOf(path: string): Language | undefined {
  const basename = path.slice(path.lastIndexOf("/") + 1);
  const dot = basename.lastIndexOf(".");
  return dot <= 0 ? undefined : languageByExtension[basename.slice(dot)];
}
