import { useEffect, useRef, useState } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const comments = /<!--[\s\S]*?(?:-->|$)/g;

type Tree = { type: string; value?: string; children?: Tree[] };

// Raw HTML is shown as the text it is; its comments are left out, as GitHub does.
function withoutComments() {
  const clean = (node: Tree) => {
    if (node.type === "html") node.value = node.value?.replaceAll(comments, "") ?? "";
    node.children?.forEach(clean);
    if (node.children) {
      node.children = node.children.filter(
        (child) => child.type !== "html" || child.value?.trim() !== "",
      );
    }
  };
  return clean;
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
    /^(?:https?|mailto):/i.test(href ?? "") ? (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    ) : (
      <>
        {children} ({href})
      </>
    ),
};

export const hasText = (description: string) => description.replaceAll(comments, "").trim() !== "";

export function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = body.current;
    if (element === null || open) return undefined;
    const observer = new ResizeObserver(() =>
      setCut(element.scrollHeight > element.clientHeight + 1),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [open]);
  return (
    <>
      <div
        ref={body}
        className={open ? "description" : "description description-collapsed"}
        role="region"
        aria-label="Description"
      >
        <Markdown
          remarkPlugins={[remarkGfm, withoutComments]}
          components={components}
          // The links above decide what is safe, and show the addresses they don't follow.
          urlTransform={(url) => url}
        >
          {text}
        </Markdown>
      </div>
      {cut || open ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Show all"}
        </button>
      ) : null}
    </>
  );
}
