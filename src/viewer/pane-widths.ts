export type Widths = { left: number; right: number };

// The narrowest each pane may get, left to right.
export const minimum = { left: 220, middle: 360, right: 320 } as const;

const atLeast = (value: number, least: number) => Math.max(value, least);

// Where the left border can go: the left pane keeps its minimum, and the middle one its own.
export function dragLeft(total: number, widths: Widths, left: number): Widths {
  const most = atLeast(total - widths.right - minimum.middle, minimum.left);
  return { ...widths, left: Math.min(atLeast(left, minimum.left), most) };
}

export function dragRight(total: number, widths: Widths, right: number): Widths {
  const most = atLeast(total - widths.left - minimum.middle, minimum.right);
  return { ...widths, right: Math.min(atLeast(right, minimum.right), most) };
}

// After the window shrinks: the right pane gives way first, then the left.
export function fitWidths(total: number, widths: Widths): Widths {
  const right = atLeast(
    Math.min(widths.right, total - widths.left - minimum.middle),
    minimum.right,
  );
  const left = atLeast(Math.min(widths.left, total - right - minimum.middle), minimum.left);
  return { left, right };
}
