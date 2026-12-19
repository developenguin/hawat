import { describe, expect, test } from "vitest";
import { launchDetached } from "./launch.ts";

describe.skipIf(process.platform === "win32")("launching a program with sh", () => {
  test("a program that starts a long-running child is done when it exits", async () => {
    const started = Date.now();
    expect(await launchDetached("sh", ["-c", "sleep 5 & exit 0"])).toBeUndefined();
    expect(Date.now() - started).toBeLessThan(4000);
  });

  test("a failing program gives its exit code, a missing one says so", async () => {
    expect(await launchDetached("sh", ["-c", "exit 3"])).toBe("3");
    expect(await launchDetached("hawat-no-such-program", [])).toBe("not found");
  });
});
