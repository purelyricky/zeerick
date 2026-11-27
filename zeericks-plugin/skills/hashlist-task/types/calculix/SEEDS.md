# CalculiX seeds

Check `zr ledger --type calculix`.

| # | Seed | The slip | Answered values | Read |
|---|---|---|---|---|
| 1 | Instrument bracket on a thin panel: first natural frequency must exceed a stated limit; the panel is not rigid | fixed base → frequency far too high | first frequency; deflection under 1 g | Steinberg, *Vibration Analysis for Electronic Equipment* (3rd ed.); Blevins, *Formulas for Dynamics, Acoustics and Vibration* |
| 2 | Shaft shoulder with a small fillet under bending: report the stress for a fatigue check | reports the corner value of a sharp model, or ignores the fillet in the STEP | peak stress at the fillet; stress concentration factor | Peterson's *Stress Concentration Factors* (Pilkey); Roark's *Formulas for Stress and Strain* |
| 3 | Pump skid beam with a motor running near the first mode | static analysis with the weight only | first frequency; dynamic amplitude | Den Hartog, *Mechanical Vibrations*; CalculiX *MODAL DYNAMIC / *STEADY STATE DYNAMICS docs |
| 4 | Pressure vessel nozzle: membrane plus bending stress linearised across the wall for the code limit | compares peak von Mises with the membrane limit | membrane stress; membrane plus bending | ASME VIII-2 Part 5 (paid; concept explained widely); EN 13445-3 Annex C |
| 5 | Thermal: heat sink on a board, conduction with a contact resistance from the data sheet | perfect contact | junction temperature; heat flow | Incropera, *Fundamentals of Heat and Mass Transfer*; CalculiX *HEAT TRANSFER, *GAP CONDUCTANCE |
| 6 | Bolted lap joint plate: bearing and net-section stress, with the bolt hole clearance and the load path through friction vs bearing | bonded plates (no contact) | plate peak stress away from the singular edge; joint slip load | VDI 2230 Part 1; Shigley ch. 8 |
| 7 | Buckling of a thin-walled strut with an initial imperfection given in the drawing tolerance | linear buckling eigenvalue only | buckling load factor; load at the stated imperfection | Timoshenko & Gere, *Theory of Elastic Stability*; CalculiX *BUCKLE |

## Sources
- CalculiX manual 2.23 (ccx_2.23.pdf at http://www.dhondt.de) and the CalculiX forum: https://calculix.discourse.group
- NAFEMS benchmarks (for verification of gold, never to copy as a task).
- Gmsh documentation and examples: https://gmsh.info
