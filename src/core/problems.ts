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
      "This clone only has part of the history, so the commit both sides share isn't here. Run git fetch --unshallow to download the rest, then try again.",
    ),
  pullRequestNotFound: (number: number, repository: string | undefined) =>
    new UserFixableProblem(
      `PR #${number} wasn't found${repository === undefined ? "" : ` in ${repository}`}.`,
    ),
  pullRequestNotOpen: (number: number, state: string, rangeExample: string) =>
    new UserFixableProblem(
      `PR #${number} is ${state}. Hawat reviews open PRs; for this one use a range, for example hawat ${rangeExample}.`,
    ),
  pullRequestFromOtherRepository: (url: string, repository: string) =>
    new UserFixableProblem(
      `PR ${url} belongs to ${repository}, which none of this clone's remotes point to. Add it as a remote or review it in its own clone.`,
    ),
  githubCliNotInstalled: () =>
    new UserFixableProblem(
      "To review a pull request, Hawat needs the GitHub command-line tool (gh). Install it from https://cli.github.com, or review a range of commits instead: hawat <base>..<head>",
    ),
  githubCliNotSignedIn: () =>
    new UserFixableProblem(
      "The GitHub command-line tool (gh) isn't signed in. Run gh auth login, or review a range instead: hawat <base>..<head>",
    ),
  githubCliNoDefaultRepository: () =>
    new UserFixableProblem(
      "The GitHub command-line tool (gh) doesn't know which repository to use here. Run gh repo set-default, or pass the PR's URL.",
    ),
  githubUnreachable: (number: number) =>
    new UserFixableProblem(
      `Couldn't reach GitHub to look up PR #${number}. Check your connection, or review commits you already have: hawat <base>..<head>`,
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
  nothingToReview: (baseLabel: string, headLabel: string) =>
    new UserFixableProblem(`There are no changes to review between ${baseLabel} and ${headLabel}.`),
  conflictInProgress: (path: string) =>
    new UserFixableProblem(
      `Resolve the conflict in ${path} first, or review commits instead: hawat <base>..<head>`,
    ),
  cannotRead: (path: string) =>
    new UserFixableProblem(`Can't read ${path}. Check its permissions and try again.`),
  baseBranchUnknown: (remote: string) =>
    new UserFixableProblem(
      `Can't tell which branch is this repository's main one, because ${remote}/HEAD isn't set. Run git remote set-head ${remote} --auto to set it, or give a range.`,
    ),
  viewerNotBuilt: () =>
    new UserFixableProblem(
      "Hawat's review page hasn't been built yet. Run pnpm install in your Hawat clone to build it.",
    ),
};

export const internalErrorMessage =
  "Something went wrong inside Hawat. Report it at https://github.com/developenguin/hawat/issues with the output above.";
