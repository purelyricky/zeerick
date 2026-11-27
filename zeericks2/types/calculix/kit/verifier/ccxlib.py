# Reading CalculiX results and the solver's answer file. Plain Python (numpy not needed).
import math
import os
import re
import shutil
import subprocess
import tempfile

# Unit conversion to SI. The solver may use any consistent unit system; the answer line states the unit.
UNITS = {
    "pa": 1.0, "kpa": 1e3, "mpa": 1e6, "gpa": 1e9, "n/mm2": 1e6, "n/mm^2": 1e6, "n/m2": 1.0, "psi": 6894.757, "ksi": 6894.757e3,
    "m": 1.0, "mm": 1e-3, "cm": 1e-2, "um": 1e-6, "in": 0.0254, "inch": 0.0254,
    "n": 1.0, "kn": 1e3, "mn": 1e6, "lbf": 4.448222, "kgf": 9.80665,
    "hz": 1.0, "khz": 1e3, "rad/s": 1 / (2 * math.pi),
    "n*m": 1.0, "nm": 1.0, "n.m": 1.0, "n*mm": 1e-3, "nmm": 1e-3, "kn*m": 1e3,
    "k": 1.0, "degc": 1.0, "c": 1.0, "rad": 1.0, "s": 1.0,
    "-": 1.0, "": 1.0, "%": 0.01,
}


def unit_factor(u):
    """SI factor of a unit string, including compounds such as N/mm, kN*m, N/mm^2, lbf/in, rad/s. None if unknown."""
    u = u.strip().lower().replace("²", "^2").replace("³", "^3").replace("·", "*")
    if u in UNITS:
        return UNITS[u]
    if "/" in u:
        num, _, den = u.partition("/")
        a, b = unit_factor(num), unit_factor(den)
        return None if a is None or b in (None, 0) else a / b
    if "*" in u:
        out = 1.0
        for part in u.split("*"):
            f = unit_factor(part)
            if f is None:
                return None
            out *= f
        return out
    m = re.match(r"^([a-z]+)\^?([23])$", u)
    if m and m.group(1) in UNITS:
        return UNITS[m.group(1)] ** int(m.group(2))
    return None


LINE = re.compile(r"^\s*([A-Za-z0-9_.\-]+)\s*[=:]\s*([-+]?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)\s*([^\s#;]*)")


def read_answer(path):
    """{label: value in SI} from lines like 'max_stress = 212.4 MPa'. Unknown units are reported, not guessed."""
    out, bad = {}, {}
    if not os.path.isfile(path):
        return None, {}
    with open(path, errors="replace") as f:
        for line in f:
            m = LINE.match(line)
            if not m:
                continue
            label, value, unit = m.group(1).lower(), float(m.group(2)), m.group(3)
            f = unit_factor(unit)
            if f is not None:
                out[label] = value * f
            else:
                bad[label] = unit
    return out, bad


def run_deck(inp, timeout=900):
    """Run one deck in a scratch copy of its folder. Returns (ok, dat_text, log tail)."""
    src = os.path.dirname(os.path.abspath(inp))
    job = os.path.splitext(os.path.basename(inp))[0]
    with tempfile.TemporaryDirectory() as wd:
        for f in os.listdir(src):
            p = os.path.join(src, f)
            if os.path.isfile(p) and os.path.getsize(p) < 200 * 1024 * 1024 and not f.endswith((".frd", ".dat", ".sta", ".cvg")):
                shutil.copy2(p, wd)
        env = dict(os.environ, OMP_NUM_THREADS=os.environ.get("OMP_NUM_THREADS", "2"))
        try:
            p = subprocess.run(["ccx", "-i", job], cwd=wd, capture_output=True, text=True, timeout=timeout, env=env)
        except subprocess.TimeoutExpired:
            return False, "", "timed out"
        log = p.stdout + p.stderr
        dat = os.path.join(wd, job + ".dat")
        text = open(dat, errors="replace").read() if os.path.isfile(dat) else ""
        ok = p.returncode == 0 and "Job finished" in log and "*ERROR" not in log
        return ok, text, log[-800:]


def _blocks(dat, head):
    """Numeric rows under every block whose title starts with `head` (e.g. 'displacements', 'stresses', 'forces')."""
    rows, take = [], False
    for line in dat.splitlines():
        s = line.strip()
        if not s:
            continue
        if re.match(r"^[a-z]", s):
            take = s.startswith(head)
            continue
        if take:
            try:
                rows.append([float(x) for x in s.split()])
            except ValueError:
                take = False
    return rows


def max_displacement(dat):
    """Largest nodal displacement magnitude from *NODE PRINT U."""
    rows = _blocks(dat, "displacements")
    return max((math.sqrt(r[1] ** 2 + r[2] ** 2 + r[3] ** 2) for r in rows if len(r) >= 4), default=None)


def max_component(dat, head, col):
    rows = _blocks(dat, head)
    return max((abs(r[col]) for r in rows if len(r) > col), default=None)


def max_mises(dat):
    """Largest von Mises stress at integration points from *EL PRINT S."""
    best = None
    for r in _blocks(dat, "stresses"):
        if len(r) < 8:
            continue
        sx, sy, sz, txy, txz, tyz = r[2:8]
        vm = math.sqrt(0.5 * ((sx - sy) ** 2 + (sy - sz) ** 2 + (sz - sx) ** 2) + 3 * (txy ** 2 + txz ** 2 + tyz ** 2))
        best = vm if best is None else max(best, vm)
    return best


def reaction_total(dat, comp=None):
    """Sum of nodal reaction forces from *NODE PRINT RF: magnitude, or one component (0, 1, 2)."""
    rows = [r for r in _blocks(dat, "forces") if len(r) >= 4]
    if not rows:
        return None
    s = [sum(r[i + 1] for r in rows) for i in range(3)]
    return abs(s[comp]) if comp is not None else math.sqrt(sum(x * x for x in s))


def frequencies(dat):
    """Natural frequencies (cycles/time) from a *FREQUENCY step, in mode order."""
    out, take = [], False
    for line in dat.splitlines():
        if "E I G E N V A L U E   O U T P U T" in line:
            take = True
            continue
        if take:
            f = line.split()
            if len(f) == 5 and f[0].isdigit():
                out.append(float(f[3]))  # columns: mode, eigenvalue, rad/time, cycles/time, imaginary part
            elif out and not f:
                continue
            elif out and f and not f[0].isdigit() and "MODE" not in line and "(" not in line:
                take = False
    return out


def deck_keywords(inp):
    """Upper-case keyword lines of a deck and its *INCLUDE files (set-up checks: steps, boundaries, materials)."""
    out = []
    base = os.path.dirname(os.path.abspath(inp))
    seen = set()

    def walk(p):
        if p in seen or not os.path.isfile(p):
            return
        seen.add(p)
        with open(p, errors="replace") as f:
            for line in f:
                if line.startswith("*") and not line.startswith("**"):
                    out.append(line.strip().upper())
                    m = re.match(r"\*INCLUDE\s*,\s*INPUT\s*=\s*(.+)", line.strip(), re.I)
                    if m:
                        walk(os.path.join(base, m.group(1).strip().strip('"')))
    walk(inp)
    return out
