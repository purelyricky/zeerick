# Grades /app/part.FCStd with grade.py (run under freecadcmd) and writes /out/reward.json.
# A grader that cannot run writes no file and exits non-zero.
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from reward import write_reward  # noqa: E402

ANSWER = "/app/part.FCStd"


def main():
    tmp = os.path.join(tempfile.gettempdir(), "grade-result.json")
    if os.path.exists(tmp):
        os.remove(tmp)
    env = dict(os.environ, GRADE_ANSWER=ANSWER, GRADE_RESULT=tmp)
    try:
        p = subprocess.run(["freecadcmd", os.path.join(HERE, "grade.py")], env=env, timeout=1500, capture_output=True, text=True)
    except (OSError, subprocess.TimeoutExpired) as e:
        sys.exit("grader error: %s" % e)
    if p.returncode != 0 or not os.path.isfile(tmp):
        sys.exit("grader error: exit %s\n%s\n%s" % (p.returncode, p.stdout[-1500:], p.stderr[-1500:]))
    with open(tmp) as f:
        g = json.load(f)
    os.remove(tmp)
    write_reward(g["checks"], g.get("category") or "wrong_answer")


if __name__ == "__main__":
    main()
