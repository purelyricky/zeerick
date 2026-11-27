# Grades the serial text of one run on the bench and writes /out/reward.json.
# Only read_serial() knows where the text comes from. How the bench hands it over has not been confirmed, so
# read_serial() looks in every plausible place and reports which one it used in info.details.serial_source:
# the first Verify result answers the question. Once confirmed, keep only that source.
import glob
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from reward import write_reward  # noqa: E402

# Candidate sources, in order. ZR_SERIAL_FILE is only for local tests with made-up transcripts.
CANDIDATE_FILES = ["/app/serial.log", "/app/serial.txt", "/out/serial.log", "/tmp/serial.log", "/logs/serial.log",
                   "/app/output.txt", "/tests/serial.log"]
CANDIDATE_ENV = ["SERIAL_LOG", "SERIAL_OUTPUT", "SERIAL_FILE", "DOP_SERIAL", "BENCH_SERIAL"]


def read_serial():
    """(text, source) of one run's serial output, or (None, what was looked at)."""
    if os.environ.get("ZR_SERIAL_FILE"):
        p = os.environ["ZR_SERIAL_FILE"]
        return _read(p), "ZR_SERIAL_FILE"
    for name in CANDIDATE_ENV:
        v = os.environ.get(name)
        if v and os.path.isfile(v):
            return _read(v), "env %s=%s" % (name, v)
        if v and len(v) > 40:
            return v, "env %s (text)" % name
    for p in CANDIDATE_FILES + sorted(glob.glob("/app/*.log")) + sorted(glob.glob("/out/*.log")):
        if os.path.isfile(p) and os.path.getsize(p) > 0:
            return _read(p), "file %s" % p
    if sys.stdin is not None and not sys.stdin.isatty():
        import select
        text = ""
        try:
            # never block: a bench that leaves stdin open must not hang the grader
            if select.select([sys.stdin], [], [], 2.0)[0]:
                text = sys.stdin.read(4 * 1024 * 1024)
        except (OSError, ValueError):
            text = ""
        if text.strip():
            return text, "stdin"
    seen = {
        "env": sorted(k for k in os.environ if re.search(r"SERIAL|UART|LOG|BENCH|DOP|OUT", k)),
        "app": sorted(os.listdir("/app"))[:40] if os.path.isdir("/app") else [],
        "out": sorted(os.listdir("/out"))[:40] if os.path.isdir("/out") else [],
        "cwd": os.getcwd(), "argv": sys.argv[1:],
    }
    return None, "NOT FOUND; looked at %s" % seen


def _read(p):
    with open(p, errors="replace") as f:
        return f.read()


def last_boot(text, marker):
    """Text after the LAST start marker the firmware prints at boot. Lines from before a reset are ignored."""
    i = text.rfind(marker)
    return text[i:] if i >= 0 else ""


# --- the checks -------------------------------------------------------------------------------------------------
# One entry per check: name -> weight. Each check_<name>(text) returns (passed, detail).
# Grade what the hardware did (values that depend on something measured on the chip, carried across a reset, or a
# hidden input typed in), with ranges and margins. Never "printed OK".
START = "<FILL start marker the firmware prints first, e.g. BOOT v1>"
CHECKS = {
    # "samples_in_range": 2,
}


def evaluate(text):
    out = []
    for name, weight in CHECKS.items():
        try:
            ok, detail = globals()["check_" + name](text)
        except Exception as e:  # a transcript a check cannot parse fails that check only
            ok, detail = False, "could not read: %s: %s" % (type(e).__name__, e)
        out.append({"name": name, "weight": weight, "passed": bool(ok), "detail": detail})
    return out


def main():
    if not CHECKS:
        sys.exit("grader error: CHECKS is empty")
    text, source = read_serial()
    if text is None or not text.strip():
        checks = [{"name": n, "weight": w, "passed": False, "detail": "no serial text"} for n, w in CHECKS.items()]
        checks.append({"name": "serial_source", "weight": 0.0001, "passed": False, "detail": source})
        write_reward(checks, "no_submission")
        return
    run = last_boot(text, START)
    checks = evaluate(run) if run else [{"name": n, "weight": w, "passed": False, "detail": "start marker never printed"} for n, w in CHECKS.items()]
    doc = write_reward(checks, "wrong_answer")
    # where the text came from, for the author (not a check)
    doc["info"]["details"]["serial_source"] = source
    import json
    with open(os.path.join(os.environ.get("ZR_OUT", "/out"), "reward.json"), "w") as f:
        json.dump(doc, f, indent=2, sort_keys=True)


if __name__ == "__main__":
    main()
