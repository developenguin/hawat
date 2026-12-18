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
  fetchUnreachable: (remote: string, what: string) =>
    new UserFixableProblem(
      `Couldn't reach ${remote} to fetch ${what}. Check your connection, or review commits you already have: hawat <base>..<head>`,
    ),
  fetchDenied: (remote: string, what: string) =>
    new UserFixableProblem(
      `${remote} refused access while fetching ${what}. Check your git credentials for it.`,
    ),
  fetchRefusedBySha: (remote: string, shortSha: string) =>
    new UserFixableProblem(
      `${remote} doesn't allow fetching commit ${shortSha} directly. Fetch a branch that contains it, then try again.`,
    ),
  fetchFailed: (what: string, remote: string, firstErrorLine: string) =>
    new UserFixableProblem(`Couldn't fetch ${what} from ${remote}: ${firstErrorLine}`),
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
