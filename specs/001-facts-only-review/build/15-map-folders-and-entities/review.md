# 15 review

| Finding | Result |
|---|---|
| R1 (block): pan capture compared with the last move, so a slow drag never captured | Fixed: press origin per pointer, release on lost capture |
| R2 (block): the collapsed tooltip didn't list the changed files | Fixed |
| R3: an expanded folder's count left out collapsed subfolders | Fixed: counts every changed file inside |
| R4: unused `children` map | Deleted |
| R5: the breaking ring rule was duplicated and lost to `.map-node rect` | Fixed: one rule with higher specificity |
| R6: merged edges untested | Fixed: the large fixture has an import across folders; the test asserts one merged edge, no other edge, and that a sibling stays collapsed |
| R7: Space scrolled the page; header height literal | Fixed |

Review focus: `src/viewer/map-layout.ts` (compound layout, leaf inflation by depth; overlap-freedom is for the visual check) and `src/viewer/use-pan-zoom.ts`.
