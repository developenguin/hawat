import type { FileChange } from "../core/model/change-model.ts";
import { fileNotes, fileTitle } from "./file-notes.ts";
import { buildTree, type TreeNode } from "./file-tree.ts";
import { Row } from "./row.tsx";
import type { SelectProps as Select } from "./selection.ts";

function FileRow({ file, selection, onSelect }: { file: FileChange } & Select) {
  const notes = fileNotes(file);
  return (
    <Row
      status={file.status}
      name={
        <span className={file.status === "removed" ? "struck" : undefined}>
          {file.previousPath === undefined ? file.path.split("/").at(-1) : fileTitle(file)}
        </span>
      }
      meta={file.kind === "lockfile" ? `+${file.lines.added} −${file.lines.removed} · ` : ""}
      selected={selection?.kind === "file" && selection.path === file.path}
      onSelect={() => onSelect({ kind: "file", path: file.path })}
    >
      {notes.map((note) => (
        <span key={note} className="note">
          {note}
        </span>
      ))}
    </Row>
  );
}

function Nodes({ nodes, ...select }: { nodes: TreeNode[] } & Select) {
  return (
    <ul>
      {nodes.map((node) =>
        node.kind === "file" ? (
          <FileRow key={node.file.path} file={node.file} {...select} />
        ) : (
          <li key={node.name}>
            <details open>
              <summary>
                {node.name} <span className="count">{node.count}</span>
              </summary>
              <Nodes nodes={node.children} {...select} />
            </details>
          </li>
        ),
      )}
    </ul>
  );
}

export function FilesList({ files, ...select }: { files: FileChange[] } & Select) {
  return (
    <section aria-labelledby="files-heading">
      <h2 id="files-heading">Files · {files.length}</h2>
      <Nodes nodes={buildTree(files)} {...select} />
    </section>
  );
}
