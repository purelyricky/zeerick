# Answers to ACCEPTANCE.md findings 1 to 17 (2026-11-26)

Logs in `proofs/`. "Before" ran the old code, "after" the new. "Real" means in the platform-digest FreeCAD box; "double" means test doubles (logic only).

| # | Answer | Before | After |
|---|---|---|---|
| 1 gold reads `data/` | fixed | real: `File to load not existing`; `python3` could not import FreeCAD | real: fixture rehearsal passed with no studio variables (rehearsal-fixture-sleeve.log) |
| 2 `no_submission` | fixed | real: missing file gave `no_submission` | real: missing `no_answer_file`, unopenable `build_failed` |
| 3 no `failure_category` | fixed | real: only `info.category` | real: top-level `failure_category` |
| 4 steps note not uploaded | fixed | double: headings only under evidence/ | double: `references/steps.md` and `steps-5.1.txt`, README says which goes where |
| 5 standard is the model's say-so | fixed | double: identifier from the model, authority handbook, clause a page | double: handbook refused, invented number refused, no standard blocks `make`; real: NASA standards in the library, 43 of 43 tagged sentences of 5020B found by quotation. That a quoted clause means what is claimed is judged by a model only |
| 6 no alternate design | fixed | double: builds were gold, two wrongs, empty, missing | double: missing alternate fails; real: alternate scores 1.00 |
| 7 too-easy causes unchecked | fixed | double: eight questions, none of the four | double: cause (b) blocks; real run: the judge blocked on cause (a) |
| 8 nested handouts | fixed | double: `04-environment/parts/shaft2.step` exported | double: refused by check and rehearsal |
| 9 same literal number required | fixed | double: rejected | double: accepted; real run: the reviewer judged whether it was the same rule |
| 10 regexes on ordinary words | fixed | double: "section 5 mm", "golden", "naively", "reference" failed | double: warnings only; private file names still block |
| 11 six-word overlap fails | fixed | double: failed | double: warning |
| 12 Jev vetoes | fixed | double: failed a passed question | double: one more look; real run recorded `second_look` |
| 13 one wrong per check | fixed | double: could not declare both | double: allowed |
| 14 PNG rejected | fixed | double: rejected | double: allowed with a text file; PDF still refused |
| 15 image digest | fixed | `doctor` showed 1964a009 under the tag | real: pinned to 1ca6b6a0; `selftest freecad` fails on the old image |
| 16 no `form.json` | fixed | double: none | double: every field with value and proof. No real package has been exported yet |
| 17 `info.checks` objects | fixed | real: list of objects | real: lists of names, details in `info.details` |
