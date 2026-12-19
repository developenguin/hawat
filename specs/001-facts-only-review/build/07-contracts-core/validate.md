# 07 validation

## Round 1

Fail: R19 sort (breaking first), namespace declaration merging, CommonJS exports (not built; open decision). Pass: function, variable, object and namespace breaking rules, forms, identity and names, entity ids, model wiring, scope, the scenario "Unannotated return types are not compared".

Fixed in the same round: sort and namespace merging. CommonJS awaits the user's decision. Unverified: RISK-false-safe (untested forms listed in review), endpoint risks (chunk 09).
