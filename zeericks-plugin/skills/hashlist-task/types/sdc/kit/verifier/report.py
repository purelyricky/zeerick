# Grades the solver's SDC by what it does, not how it is written: OpenSTA reads the netlist with the candidate SDC and
# with the reference SDC, and every planned measurement must agree within tolerance:
#   clocks  - a clock on the planned source with the planned period (any name)
#   paths   - the worst slack of each planned path (setup or hold, on the netlist or a probe netlist) matches the
#             reference's within slack_tol_ns; a path the reference times and the candidate hides fails, and so does a
#             path the candidate times much tighter (over-constrained) or looser (unsafe)
#   unconstrained - no more unconstrained endpoints than allowed
# Writes /out/reward.json. A broken grader writes no file and exits non-zero.
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from reward import write_reward, zero  # noqa: E402

with open(os.path.join(HERE, "plan.json")) as f:
    PLAN = json.load(f)
NAMES = [c["name"] for c in PLAN["clocks"]] + [p["name"] for p in PLAN["paths"]] + ["no_unconstrained_endpoints"]


def sta_binary():
    for cand in (os.environ.get("STA_BIN"), shutil.which("sta"), "/OpenROAD-flow-scripts/tools/install/OpenROAD/bin/sta",
                 shutil.which("openroad")):
        if cand and os.path.isfile(cand):
            return cand
    sys.exit("grader error: no OpenSTA binary")


def query(sdc, netlist, paths):
    """Run sta_query.tcl. Returns (clocks, {path name: slack or None}, unconstrained count or None, sdc_error)."""
    with tempfile.TemporaryDirectory() as wd:
        pf = os.path.join(wd, "paths.tsv")
        with open(pf, "w") as f:
            for p in paths:
                f.write("\t".join([p["name"], p["from"], p["to"], p["delay"]]) + "\n")
        env = dict(os.environ, Q_LIBS=",".join(PLAN["liberty"]), Q_NETLIST=os.path.join(HERE, netlist), Q_TOP=PLAN["top"],
                   Q_SDC=sdc, Q_PATHS=pf)
        exe = sta_binary()
        args = [exe, "-no_init", "-exit", os.path.join(HERE, "sta_query.tcl")]
        try:
            p = subprocess.run(args, env=env, capture_output=True, text=True, timeout=600)
        except subprocess.TimeoutExpired:
            sys.exit("grader error: OpenSTA timed out")
    out = p.stdout + p.stderr
    if "CHECK_SETUP_BEGIN" not in out:
        sys.exit("grader error: OpenSTA did not finish:\n" + out[-1500:])
    clocks = []
    for m in re.finditer(r"^CLOCK (\S+) (\S+) (\S+) (\S+) ?(\S*)$", out, re.M):
        clocks.append({"name": m.group(1), "period": float(m.group(2)), "rise": float(m.group(3)), "fall": float(m.group(4)),
                       "sources": [s for s in m.group(5).split(",") if s]})
    slacks = {}
    for m in re.finditer(r"^PATH (\S+) (\S+)$", out, re.M):
        try:
            slacks[m.group(1)] = float(m.group(2))
        except ValueError:
            slacks[m.group(1)] = None
    seg = out.split("CHECK_SETUP_BEGIN", 1)[1].split("CHECK_SETUP_END", 1)[0]
    m = re.search(r"(\d+) unconstrained endpoints?", seg)
    unc = int(m.group(1)) if m else 0
    err = re.search(r"^SDC_ERROR (.*)$", out, re.M)
    return clocks, slacks, unc, (err.group(1) if err else None)


def by_netlist(paths):
    groups = {}
    for p in paths:
        groups.setdefault(p.get("netlist", PLAN["netlist"]), []).append(p)
    return groups


def measure(sdc):
    clocks, slacks, unc, err = [], {}, None, None
    for netlist, ps in by_netlist(PLAN["paths"]).items():
        c, s, u, e = query(sdc, netlist, ps)
        slacks.update(s)
        if netlist == PLAN["netlist"]:
            clocks, unc, err = c, u, e
    if not by_netlist(PLAN["paths"]).get(PLAN["netlist"]):
        clocks, _, unc, err = query(sdc, PLAN["netlist"], [])
    return clocks, slacks, unc, err


def main():
    ref = measure(os.path.join(HERE, PLAN["reference_sdc"]))
    if ref[3]:
        sys.exit("grader error: reference SDC does not read: " + ref[3])
    answer = PLAN["answer"]
    if not os.path.isfile(answer) or not open(answer, errors="replace").read().strip():
        zero(NAMES, "no_answer_file", "no SDC at %s" % answer)
        return
    clocks, slacks, unc, err = measure(answer)
    tol = PLAN.get("slack_tol_ns", 0.05)
    checks = []
    for c in PLAN["clocks"]:
        hit = [k for k in clocks if any(s.endswith(c["source"]) for s in k["sources"]) and abs(k["period"] - c["period_ns"]) <= c.get("tol_ns", 0.01)]
        on_src = [k for k in clocks if any(s.endswith(c["source"]) for s in k["sources"])]
        checks.append({"name": c["name"], "passed": bool(hit),
                       "detail": "clock on %s with period %s ns" % (c["source"], c["period_ns"]) if hit else
                       "clocks on %s: %s" % (c["source"], [(k["name"], k["period"]) for k in on_src] or "none")})
    for p in PLAN["paths"]:
        want, got = ref[1].get(p["name"]), slacks.get(p["name"])
        if want is None:
            ok = got is None or got >= -tol  # reference: not timed (false path); candidate may time it if it does not fail it
            detail = "reference does not time this path; candidate slack %s" % got
        elif got is None:
            ok, detail = False, "not timed by the candidate (reference slack %.3f ns): a path is hidden" % want
        else:
            ok = abs(got - want) <= p.get("tol_ns", tol)
            detail = "slack %.3f ns, reference %.3f ns, tolerance %.3f" % (got, want, p.get("tol_ns", tol))
        checks.append({"name": p["name"], "passed": ok, "detail": detail})
    allowed = max(PLAN.get("unconstrained_max", 0), ref[2] or 0)
    checks.append({"name": "no_unconstrained_endpoints", "passed": unc is not None and unc <= allowed,
                   "detail": "%s unconstrained endpoints (reference %s)" % (unc, ref[2])})
    write_reward(checks, "wrong_answer", flags=(["sdc_error: " + err[:200]] if err else []))


if __name__ == "__main__":
    main()
