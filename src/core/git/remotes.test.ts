import { expect, test } from "vitest";
import { normaliseRemoteUrl } from "./remotes.ts";

test.each([
  ["https://github.com/Acme/Shop.git", "github.com/acme/shop"],
  ["https://user:token@github.com:443/acme/shop/", "github.com/acme/shop"],
  ["ssh://git@github.com:22/acme/shop.git", "github.com/acme/shop"],
  ["git@github.com:acme/shop.git", "github.com/acme/shop"],
  ["github.com:acme/shop", "github.com/acme/shop"],
  ["/srv/git/shop.git", undefined],
])("normalises %s", (url, expected) => {
  expect(normaliseRemoteUrl(url)).toBe(expected);
});
