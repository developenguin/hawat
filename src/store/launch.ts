import { spawn } from "node:child_process";

// Starts a program without waiting for what it starts. Undefined when it started and, if it ended
// within the grace period, exited with 0; otherwise why it failed.
export type Launch = (command: string, args: readonly string[]) => Promise<string | undefined>;

const gracePeriodMilliseconds = 3000;

// The program runs detached with no pipes: a browser that `xdg-open` starts keeps the pipes of
// whoever started it, so waiting for them would wait for the browser to close. On Windows a
// detached child gets its own console window, which `windowsHide` keeps from flashing up.
export const launchDetached: Launch = (command, args) =>
  new Promise((resolve) => {
    const child = spawn(command, args, { detached: true, stdio: "ignore", windowsHide: true });
    const timer = setTimeout(() => {
      child.unref();
      resolve(undefined);
    }, gracePeriodMilliseconds);
    child.once("error", (error: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      resolve(error.code === "ENOENT" ? "not found" : (error.code ?? "failed"));
    });
    child.once("exit", (code, signal) => {
      clearTimeout(timer);
      resolve(code === 0 ? undefined : String(code ?? signal));
    });
  });
