# 02-widening

- The old type's alternatives are compared as text (design: Widening). One pair of outer parentheses around a function type is ignored, since adding an alternative forces them.
- A function type runs to the end of the text and a conditional type isn't split, so neither is mistaken for a union.
- Unchanged: return types, overloads, interfaces, types, components.
- Checks: `pnpm check` 508 tests, 144 browser tests; the new tests were seen to fail without the rule.
- Review: 1 to fix (a bracketed return type was cut as if the function were wrapped). Fixed. Limit: a subclass overriding a widened method with the old type may stop compiling.
