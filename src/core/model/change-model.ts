export type FileStatus = "new" | "changed" | "removed" | "renamed";
export type FileKind = "supported" | "other" | "lockfile" | "binary";
export type Language = "typescript" | "tsx" | "javascript" | "html" | "css";

export type FileContent = { text: string; highlights: number[] };

export type Hunk = {
  baseStart: number;
  baseLines: number;
  headStart: number;
  headLines: number;
  lines: string[];
};

export type FileChange = {
  path: string;
  previousPath?: string;
  status: FileStatus;
  kind: FileKind;
  language?: Language;
  notes: string[];
  lines: { added: number; removed: number };
  base?: FileContent;
  head?: FileContent;
  hunks: Hunk[];
  entities: never[];
};
