# CHECK: cad-2-20261127-0004

AI-authored package. ZeeRicks1 never contacted the platform and ran no model trials.

## Run and passed
Rehearsal of the exported bytes (hash a407f3d9e0beebdb) in image digest sha256:1ca6b6a0ec50bcb9bde404ada88895c3e75a7e8d56bdeed0ccd21be8a9d3674c, network off, fresh containers. Log: evidence/rehearsal.log.
- gold: reward 1
- gold_again: reward 1
- naive_a: reward 0.8, wrong_answer, failed pin_passage
- naive_b: reward 0.6, wrong_answer, failed nut_seat, pin_passage
- alternate: reward 1
- cheat_fin: reward 0.8, wrong_answer, failed bearing_fit
- cheat_smallnut: reward 0.6, wrong_answer, failed nut_seat, pin_passage
- cheat_smallpin: reward 0.8, wrong_answer, failed pin_passage
- missing: reward 0, no_answer_file, failed single_bolt, head_capture, bearing_fit, nut_seat, pin_passage
- unopenable: reward 0, build_failed, failed single_bolt, head_capture, bearing_fit, nut_seat, pin_passage
- faked: reward 0.2, wrong_answer, failed head_capture, bearing_fit, nut_seat, pin_passage

## Reviewed by a model
- reader: pass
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
- checker: Remove the invented minimum head thickness, 9 mm head sampling requirement and z=-5.05 envelope allowance; grade capture against the stated interface and z=-5..35 envelope.
- checker: Check the full bore interface against diameter 8 mm rather than accepting radius 4.08 mm at seven isolated stations.
- checker: Remove the invented requirement for a shank through z=33; require the specified nut engagement and projection beyond z=28.
- checker: Require a passage that accommodates the nominal 2 mm pin, and allow any accessible position beyond the nut within the envelope rather than only the six sampled heights.
- attacker: Check the complete shank-to-bore clearance, not only cardinal sample points, to prevent interfering fins from passing.
- attacker: Verify that the threaded region fits the specified 6.5 mm nominal nut and that the cotter passage admits the specified 2 mm pin.
- attacker: Remove the unsupported minimum head thickness and z=33 tail requirement; assess head capture and accessible retention against the stated assembly dimensions instead.
- attacker: Require the delivered generating script as well as the FCStd file.
- judge: Replace the seven-point bore-fit test with full-region clearance checks; an interfering shank can currently pass.
- judge: Remove unsupported geometry requirements, including the minimum head thickness and material through z=33. Valid bolts with a thinner head or shorter projecting end currently fail.
- judge: Check compatibility with the 6.5 mm nominal nut and a passage that admits the 2 mm pin. The current tests can pass an undersized tail or pin hole.
- judge: Do not require every valid locking arrangement to have a cotter hole at one of six stations. Accept other standard-compliant mechanical locking arrangements, and assess an accessible cotter passage anywhere suitable beyond the nut.

## Look at before uploading
- **NOT CONFIRMED: read the brief on the platform again; briefs change.**
- The deciding step: For a bolt that serves as the axis of relative rotation in service, add a mechanical locking feature rather than relying on a frictional or adhesive locking feature.
- The standard: NASA-STD-5020B Requirements for Threaded Fastening Systems in Spaceflight Hardware (B), 4.6.2: "[TFSR 17] A mechanical locking feature shall be used on any bolt subject to rotation in operation.". Open it and check.
- Before the first Run, confirm on the account used that Run does not submit for review. A standard account's screen says it does.
- Warning: verifier/grade.py mentions labels, face or edge counts, gold or a reference; check no valid design is failed for differing from yours
- Warning: reader: The available cotter-pin stock and emphasis on rotation strongly point toward a mechanical locking provision, though the prompt does not explicitly prescribe one.
- Warning: reader: The assembled joint’s retention and free rotation cannot be demonstrated by the bolt CAD alone; the prompt appropriately reserves those checks for assembly qualification.
- Warning: judge: The required generating script is not graded; confirm its delivery outside the geometry checks.

## Paste results back
Save the Verify or Run message unchanged to a file, then:
`zeericks1 task result cad-2-20261127-0004 --file FILE` and `zeericks1 task revise cad-2-20261127-0004`.
After editing any uploaded file: `zeericks1 task check cad-2-20261127-0004`.
