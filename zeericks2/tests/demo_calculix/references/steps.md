# Idea
A sensor arm's deflection and first mode must be found as installed on a compliant stud plate; treating the root as clamped overstates stiffness by about 85 % and the first mode by about 47 %.

# Requirements
| # | Requirement (where the solver reads it) | Check name (plan.json) | Wrong analysis that fails it |
|---|---|---|---|
| 1 | tip deflection under 100 N as installed (prompt, mounting data sheet) | tip_deflection, tip_deflection_from_deck | naive_rigid, naive_typed |
| 2 | first natural frequency as installed | first_frequency, first_frequency_from_deck | naive_rigid, naive_typed |
| 3 | tip stiffness | tip_stiffness | naive_rigid |
| 4 | the decks in /app/fea run | decks_run | (empty answer) |

Steps (one per line, pasted on screen 5.1):
1. Model the arm with bending-accurate solid elements and the stated steel properties.
2. Represent each mounting stud as an axial spring of 20 kN/mm on the root face, with the root face held in y and z.
3. Apply 100 N at the free end and read the tip deflection; tip stiffness is load over deflection.
4. Run a frequency step on the same model and report the first natural frequency.

# Hand calculation
- Clamped Euler-Bernoulli beam: delta = F L^3 / (3 E I), I = b h^3 / 12 = 833.3 mm^4: delta = 100 * 1e6 / (3 * 210000 * 833.3) = 0.1905 mm.
- Root rotation: K_theta = sum k z'^2 over 25 studs = 20000 * 5 * (25 + 6.25 + 0 + 6.25 + 25) = 6.25e6 N mm/rad; delta_rot = F L^2 / K_theta = 0.160 mm.
- Total 0.3505 mm (FE 0.3531 mm; the difference is shear deformation). Stiffness 100 / 0.353 = 283 N/mm.
- First mode, clamped: f = (1.875^2 / 2 pi) sqrt(E I / (rho A L^4)) = 835 Hz (FE 834 Hz). With the root on K_theta, the Euler-Bernoulli frequency equation 1 + cos cosh + (bL)(EI/(K_theta L))(cos sinh - sin cosh) = 0 gives 571 Hz (FE 568 Hz; references/beliefs.py).

# Mesh study
| Value | 20x2x2 C3D8I | 40x4x4 C3D8I | 80x8x8 C3D8I | Change medium to fine | Accepted range |
|---|---|---|---|---|---|
| tip deflection (mm) | see HANDOFF | 0.3531 | see HANDOFF | | 0.338 - 0.368 |
| first frequency (Hz) | | 567.9 | | | 545 - 592 |
