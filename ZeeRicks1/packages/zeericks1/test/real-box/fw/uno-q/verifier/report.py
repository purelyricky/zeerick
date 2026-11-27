# Grades the serial text of one run and writes /out/reward.json. Only read_serial() knows where the text is.
# A grader that cannot run writes no file and exits non-zero.
import json
import os
import re


def read_serial():
    """The serial text of one run, or None if there is none."""
    if not os.path.isfile("/app/serial.log"):
        return None
    with open("/app/serial.log", errors="replace") as f:
        text = f.read()
    return text if text.strip() else None


# check name -> weight.
CHECKS = {
    "count_reaches_three": 1,
}


def evaluate(text):
    """Return {name: (passed, detail)}. Check ranges, never exact values; tie them to what the hardware did."""
    seen = [int(n) for n in re.findall(r"^COUNT (\d+)", text, re.M)]
    return {"count_reaches_three": (max(seen, default=0) >= 3, "highest count %s" % max(seen, default=None))}


def main():
    if not CHECKS:
        raise SystemExit("CHECKS is empty: broken grader")
    text = read_serial()
    results = {n: (False, "no serial output") for n in CHECKS} if text is None else evaluate(text)
    failed = [n for n in CHECKS if not results[n][0]]
    reward = round(sum(w for n, w in CHECKS.items() if n not in failed) / sum(CHECKS.values()), 6)
    doc = {
        "reward": reward, "strict_pass": not failed, "counters": {},
        "failure_category": None if not failed else ("no_submission" if text is None else "wrong_answer"),
        "flags": [], "info": {"checks": list(CHECKS), "failed": failed, "details": {n: results[n][1] for n in CHECKS}},
    }
    os.makedirs("/out", exist_ok=True)
    with open("/out/reward.json.tmp", "w") as f:
        json.dump(doc, f, indent=2, sort_keys=True)
    os.replace("/out/reward.json.tmp", "/out/reward.json")


if __name__ == "__main__":
    main()
