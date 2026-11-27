# CAD seeds: requirements visible in one static part, from public standards

Each seed is a starting point, not a task. Open the source and quote the clause exactly before relying on any number: the figures below are what to look for, not values to copy. "Free" = downloadable at no cost. Check `zr ledger --type cad` first; anything there is taken.

| # | Seed (the decision a strong solver gets wrong) | Source | Free | Derived values the grader can check |
|---|---|---|---|---|
| 1 | Bolted plate or clip: hole size from the bolt and hole type, minimum edge distance (depends on hole type and edge condition), spacing, and maximum edge distance tied to plate thickness | AISC 360-22 §J3 (Tables J3.3, J3.4; J3.3–J3.5) — https://www.aisc.org/publications/steel-standards/ | yes (AISC posts 360 free) | hole diameter, edge distance per edge, pitch, max edge distance |
| 2 | Weld access hole in a beam web: length and height set by material thickness with absolute minimums, corner radius, edge sloped/curved for rolled shapes | AISC 360-22 §J1.6 with AWS D1.1 (access-hole clause); AISC Steel Interchange answers discuss it | 360 yes, D1.1 no | access-hole length, height, radius; quote the 360-22 text, values differ between editions |
| 3 | Threaded insert or tapped boss in a softer material: engagement length so the internal thread does not strip first, boss wall and edge distance, locking feature | NASA-STD-5020B (2021, revalidated 2025) — https://standards.nasa.gov/standard/nasa/nasa-std-5020 ; FED-STD-H28 thread data | yes | engagement depth, boss diameter, tapped depth vs bolt reach |
| 4 | Point-of-operation guard for a press: opening width allowed depends on distance from the hazard, so a guard with openings at several depths has several limits | 29 CFR 1910.217(c), Table O-10 — https://www.ecfr.gov/current/title-29/subtitle-B/chapter-XVII/part-1910/subpart-O | yes | max slot width at each depth, guard extent |
| 5 | Insulating barrier: creepage along a surface vs clearance through air; grooves narrower than a minimum width (set by pollution degree) do not count, so a rib or groove must be wide enough to add creepage | IEC 60664-1 Ed 3.1 (2025) clause on creepage (paid; preview pages on webstore.ansi.org); TI app note SLUP419 on creepage | partly | creepage path length, groove width, rib height, air clearance |
| 6 | Flight-control cable fairlead or guard: cable direction change limit at fairleads, pulley plane alignment, close-fitting guards, extra guard when wrap exceeds 90° | 14 CFR 27.685 / 29.685 (eCFR); AC 43.13-1B ch. 7 (faa.gov) | yes | guard band, guard gap to groove, fairlead hole size and angle. **Pulley keeper is in the ledger: use a different part (fairlead block, rub strip)** |
| 7 | Rod end / turnbuckle thread engagement: inspection (witness) hole must be covered by the engaged thread, giving a minimum engagement position in a static part | AC 43.13-1B ch. 7 (turnbuckles, rod ends) | yes | inspection hole position, minimum engaged length, locknut seat |
| 8 | Positional tolerance with fixed vs floating fasteners: clearance hole size from position tolerance and fastener size; projected tolerance zone for a stud | ASME Y14.5-2018 Appendix (fixed/floating fastener formula) — paid; widely explained in vendor GD&T notes | no | hole diameter, counterbore depth for the projected zone |
| 9 | Lifting lug or padeye: edge distance beyond the hole, net width, cheek plates, pin hole clearance | ASME BTH-1-2023 §3-3.3 (paid); DNV-ST-0378 (free download from dnv.com) | DNV yes | outer radius, plate thickness, hole diameter |
| 10 | Maintenance access opening sized for a gloved hand holding a tool, with the reach depth | MIL-STD-1472H, access openings tables — https://quicksearch.dla.mil (free) | yes | opening width, height, depth to the fastener |
| 11 | Threaded fastener locking: secondary locking where preload loss is not analysed; safety-wire hole geometry, cotter pin hole position past the nut | NASA-STD-5020B §4.4 (locking); ECSS-E-HB-32-23A (free from ecss.nl) | yes | hole positions, protrusion beyond nut |
| 12 | Machine guarding against reaching over: guard height and horizontal distance to a hazard of given height | ISO 13857 (paid); OSHA 1910 Subpart O general guarding | partly | guard height, horizontal distance |

## Where to look for more (to learn how parts really fail, not to copy)
- Free government standards: https://standards.nasa.gov , https://quicksearch.dla.mil (MIL-STD, MIL-HDBK), https://www.ecfr.gov (14 CFR airworthiness, 29 CFR guarding), https://ecss.nl (space handbooks).
- FAA Advisory Circulars (AC 43.13-1B, AC 20-xx): https://www.faa.gov/regulations_policies/advisory_circulars
- AISC Steel Interchange archive (real questions engineers got wrong): https://www.aisc.org/modernsteel/steel-interchange/
- NTSB and FAA service difficulty reports for real hardware failures.
- The operator's books in `workspace/` (Roloff/Matek, Shigley...) for calculation chains.

## Taken or excluded
See BRIEF.md (accepted examples) and `zr ledger --type cad`. Already used by us: pulley keeper (both versions), flight-link and linkage pivot bolts (NASA-STD-5020B grip, washers, locking), hinge spring arm torque factors (NASA-STD-5017B Eq. 4-1), lug with protoflight and thermal factors (NASA-STD-5001B 4.2). Seed 6 and 11 overlap these: pick a different part and decision set.
