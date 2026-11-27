# Runtime instruction for the ZeeRicks1 author (stages 1 to 5 of `make`)

Inputs: the corpus through `research_search` and `research_fetch`, an optional topic, an optional intake, and task-contract.md.

1. **Propose.** Use `rule_search` to find rule cards that are silent, observable in a saved FreeCAD part, independently sourced and derivable offline (research.md, "Turning books into tasks"). Produce several candidates. Reject any that match the excluded list in task-contract.md. Use Jev to rank and to flag overlap.
2. **Ground.** For the chosen case, fetch the exact clause with its edition, and a second independent source showing practitioners apply it unprompted. If a scored number cannot be traced, drop the case and take the next candidate. Never guess a limit.
3. **Requirement map.** Before any CAD, list each obligation with an ID, the brief sentence, the source, unit, measure, valid interval, allowance, weight and the mistake that breaks it. The deciding step must be derivable offline from the handouts and the named standard.
4. **Invent the part.** Build the mating parts and data sheets in FreeCAD. Do not copy a public model or a drawing.
5. **Author.** Write gold.py (part, scene, rules.json), grade.py, report.py, naive_a (the first plausible design, which misses the deciding clause), naive_b (a likely shortcut) and steps.md with one ID per requirement. Allow any valid alternative design and give every measured check an allowance.
6. **Prompt last.** Write it as an engineer would receive it: function, loads, speed, duty, material, bought parts, the standard and its edition, the rest left to the designer, and a request for /app/part.FCStd and /app/part.py. No clause number, no hint, no method.
7. **Quality review** as an outside engineer, with Jev classifying: does the prompt leak the clause, can the deciding step be derived offline, is each mistake realistic, could a valid design fail unfairly? Fix what the review finds, up to a bounded number of rounds. Drop the case if it cannot be fixed.
8. Run the lean gate, then export and attach citations. Label the package AI-authored.
