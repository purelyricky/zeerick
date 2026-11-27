# CHECK: cad-2-20261127-0004

AI-authored package. ZeeRicks1 never contacted the platform and ran no model trials.

## Run and passed
Rehearsal of the exported bytes (hash cd6059560c25557f) in image digest sha256:1ca6b6a0ec50bcb9bde404ada88895c3e75a7e8d56bdeed0ccd21be8a9d3674c, network off, fresh containers. Log: evidence/rehearsal.log.
- gold: reward 1
- gold_again: reward 1
- naive_a: reward 0.75, wrong_answer, failed shear_capacity, grip_stack
- naive_b: reward 0.875, wrong_answer, failed grip_stack
- naive_c: reward 0.875, wrong_answer, failed runout_clear
- naive_d: reward 0.625, wrong_answer, failed grip_stack, nut_threads, pin_passage
- naive_e: reward 0.625, wrong_answer, failed grip_stack, nut_threads, pin_passage
- alternate: reward 1
- cheat_fin: reward 0.75, wrong_answer, failed bore_clear, grip_stack
- cheat_smallnut: reward 0.875, wrong_answer, failed grip_stack
- cheat_smallpin: reward 0.875, wrong_answer, failed pin_passage
- missing: reward 0, no_answer_file, failed single_bolt, head_capture, bore_clear, shear_capacity, grip_stack, runout_clear, nut_threads, pin_passage
- unopenable: reward 0, build_failed, failed single_bolt, head_capture, bore_clear, shear_capacity, grip_stack, runout_clear, nut_threads, pin_passage
- faked: reward 0.25, wrong_answer, failed head_capture, bore_clear, shear_capacity, grip_stack, nut_threads, pin_passage

## Reviewed by a model
- reader: fail
- checker: fail
- attacker: fail
- judge: fail
The judge's own estimate of platform acceptance: 30%. Uncalibrated; only Verify and Run decide.

## NOT RUN
- The platform's Verify and its model runs. The team does these.
- How the platform starts gold.py and report.py and where it places verifier/: not shown on any screen. Rehearsed with python3 from /app and verifier/ in a random folder.
- The value of failure_category on a full pass is not documented; this grader writes null.
- Whether valid designs other than the one in evidence/alternate.py also pass.
- That the quoted requirement means what the task says: no engineer has read it.

## The self-review's open concerns (they did not block the hand-over)
- reader: Retention has two plausible readings: the prevailing-torque nut alone is sufficient, or a transverse cotter-pin hole is mandatory as well. State explicitly whether a pin hole is required and which locking methods must be used.
- reader: “Select an installable number of washers for the tolerance extremes” does not say whether one fixed washer count must work at every stack thickness or an installer may choose a different count. Specify which interpretation is required.
- reader: the public text gives the deciding idea away
- checker: The second source discusses keeping threads out of bearing; it does not independently apply the cited standard’s zero-friction ultimate-load rule. Supply a source demonstrating that rule, or narrow the claimed corroboration.
- checker: The shear check accepts a 3.26 mm radius, whose area is below the required 33.75 mm². Require at least 3.277 mm radius at both worst-case shear bands.
- checker: The grip and thread checks accept unsupported intermediate diameters rather than enforcing an adequate listed 8 or 9 mm full shank and its corresponding listed reduced thread. Check the paired stock dimensions and a full bearing shank through the maximum stack.
- checker: Enforce a shoulder at or before z=22.4 mm for the two-washer installation; the present annular clearance test does not establish that shoulder position or its runout allowance.
- checker: Correct the nut-tip and pin-passage bounds to z>=32.6 mm and wholly beyond z=30.6 mm, respectively, and test the nominal 2 mm pin diameter. The present checks accept undersized or overlapping geometry.
- checker: The head and bore checks allow geometry outside the stated axial envelope or 10 mm minimum bore. Keep numerical robustness tolerances from accepting a substantively noncompliant design.
- checker: the second source does not show the same rule applied
- attacker: The grader accepts bolt diameter pairs not offered in inventory; validate the selected stock pair.
- attacker: head_capture accepts an unusably thin head; add a substantive head-geometry requirement.
- attacker: pin_passage accepts a hole smaller than the specified pin; test nominal pin clearance.
- attacker: pin_passage rejects a valid noncylindrical clearance passage solely because it lacks an analytic cylindrical face; use a geometry-based clearance test.
- judge: The handout states zero friction credit, identifies both loaded shear planes, and warns that reduced threads are not bearing shank. These disclose much of the claimed deciding procedure. Rewrite the handout so the solver must obtain the deciding rule from NASA-STD-5020B.
- judge: The shear check accepts a radius of 3.26 mm, below the approximately 3.278 mm required by the stated load and allowable. Enforce the required capacity at both shear bands.
- judge: The grader accepts shank/thread diameter pairs absent from inventory, including an undersized bearing shank. Validate a listed, paired blank and its full-size grip.
- judge: The head check accepts an unusably thin disk. Specify and check a defensible head requirement rather than a token bearing intersection.
- judge: The pin check can accept a passage too small for the nominal 2 mm pin and reject a valid noncylindrical passage. Check whole-region nominal pin clearance by geometry, not cylindrical-face type.
- judge: Clarify whether a cotter passage is mandatory despite the available prevailing-torque nut, and whether one washer count must fit every tolerance extreme or installers may select counts.
- judge: The cited second source supports keeping threads out of bearing, not the claimed zero-friction ultimate-load rule. Provide corroboration for that rule or narrow the claim.
- judge: too easy, cause (a): a handout states the deciding rule or gives a ready value
- judge: a wrong answer is not a mistake a capable engineer would make

## Look at before uploading
- **NOT CONFIRMED: read the brief on the platform again; briefs change.**
- The deciding step: For the ultimate shear case determine the load path allowed by the standard, then choose a listed matched full-shank/reduced-thread blank and carry tolerance, runout, lead, and mechanical retention through the complete stack.
- The standard: NASA-STD-5020B Requirements for Threaded Fastening Systems in Spaceflight Hardware (B), 4.4.6: "a. [TFSR 13] Use of friction to react shear loads shall only be permissible for analysis at limit load (alignment, fatigue, and fracture) or yield load.". Open it and check.
- Before the first Run, confirm on the account used that Run does not submit for review. A standard account's screen says it does.
- Warning: verifier/grade.py mentions labels, face or edge counts, gold or a reference; check no valid design is failed for differing from yours
- Warning: reader: The inventory explicitly identifies both shear planes and warns against treating the reduced thread as bearing shank, revealing much of the deciding design idea.
- Warning: checker: The standard passage supplies no minimum head-bearing area or surrounding-metal volume; the grader’s 0.03 mm³ and 8 mm³ tests are implementation choices, not sourced design limits.
- Warning: judge: The relief groove deliberately placed through a loaded shear plane is less credible as a capable engineer’s mistake than the tolerance and runout mistakes.
- Warning: judge: Tighten geometric checks so their numerical allowances do not admit material outside the stated bore or axial envelope.

## Paste results back
Save the Verify or Run message unchanged to a file, then:
`zeericks1 task result cad-2-20261127-0004 --file FILE` and `zeericks1 task revise cad-2-20261127-0004`.
After editing any uploaded file: `zeericks1 task check cad-2-20261127-0004`.
