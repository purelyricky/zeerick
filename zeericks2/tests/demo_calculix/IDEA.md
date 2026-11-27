Idea: Find a sensor arm's deflection and first natural frequency as installed on a compliant stud plate, not as a clamped beam.

Seed: CalculiX SEEDS.md #1 (support stiffness). Demonstration task for the harness tests.
Candidates (3, one line each, with the strongest objection):
1. Arm on a stud plate (chosen): simple geometry, but the decision (flexible root) is real and changes both answers.
2. Pump skid near resonance: needs a harmonic analysis; heavier deck.
3. Shaft fillet stress: singularity handling; needs a STEP with a fillet.
Self-check (answer each in one line):
- Does doing literally what the prompt says pass? Only if the solver models the stated stud stiffness; clamped fails.
- Derived values (>=3, independent): deflection, frequency, stiffness (stiffness follows from deflection: partly dependent).
- What the solver must read: the mounting data sheet; nothing gives the rotational stiffness directly.
- Can each be observed: yes, answered values plus the solver's own deck results.
- Valid variants: other elements (C3D20R, C3D10), other unit systems, stud springs as SPRINGA to ground nodes: all give values in range.
