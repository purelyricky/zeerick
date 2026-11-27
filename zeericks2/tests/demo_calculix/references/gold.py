# Correct answer: the arm is clamped to a flexible mounting plate. Each of the 25 mounting studs on the root face
# acts as an axial spring of 20 kN/mm (data sheet), so the root can rotate. Static tip deflection and the first
# natural frequency come from CalculiX runs of this model; nothing is typed in.
import os
import subprocess

APP = os.environ.get("APP", "/app")
FEA = os.path.join(APP, "fea")
RIGID = False            # the flexible mount is the decision this task tests
K_STUD = 20000.0         # N/mm per stud, axial (mounting data sheet)
NX, NY, NZ, L, B, H = 40, 4, 4, 100.0, 10.0, 10.0


def nid(i, j, k):
    return 1 + i + (NX + 1) * (j + (NY + 1) * k)


def mesh():
    ls = ["*NODE"] + ["%d, %g, %g, %g" % (nid(i, j, k), L * i / NX, B * j / NY, H * k / NZ)
                      for k in range(NZ + 1) for j in range(NY + 1) for i in range(NX + 1)]
    ls.append("*ELEMENT, TYPE=C3D8I, ELSET=EALL")
    e = 1
    for k in range(NZ):
        for j in range(NY):
            for i in range(NX):
                n = [nid(i, j, k), nid(i + 1, j, k), nid(i + 1, j + 1, k), nid(i, j + 1, k),
                     nid(i, j, k + 1), nid(i + 1, j, k + 1), nid(i + 1, j + 1, k + 1), nid(i, j + 1, k + 1)]
                ls.append("%d, %s" % (e, ", ".join(map(str, n))))
                e += 1
    root = [nid(0, j, k) for j in range(NY + 1) for k in range(NZ + 1)]
    tip = [nid(NX, j, k) for j in range(NY + 1) for k in range(NZ + 1)]
    chunk = lambda s: [", ".join(map(str, s[i:i + 8])) for i in range(0, len(s), 8)]
    ls += ["*NSET, NSET=ROOT"] + chunk(root) + ["*NSET, NSET=TIP"] + chunk(tip)
    ls += ["*MATERIAL, NAME=STEEL", "*ELASTIC", "210000., 0.3", "*DENSITY", "7.85e-9",
           "*SOLID SECTION, ELSET=EALL, MATERIAL=STEEL"]
    if RIGID:
        ls += ["*BOUNDARY", "ROOT, 1, 3"]
    else:
        ls += ["*BOUNDARY", "ROOT, 2, 3", "*ELEMENT, TYPE=SPRING1, ELSET=STUDS"]
        ls += ["%d, %d" % (100000 + n, n) for n in root]
        ls += ["*SPRING, ELSET=STUDS", "1,", "%.1f" % K_STUD]  # the DOF line needs its comma
    return ls, tip


def run(name, step):
    ls, tip = mesh()
    with open(os.path.join(FEA, name + ".inp"), "w") as f:
        f.write("\n".join(ls + step(tip)) + "\n")
    subprocess.run(["ccx", "-i", name], cwd=FEA, check=True, capture_output=True)
    return open(os.path.join(FEA, name + ".dat")).read()


def static(tip):
    return ["*STEP", "*STATIC", "*CLOAD"] + ["%d, 3, %g" % (n, -100.0 / len(tip)) for n in tip] + \
           ["*NODE PRINT, NSET=TIP", "U", "*EL PRINT, ELSET=EALL", "S", "*END STEP"]


def modal(_tip):
    return ["*STEP", "*FREQUENCY", "3", "*END STEP"]


os.makedirs(FEA, exist_ok=True)
dat = run("static", static)
rows = []
take = False
for line in dat.splitlines():
    s = line.strip()
    if s.startswith("displacements"):
        take = True
        continue
    if take and s:
        try:
            rows.append([float(x) for x in s.split()])
        except ValueError:
            take = False
deflection = max(abs(r[3]) for r in rows)
dat = run("modal", modal)
freqs = []
for line in dat.split("E I G E N V A L U E   O U T P U T")[1].splitlines():
    f = line.split()
    if len(f) == 5 and f[0].isdigit():
        freqs.append(float(f[3]))  # columns: mode, eigenvalue, rad/time, cycles/time, imaginary
with open(os.path.join(APP, "answer.txt"), "w") as f:
    f.write("tip_deflection = %.5g mm\n" % deflection)
    f.write("first_frequency = %.5g Hz\n" % freqs[0])
    f.write("tip_stiffness = %.5g N/mm\n" % (100.0 / deflection))
print(open(os.path.join(APP, "answer.txt")).read())
