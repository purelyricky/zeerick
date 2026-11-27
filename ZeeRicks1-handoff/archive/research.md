# Engineering corpus and retrieval

Start with the standards and manufacturer documents for the components in the case. Use handbooks to corroborate practice, derive an independent calculation and identify edge cases. For each source, confirm the applicable edition, scope and assumptions before indexing.

| Source | Role |
|---|---|
| Richard G. Budynas and J. Keith Nisbett, Shigley's Mechanical Engineering Design, 11th ed. | Machine element mechanics, loads, fatigue and transmission design. [McGraw Hill edition notes](https://www.mheducation.com/unitas/highered/changes/budynas-mech-engineering-design-11e.pdf) |
| Erik Oberg, Franklin D. Jones, Holbrook L. Horton, Henry H. Ryffel and Christopher J. McCauley, Machinery's Handbook, 32nd ed. | Fits, threads and manufacturing references. [Industrial Press](https://books.industrialpress.com/9780831137328/machinerys-handbook-toolbox/) |
| Robert L. Mott, Edward M. Vavrek and Jyhwen Wang, Machine Elements in Mechanical Design, 6th ed. | Component design and selection practice. [Pearson](https://www.pearson.com/en-us/subject-catalog/p/machine-elements-in-mechanical-design/P200000001541/9780137561452) |
| Herbert Wittel, Dieter Muhs, Dieter Jannasch and Joachim Voßiek, Roloff/Matek Maschinenelemente, 20th ed. | German-language machine element design, especially with DIN/ISO terminology. Cross-check the standard edition behind a printed table. [Springer](https://link.springer.com/book/10.1007/978-3-8348-8279-0) |
| Richard T. Barrett, Fastener Design Manual, NASA RP-1228 | Fastener context and public-use seed material. Check applicability to current fasteners and standards. [NASA NTRS](https://ntrs.nasa.gov/citations/19900009424) |
| SKF, Bearing interfaces | Maker evidence on seat fit and mounting, alongside the applicable bearing catalogue and standard. [SKF](https://cdn.skfmediahub.skf.com/api/public/0901d19680b37925/pdf_preview_medium/0901d19680b37925_pdf_preview_medium.pdf) |

The bibliography identifies candidates. The operator already owns the books and holds written consent from the rights owners. That is the operator's own attestation, and ZeeRicks1 does not verify it or gate on it.

## Turning books into tasks

The books hold domain knowledge, not tasks. ZeeRicks1 converts knowledge into tasks through rule cards.

**Rule card** (one structured record per design rule found at ingest): rule text in the source's words, condition (when it applies), formula or table, limit with units, exceptions, the quantities needed to evaluate it, source ID, edition, locator, and a confidence flag. Extraction is done by the generation model at ingest. Cards with uncertain numbers or OCR are flagged for a page check and are not used for scored limits until checked.

**A rule becomes a candidate task only if it is:**
1. *Silent*: a competent first-pass design could skip it, and the brief can leave it unstated.
2. *Observable*: it shows up as something measurable in a saved FreeCAD part (a size, clearance, fit, assembly path, stress or buckling margin).
3. *Independently sourced*: a second book or a maker's guide gives the same rule or the same number, in a compatible edition.
4. *Derivable offline*: the model can reach it from the handouts and the named standard alone.
5. *Not on the excluded list* in task-contract.md.

Prefer rules with an explicit numeric limit and units, a condition the brief can set through speed, load, temperature or geometry, and a table lookup keyed by a computed value. Drop rules that need invisible material or process evidence, or that are only qualitative advice.

## Hosted vector retrieval

The store is online (Qdrant Cloud, or another hosted vector service chosen at setup). Authoring has internet access. The candidate's box and the grader never touch it.

- **Collections:** `chunks` (section text with captions, units, row and column labels, footnotes) and `rules` (rule cards). Hybrid search (dense plus lexical, rank fusion). Filters on edition, authority, language. Exact lookup by clause, table or part number takes priority.
- **Config:** `QDRANT_URL` and `QDRANT_API_KEY` from the environment. Pin the embedding model, its revision and the vector dimension. Never write keys into the package.
- **Tools:** `research_search` (chunks), `rule_search` (rule cards), `research_fetch` (exact evidence with source, edition, locator, checksum). Record why any conflicting result was excluded. A missing authoritative source blocks that scored limit.
- **Ingest** from a manifest with content hash, document ID, authors, publisher, edition, date, authority, section or clause, page or table locator, language, optional consent reference and parser version. Chunk by section. Keep decimal and unit semantics. Flag numeric tables for a check against the page.
- **Checks:** ingest twice and confirm no duplicates. Query ten known clauses and confirm the right page and edition come back.
