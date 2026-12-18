export class UserFixableProblem extends Error {}

export class InvalidArgumentsProblem extends Error {}

export const problems = {
  gitNotInstalled: () =>
    new UserFixableProblem("Hawat needs git. Install it from https://git-scm.com and try again."),
  gitTooOld: (version: string) =>
    new UserFixableProblem(`Hawat needs git 2.30 or newer; this is git ${version}.`),
  noCommitsYet: () =>
    new UserFixableProblem("This repository has no commits yet, so there's nothing to compare."),
  notInRepository: () =>
    new UserFixableProblem(
      "This folder isn't in a git repository. Run hawat inside the repository you want to review.",
    ),
  revisionNotFound: (revision: string) =>
    new UserFixableProblem(
      `Couldn't find ${revision}. Check the name, or fetch it with git fetch.`,
    ),
  noCommonHistory: (baseLabel: string, headLabel: string) =>
    new UserFixableProblem(
      `${baseLabel} and ${headLabel} share no history, so there's nothing to compare them against.`,
    ),
  shallowWithoutCommonCommit: () =>
    new UserFixableProblem(
      "This clone is shallow, so the commit both sides share isn't here. Run git fetch --unshallow and try again.",
    ),
  invalidTarget: (text: string) =>
    new InvalidArgumentsProblem(
      `"${text}" isn't a PR number, github.com PR URL or range. Use hawat 42, hawat <PR URL> or hawat <base>..<head>.`,
    ),
  invalidArguments: (problem: string) =>
    new InvalidArgumentsProblem(`${problem}. Run hawat --help for usage.`),
  notBuiltYet: (feature: string) =>
    new UserFixableProblem(`${feature} isn't available in this version of Hawat yet.`),
};

export const internalErrorMessage =
  "Something went wrong inside Hawat. Report it at https://github.com/developenguin/hawat/issues with the output above.";
