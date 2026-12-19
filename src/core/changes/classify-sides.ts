import type { FileKind, Language } from "../model/change-model.ts";
import type { Analysis, Parsers } from "../parsing/parsers.ts";
import { isLockfile, isSpecialMode, languageOf } from "./classify.ts";

export type SideInput = { mode: string; text: string | undefined };

export type Classification = {
  kind: FileKind;
  language: Language | undefined;
  parseError: boolean;
  // Per side, in order: highlights and entities; empty for files without a grammar.
  analyses: (Analysis | undefined)[];
};

// What a file is, from the sides it has (one for a neighbour, one or two for a change): binary
// when a side isn't text, then symlinks and submodules, lockfiles, supported languages, and
// other files; a supported file with a syntax error on any side is an other file.
export function classifySides(
  path: string,
  sides: readonly SideInput[],
  parsers: Parsers,
): Classification {
  const binary = sides.some((side) => side.text === undefined);
  const special = sides.some((side) => isSpecialMode(side.mode));
  const language = languageOf(path);
  const candidate = !binary && !special && !isLockfile(path) && language !== undefined;
  const analyses = sides.map((side) =>
    candidate && parsers.hasGrammar(language)
      ? parsers.analyse(language, side.text ?? "")
      : { highlights: [], entities: [], contracts: [] },
  );
  const parseError = analyses.includes(undefined);
  const kind = binary
    ? "binary"
    : special
      ? "other"
      : isLockfile(path)
        ? "lockfile"
        : language === undefined || parseError
          ? "other"
          : "supported";
  return { kind, language, parseError, analyses };
}
