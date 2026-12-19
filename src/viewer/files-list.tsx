import type { FileChange } from "../core/model/change-model.ts";
import { buildTree, type TreeNode } from "./file-tree.ts";
import { Row } from "./row.tsx";

const unparseable = "Couldn't be parsed; shown as text";
const withoutContent = "Content not included in the review";

function FileRow({ file }: { file: FileChange }) {
  const notes = [
    ...(file.parseError ? [unparseable] : []),
    ...(file.kind === "lockfile" || file.kind === "binary" ? [withoutContent] : []),
    ...file.notes,
  ];
  const renamed =
    file.previousPath === undefined ? undefined : `${file.previousPath} → ${file.path}`;
  return (
    <Row
      status={file.status}
      name={
        <span className={file.status === "removed" ? "struck" : undefined}>
          {renamed ?? file.path.split("/").at(-1)}
        </span>
      }
      meta={file.kind === "lockfile" ? `+${file.lines.added} −${file.lines.removed} · ` : ""}
    >
      {notes.map((note) => (
        <span key={note} className="note">
          {note}
        </span>
      ))}
    </Row>
  );
}

function Nodes({ nodes }: { nodes: TreeNode[] }) {
  return (
    <ul>
      {nodes.map((node) =>
        node.kind === "file" ? (
          <FileRow key={node.file.path} file={node.file} />
        ) : (
          <li key={node.name}>
            <details open>
              <summary>
                {node.name} <span className="count">{node.count}</span>
              </summary>
              <Nodes nodes={node.children} />
            </details>
          </li>
        ),
      )}
    </ul>
  );
}

export function FilesList({ files }: { files: FileChange[] }) {
  return (
    <section aria-labelledby="files-heading">
      <h2 id="files-heading">Files · {files.length}</h2>
      <Nodes nodes={buildTree(files)} />
    </section>
  );
}
