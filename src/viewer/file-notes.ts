import type { FileChange } from "../core/model/change-model.ts";

const unparseable = "Couldn't be parsed; shown as text";

// What the lists and the code pane say about a file besides its status.
export function fileNotes(file: FileChange): string[] {
  return [...(file.parseError ? [unparseable] : []), ...file.notes];
}

export function fileTitle(file: FileChange): string {
  return file.previousPath === undefined ? file.path : `${file.previousPath} → ${file.path}`;
}
