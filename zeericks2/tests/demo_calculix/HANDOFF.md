# Handoff
AI-authored demonstration task used by the harness tests. For the human who revises it.
- Idea and trap: the root is a compliant stud plate; a clamped model is 85 % too stiff.
- Dependency map: 20 kN/mm and the 5 x 5 grid (mounting_datasheet.md, gold.py K_STUD) -> K_theta 6.25e6 N mm/rad -> 0.353 mm, 568 Hz, 283 N/mm (plan.json ranges, derived.json).
- Safe edits: wording. Needs re-run: any dimension, stiffness, load, range.
- Unproven: the coarse and fine mesh columns of the study were not run; difficulty is untested (too easy for a real submission: one decision).
