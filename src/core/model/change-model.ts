export type Revision = { sha: string; label: string };

export type Target =
  | {
      kind: "pull-request";
      number: number;
      title: string;
      url: string;
      base: Revision;
      head: Revision;
      local: false;
    }
  | { kind: "range"; base: Revision; head: Revision; local: false }
  | { kind: "local"; base: Revision; head: { label: "working tree" }; local: true };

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
  entities: never[]; // filled from chunk 05 on
};

// Neighbours, graph, contracts and captures are empty until chunks 05 to 10 produce them; they
// are in the model from the start so its JSON shape stays as interface-change-model.md says.
export type ChangeModel = {
  schemaVersion: 1;
  hawatVersion: string;
  buildHash: string;
  fingerprint: string;
  target: Target;
  files: FileChange[];
  neighbours: never[];
  graph: { base: never[]; head: never[] };
  contracts: never[];
  captures: string[];
};
