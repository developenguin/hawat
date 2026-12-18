# 04b review

Round 1 (7 findings):
- R1 fixed: a missing golden fails.
- R2 fixed: unit tests show the fingerprint covers files, version and build hash and is stable.
- R3 fixed: mode constants are shared with 04a's classification.
- R4 fixed: a symlink goes through a real commit in the golden fixture.
- R5 accepted: `buildHash` follows the design's "every file under src/".
- R6 accepted: two non-UTF-8 paths that decode to one string collide (log decision, no requirement covers them).
- R7 fixed: a unit test for the pull-request target.
