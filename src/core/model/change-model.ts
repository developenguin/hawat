export type Revision = { sha: string; label: string };

export type Target =
  | {
      kind: "pull-request";
      number: number;
      title: string;
      description: string; // "" when empty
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

export type EntityKind =
  | "function"
  | "class"
  | "component"
  | "variable"
  | "type"
  | "interface"
  | "enum"
  | "default-export"
  | "element"
  | "rule"
  | "keyframes";

export type Range = { startLine: number; endLine: number };

export type EntityChange = {
  id: string;
  kind: EntityKind;
  name: string;
  status: "new" | "changed" | "removed";
  base?: Range;
  head?: Range;
};

export type Consumer = {
  path: string;
  changed: boolean;
  // Where `lines` point; "base" only when the head file no longer imports it.
  side: "head" | "base";
  lines: Range[];
};

export type NeighbourFile = {
  path: string;
  // Only there for a consumer list: too far from the change for the full map.
  offMap?: true;
  kind: FileKind;
  head?: FileContent;
  language?: Language;
};

export type ImportEdge = { from: string; to: string };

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
  parseError?: true;
  notes: string[];
  lines: { added: number; removed: number };
  base?: FileContent;
  head?: FileContent;
  hunks: Hunk[];
  entities: EntityChange[];
  consumers: Consumer[];
};

// A changed file before the import graph says who consumes it.
export type UnlinkedFile = Omit<FileChange, "consumers">;

// The JSON shape is the one in interface-change-model.md; the parts of it that nothing produces
// yet are typed as empty.
export type ContractKind =
  | "function"
  | "class"
  | "variable"
  | "object"
  | "namespace"
  | "type"
  | "interface"
  | "enum"
  | "component"
  | "re-export"
  | "server-endpoint"
  | "client-endpoint"
  | "ui-route"
  | "html-id"
  | "html-field-name"
  | "css-class"
  | "css-id"
  | "css-custom-property"
  | "css-keyframes";

export type ContractChange = {
  id: string;
  path: string;
  kind: ContractKind;
  name: string;
  status: "added" | "removed" | "changed";
  breaking: boolean;
  breakingReasons: string[];
  // Absent: consumers aren't tracked for this kind.
  consumers?: Consumer[];
  before?: string;
  after?: string;
  entityId?: string;
  base?: Range;
  head?: Range;
};

export type ChangeModel = {
  schemaVersion: 2;
  hawatVersion: string;
  buildHash: string;
  fingerprint: string;
  target: Target;
  files: FileChange[];
  neighbours: NeighbourFile[];
  graph: { base: ImportEdge[]; head: ImportEdge[] };
  contracts: ContractChange[];
  captures: string[];
};
