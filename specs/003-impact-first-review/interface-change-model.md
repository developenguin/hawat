# 003: Change model

Changes to [spec 001's](../001-facts-only-review/interface-change-model.md). `schemaVersion: 2`.

```ts
type Target = { kind: "pull-request"; description: string /* "" when empty */; … } | …;

type Consumer = {
  path: string;          // head path; base path if removed
  changed: boolean;      // the consumer is itself changed
  side: "head" | "base"; // where `lines` point; base only when head no longer imports it
  lines: Range[];        // the import statements
};

NeighbourFile.offMap?: true;          // only there for a consumer list; not on the full map
ContractChange.consumers?: Consumer[]; // absent: not tracked
FileChange.consumers: Consumer[];
```

- Sorted: `changed: false` first, then by path (UTF-8 bytes).
- An item never lists itself.
- `graph` includes the links of `offMap` files; the full map skips them.
- A statement still present at head counts as head, also when its target file is gone.
- Breaking rules, function and class rows: a parameter whose type only gains union members is not a `type changed` reason (spec 003 R9).
- Line endings in `description` are normalised to `\n`.
