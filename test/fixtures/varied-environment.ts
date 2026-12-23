import { cpSync } from "node:fs";
import { createTemporaryDirectory } from "./fixture-repository.ts";

// Runs `run` with environment variables changed, then restores them.
export async function withEnvironment<T>(
  variables: Record<string, string>,
  run: () => Promise<T>,
): Promise<T> {
  const saved = Object.fromEntries(Object.keys(variables).map((name) => [name, process.env[name]]));
  Object.assign(process.env, variables);
  try {
    return await run();
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

// Runs `run` on a copy of the repository in another folder, as another machine might: a different
// time zone, an empty home folder and line-ending conversion turned on. Another language needs a
// new process; test/cli/determinism.test.ts covers it.
export function inAnotherPlace<T>(
  directory: string,
  run: (copy: string) => Promise<T>,
): Promise<T> {
  const copy = createTemporaryDirectory();
  cpSync(directory, copy, { recursive: true, verbatimSymlinks: true });
  const home = createTemporaryDirectory();
  return withEnvironment(
    {
      TZ: "Pacific/Kiritimati",
      HOME: home,
      XDG_CONFIG_HOME: home,
      GIT_CONFIG_COUNT: "2",
      GIT_CONFIG_KEY_0: "core.autocrlf",
      GIT_CONFIG_VALUE_0: "true",
      GIT_CONFIG_KEY_1: "core.quotepath",
      GIT_CONFIG_VALUE_1: "false",
    },
    () => run(copy),
  );
}
