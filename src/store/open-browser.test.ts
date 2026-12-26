import { expect, test } from "vitest";
import type { FileSystem } from "../core/file-system.ts";
import { openInBrowser, type OpenEnvironment } from "./open-browser.ts";

const fileSystem = (container: boolean): FileSystem => ({
  kindOf: async () => ({ kind: container ? "file" : "missing", executable: false }),
  isReadable: async () => true,
  readFile: async () => Buffer.alloc(0),
  readLink: async () => Buffer.alloc(0),
});

function environment(overrides: Partial<OpenEnvironment> & { container?: boolean } = {}) {
  const calls: string[][] = [];
  const { container = false, ...rest } = overrides;
  const result: OpenEnvironment = {
    environmentVariables: { DISPLAY: ":0" },
    platform: "linux",
    fileSystem: fileSystem(container),
    launch: async (command, args) => {
      calls.push([command, ...args]);
      return undefined;
    },
    ...rest,
  };
  return { result, calls };
}

test.each([
  [{ SSH_CONNECTION: "x" }, "SSH session"],
  [{ SSH_TTY: "/dev/pts/1", DISPLAY: ":0" }, "SSH session"],
  [{ CLAUDE_CODE_REMOTE: "true", DISPLAY: ":0" }, "cloud session"],
  [{}, "no display"],
])("%j is skipped as %s", async (variables, reason) => {
  const { result, calls } = environment({ environmentVariables: variables });
  expect(await openInBrowser("/r.html", result)).toBe(
    `Not opening a browser here (${reason}). Open the file above.`,
  );
  expect(calls).toEqual([]);
});

test("a container is skipped, and a display on Wayland is enough", async () => {
  const container = environment({ container: true });
  expect(await openInBrowser("/r.html", container.result)).toContain("(container)");
  const wayland = environment({ environmentVariables: { WAYLAND_DISPLAY: "wayland-0" } });
  expect(await openInBrowser("/r.html", wayland.result)).toBeUndefined();
  expect(wayland.calls).toEqual([["xdg-open", "/r.html"]]);
});

test("each platform has its opener; macOS and Windows need no display", async () => {
  const mac = environment({ platform: "darwin", environmentVariables: {} });
  await openInBrowser("/r.html", mac.result);
  expect(mac.calls).toEqual([["open", "/r.html"]]);
  const windows = environment({ platform: "win32", environmentVariables: {} });
  await openInBrowser("C:\\r.html", windows.result);
  expect(windows.calls).toEqual([["cmd", "/c", "start", "", "C:\\r.html"]]);
});

test.each([
  "C:\\a&b\\r.html",
  "C:\\a|b\\r.html",
  "C:\\100%\\r.html",
  "C:\\a^b\\r.html",
  "C:\\a<b>\\r.html",
])("Windows skips %s, which cmd would act on", async (path) => {
  const windows = environment({ platform: "win32", environmentVariables: {} });
  expect(await openInBrowser(path, windows.result)).toBe(
    "Not opening a browser here (path has a character cmd.exe acts on). Open the file above.",
  );
  expect(windows.calls).toEqual([]);
});

test("those characters are fine for the other platforms, and spaces are fine on Windows", async () => {
  const mac = environment({ platform: "darwin", environmentVariables: {} });
  expect(await openInBrowser("/a&b/r.html", mac.result)).toBeUndefined();
  const windows = environment({ platform: "win32", environmentVariables: {} });
  expect(await openInBrowser("C:\\My Reviews (1)\\r.html", windows.result)).toBeUndefined();
});

test("a failing or missing opener is reported", async () => {
  const failing = environment({ launch: async () => "3" });
  expect(await openInBrowser("/r.html", failing.result)).toBe(
    "Couldn't open a browser (xdg-open 3). Open the file above.",
  );
  const missing = environment({ launch: async () => "not found" });
  expect(await openInBrowser("/r.html", missing.result)).toBe(
    "Couldn't open a browser (xdg-open not found). Open the file above.",
  );
});
