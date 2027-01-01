import { expect, test } from "vitest";
import { hasText } from "./description-text.ts";

test.each(["", "  \n", "<!-- template -->", "![](https://x/y.png)", "[x]: https://x/y\n"])(
  "%j leaves nothing to show",
  (text) => {
    expect(hasText(text)).toBe(false);
  },
);

test.each(["Fix", "![a diagram](x.png)", "[x](y)", "<br>"])("%j is shown", (text) => {
  expect(hasText(text)).toBe(true);
});
