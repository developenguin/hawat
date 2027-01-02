// The narrowest each column may get.
export const minimum = { left: 320, right: 360 } as const;

// Where the border can go, or goes after the window shrinks: both columns keep their minimum.
export const clampLeft = (total: number, left: number) =>
  Math.max(minimum.left, Math.min(left, total - minimum.right));
