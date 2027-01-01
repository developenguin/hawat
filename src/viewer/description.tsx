import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

type Tree = { type: string; value?: string; children?: Tree[] };

// Raw HTML is shown as the text it is; its comments are left out, as GitHub does. A blank line
// cuts a comment in an HTML block into several pieces, so being inside one carries over.
function withoutComments() {
  let inside = false;
  const visible = (text: string, opens: boolean) => {
    let rest = text;
    let kept = "";
    while (rest !== "") {
      const marker = inside ? "-->" : "<!--";
      const at = inside || opens ? rest.indexOf(marker) : -1;
      if (!inside) kept += at === -1 ? rest : rest.slice(0, at);
      if (at === -1) break;
      rest = rest.slice(at + marker.length);
      inside = !inside;
    }
    return kept;
  };
  const clean = (node: Tree): boolean => {
    if (node.value !== undefined) {
      const before = node.value;
      node.value = visible(before, node.type === "html");
      return node.value === before || node.value.trim() !== "";
    }
    if (node.children === undefined) return true;
    const had = node.children.length;
    node.children = node.children.filter(clean);
    return had === 0 || node.children.length > 0;
  };
  return (tree: Tree) => {
    inside = false;
    clean(tree);
  };
}

// Nothing in a description may load or run anything (R1).
const components: Components = {
  // The page's title is the only first heading: a description's headings sit below it.
  h1: "h3",
  h2: "h4",
  h3: "h5",
  h4: "h6",
  h5: "h6",
  img: ({ alt }) => <>{alt}</>,
  a: ({ href, children }) =>
    // Footnotes link to addresses the author never wrote: the number stays, the way back goes.
    href?.startsWith("#user-content-fnref") ? null : href?.startsWith("#user-content-fn") ? (
      <>{children}</>
    ) : /^(?:https?|mailto):/i.test(href ?? "") ? (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    ) : (
      <>
        {children} ({href})
      </>
    ),
};

export function Description({ text }: { text: string }) {
  return (
    <div className="description" role="region" aria-label="Description">
      <Markdown
        remarkPlugins={[remarkGfm, withoutComments]}
        components={components}
        // The links above decide what is safe, and show the addresses they don't follow.
        urlTransform={(url) => url}
      >
        {text}
      </Markdown>
    </div>
  );
}
