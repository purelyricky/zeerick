# Grades /app/part.FCStd with grade.py (beside this file) and writes /out/reward.json.
# A grader that cannot run writes no file and exits non-zero.
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ANSWER = "/app/part.FCStd"
OUT = "/out"


def reward_of(grade):
    checks = grade["checks"]
    total = sum(c["weight"] for c in checks)
    if total <= 0:
        raise ValueError("requirement weights must be positive")
    failed = [c["name"] for c in checks if not c["passed"]]
    reward = round(sum(c["weight"] for c in checks if c["passed"]) / total, 6)
    if failed and reward >= 1.0:
        reward = 0.999999
    return {
        "reward": reward,
        "strict_pass": not failed,
        "counters": {},
        "failure_category": grade.get("category") if failed else None,
        "flags": [],
        "info": {
            "checks": [c["name"] for c in checks],
            "failed": failed,
            "details": {c["name"]: c.get("detail", "") for c in checks},
        },
    }


def main():
    os.makedirs(OUT, exist_ok=True)
    result = os.path.join(OUT, "grade.json")
    if os.path.exists(result):
        os.remove(result)
    env = dict(os.environ, GRADE_ANSWER=ANSWER, GRADE_RESULT=result)
    try:
        p = subprocess.run(["freecadcmd", os.path.join(HERE, "grade.py")], env=env, timeout=840, capture_output=True, text=True)
    except (OSError, subprocess.TimeoutExpired) as e:
        sys.stderr.write("infrastructure error: could not run the grader: %s\n" % e)
        sys.exit(3)
    if p.returncode != 0 or not os.path.isfile(result):
        sys.stderr.write("infrastructure error: grader exited %s\n%s\n%s\n" % (p.returncode, p.stdout[-1500:], p.stderr[-1500:]))
        sys.exit(3)
    with open(result) as f:
        doc = reward_of(json.load(f))
    os.remove(result)
    tmp = os.path.join(OUT, "reward.json.tmp")
    with open(tmp, "w") as f:
        json.dump(doc, f, indent=2, sort_keys=True)
    os.replace(tmp, os.path.join(OUT, "reward.json"))


if __name__ == "__main__":
    main()
