# Writes the platform's /out/reward.json from a list of checks. Copy this file into verifier/ beside report.py.
# A check is a dict: {"name": str, "passed": bool, "weight": number (default 1), "detail": str}.
import json
import os

OUT = os.environ.get("ZR_OUT", "/out")


def write_reward(checks, category_if_failed="wrong_answer", flags=None, counters=None):
    """Weighted share of passed checks. failure_category is None on a full pass."""
    if not checks:
        raise SystemExit("grader error: no checks")
    total = float(sum(c.get("weight", 1) for c in checks))
    if total <= 0:
        raise SystemExit("grader error: weights must be positive")
    failed = [c["name"] for c in checks if not c["passed"]]
    reward = round(sum(c.get("weight", 1) for c in checks if c["passed"]) / total, 6)
    if failed and reward >= 1.0:
        reward = 0.999999
    doc = {
        "reward": reward,
        "strict_pass": not failed,
        "counters": counters or {},
        "failure_category": None if not failed else category_if_failed,
        "flags": flags or [],
        "info": {
            "checks": [c["name"] for c in checks],
            "failed": failed,
            "details": {c["name"]: str(c.get("detail", ""))[:500] for c in checks},
        },
    }
    os.makedirs(OUT, exist_ok=True)
    tmp = os.path.join(OUT, "reward.json.tmp")
    with open(tmp, "w") as f:
        json.dump(doc, f, indent=2, sort_keys=True)
    os.replace(tmp, os.path.join(OUT, "reward.json"))
    return doc


def zero(names, category, detail):
    """Every check failed for one reason (no answer, unreadable answer, build failed)."""
    return write_reward([{"name": n, "passed": False, "detail": detail} for n in names], category)
