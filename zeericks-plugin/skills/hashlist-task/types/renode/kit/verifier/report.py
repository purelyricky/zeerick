# Builds the solver's Zephyr project and runs it on Renode against the hidden scenarios in scenarios/.
# Writes /out/reward.json. A broken grader (not the firmware) writes no file and exits non-zero.
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import runner  # noqa: E402
from reward import write_reward, zero  # noqa: E402

with open(os.path.join(HERE, "board.json")) as f:
    BOARD = json.load(f)  # {"board": "nucleo_f767zi", "project": "/app/project", "build_timeout_s": 900}
PROJECT = BOARD.get("project", "/app/project")
SCEN = runner.load_scenarios(os.path.join(HERE, "scenarios"))
NAMES = [c["name"] for s in SCEN for c in s["checks"]]
# Only these files cross from the answer into the build: the solver may not change the build rules or the board.
COPY_IN = BOARD.get("copy_in", ["src", "prj.conf", "app.overlay", "CMakeLists.txt", "Kconfig", "boards"])


def build():
    """Copy the allowed files to a fresh folder and build with west. Returns (elf, log) or (None, log)."""
    if not os.path.isdir(PROJECT):
        return None, "no project at %s" % PROJECT
    work = tempfile.mkdtemp(prefix="grade-")
    src = os.path.join(work, "app")
    os.makedirs(src)
    for item in COPY_IN:
        p = os.path.join(PROJECT, item)
        if os.path.isdir(p):
            shutil.copytree(p, os.path.join(src, item), symlinks=False)
        elif os.path.isfile(p):
            shutil.copy2(p, os.path.join(src, item))
    for item, text in BOARD.get("locked_files", {}).items():  # files the task fixes, written after the answer's
        with open(os.path.join(src, item), "w") as f:
            f.write(text)
    bdir = os.path.join(work, "build")
    cmd = ["west", "build", "-b", BOARD["board"], "-d", bdir, src, "-p", "always"]
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=BOARD.get("build_timeout_s", 900),
                           cwd=os.environ.get("ZEPHYR_BASE", "/"))
    except subprocess.TimeoutExpired:
        return None, "build timed out"
    elf = os.path.join(bdir, "zephyr", "zephyr.elf")
    return (elf if p.returncode == 0 and os.path.isfile(elf) else None), (p.stdout + p.stderr)[-1500:]


def main():
    if not SCEN or not NAMES:
        sys.exit("grader error: no scenarios")
    elf, log = build()
    if elf is None:
        zero(NAMES, "build_failed", "did not build: " + log[-300:])
        return
    bdir = os.path.dirname(os.path.dirname(elf))
    checks = []
    for s in SCEN:
        try:
            pieces = runner.run_scenario(bdir, s, BOARD["board"])
        except runner.HarnessError as e:
            sys.exit("grader error in scenario %s: %s" % (s["name"], e))
        checks += runner.evaluate(s, pieces, elf)
    write_reward(checks, "tests_failed")


if __name__ == "__main__":
    main()
