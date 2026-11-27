#!/usr/bin/env python3
"""zr: the deterministic half of ZeeRicks2. Standard library only, no model calls.

The agent (Claude Code, OpenCode or Codex, unmodified) authors the task. This tool does the parts
that need no judgement and must not cost tokens:

  zr types                         list task types
  zr new <type> [--board B]        scaffold tasks/<id>/ from the type's kit, print what to read
  zr check <id>                    free lint: required files, giveaways, forbidden words, STEP geometry,
                                   naive count, report.py contract, type rules. Short output.
  zr selftest <id>                 run verifier/report.py on the made-up fixtures in meta/fixtures/
                                   (plain Python, no image, no model). Only for types that allow it.
  zr rehearse <id>                 OPTIONAL: gold and naives through the grader in the real image (docker).
                                   Costs no model tokens. Run it at most twice per task.
  zr beliefs <id>                  model each wrong belief: which checks its design fails; checks nobody fails;
                                   valid variants; limits that never bind (references/beliefs.py)
  zr result <id> --model M --scores 1,0.82,...   record a platform Run; says whether the bar is met
  zr bundle <id>                   Renode: zip the starter project/ into task/project.zip
  zr pack <id> [--force]           submit/<id>/: one folder per builder screen, READ-ME, and a zip
  zr revise <id> --review FILE|-   snapshot the current version, store the platform review, print a
                                   revision checklist
  zr import <old-submit-dir> [--type T]  bring a ZeeRicks1 submit folder in as a task (for revising)
  zr ledger [--type T]             ideas already used (never repeat them)
  zr lesson <type> "text"          append a lesson learned from an online result
  zr status                        one line per task

Exit codes: 0 ok, 1 check failures, 2 usage or missing input.
"""
from __future__ import annotations

import argparse
import datetime as _dt
import json
import os
import py_compile
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # the skill: code, kits, docs (read-only)
TYPES = os.path.join(SKILL, "types")
# The workspace: tasks, packed output, idea ledger, lessons. ZR_HOME, else the current folder.
ROOT = os.path.abspath(os.environ.get("ZR_HOME") or os.getcwd())
TASKS = os.path.join(ROOT, "tasks")
SUBMIT = os.path.join(ROOT, "submit")
LEDGER = os.path.join(ROOT, "ledger", "ideas.jsonl")
LESSONS = os.path.join(ROOT, "lessons")


def ensure_workspace():
    """First use in a folder: seed the ledger and lessons from the skill (what the platform has already taught)."""
    seed = os.path.join(SKILL, "seed")
    if not os.path.isfile(LEDGER) and os.path.isfile(os.path.join(seed, "ideas.jsonl")):
        os.makedirs(os.path.dirname(LEDGER), exist_ok=True)
        shutil.copy(os.path.join(seed, "ideas.jsonl"), LEDGER)
    if not os.path.isdir(LESSONS) and os.path.isdir(os.path.join(seed, "lessons")):
        shutil.copytree(os.path.join(seed, "lessons"), LESSONS)


# Words that must never appear in an uploaded file (they tie the task to this tooling or claim authorship).
FORBIDDEN = [
    r"zee\s*ricks?", r"\bclaude\b", r"anthropic", r"opencode", r"\bcodex\b", r"\btasker\b", r"\brehears",
    r"TICKET\.md", r"IDEA\.md", r"HANDOFF\.md", r"\bzr (check|pack|new|selftest|rehearse)\b",
    r"written by (an? )?(ai|llm|language model)", r"i (made|wrote) this (task )?(myself|without ai)",
]
# In the prompt and handouts only: words that leak the grading or the method.
PROMPT_LEAKS = [r"\bgrader\b", r"\bgraded\b", r"\bnaive\b", r"\bgold\b", r"\bscor(e|ed|ing)\b", r"\bchecks? (whether|that|if)\b",
                r"\bhint\b", r"\btrap\b", r"\bcommon mistake"]
TEXT_EXT = {".md", ".txt", ".csv", ".json", ".c", ".h", ".cpp", ".ino", ".py", ".conf", ".overlay", ".sdc", ".v", ".sv",
            ".tcl", ".inp", ".sh", ".yaml", ".yml", ".cmake", ".lib", ".geo", ".log", ".dts", ".dtsi", ".resc", ".repl"}
UPLOADED = ["title.txt", "agent", "task", "hooks", "references", "verifier"]


# ----------------------------------------------------------------------------------------- helpers

def die(msg: str, code: int = 2):
    print(f"zr: {msg}", file=sys.stderr)
    sys.exit(code)


def load_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, NotADirectoryError):
        return default


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
        f.write("\n")
    os.replace(tmp, path)


def read(path) -> str:
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            return f.read()
    except (FileNotFoundError, IsADirectoryError):
        return ""


def type_ids():
    return sorted(d for d in os.listdir(TYPES) if not d.startswith("_") and os.path.isfile(os.path.join(TYPES, d, "type.json")))


def load_type(tid: str) -> dict:
    t = load_json(os.path.join(TYPES, tid, "type.json"))
    if t is None:
        die(f"unknown type {tid!r}; types: {', '.join(type_ids())}")
    t["dir"] = os.path.join(TYPES, tid)
    return t


def task_dir(tid_or_path: str) -> str:
    p = tid_or_path if os.path.isdir(tid_or_path) else os.path.join(TASKS, tid_or_path)
    if not os.path.isdir(p):
        die(f"no task {tid_or_path!r} (looked in {TASKS})")
    return os.path.abspath(p)


def state_of(tdir) -> dict:
    s = load_json(os.path.join(tdir, "meta", "state.json"))
    if s is None:
        die(f"{tdir} has no meta/state.json; was it made with zr new or zr import?")
    return s


def files_under(base, rel=""):
    out = []
    top = os.path.join(base, rel)
    if not os.path.exists(top):
        return out
    if os.path.isfile(top):
        return [rel]
    for dp, dn, fn in os.walk(top):
        dn[:] = [d for d in dn if d not in ("__pycache__", ".git")]
        for f in fn:
            out.append(os.path.relpath(os.path.join(dp, f), base).replace(os.sep, "/"))
    return sorted(out)


def uploaded_files(tdir):
    out = []
    for u in UPLOADED:
        out += files_under(tdir, u)
    return out


def is_text(path):
    return os.path.splitext(path)[1].lower() in TEXT_EXT or os.path.basename(path) in ("Dockerfile", "CMakeLists.txt", "Kconfig")


NUM = re.compile(r"(?<![\w.])[-+]?\d+(?:[.,]\d+)?(?:[eE][-+]?\d+)?")


def numbers_in(text):
    out = []
    for m in NUM.finditer(text):
        try:
            out.append((float(m.group().replace(",", ".")), m.start()))
        except ValueError:
            pass
    return out


def step_geometry(path):
    """Counts of solid-defining entities in a STEP file. A header with no solid is the 'empty pulley' defect."""
    text = read(path)
    if not text.lstrip().startswith("ISO-10303-21"):
        return {"ok": False, "why": "not an ISO-10303-21 file"}
    solids = len(re.findall(r"=\s*(MANIFOLD_SOLID_BREP|BREP_WITH_VOIDS|FACETED_BREP)\s*\(", text))
    faces = len(re.findall(r"=\s*(ADVANCED_FACE|FACE_SURFACE)\s*\(", text))
    shells = len(re.findall(r"=\s*(SHELL_BASED_SURFACE_MODEL)\s*\(", text))
    pts = [tuple(float(v) for v in m.groups()) for m in
           re.finditer(r"CARTESIAN_POINT\s*\(\s*'[^']*'\s*,\s*\(\s*([-\d.Ee+]+)\s*,\s*([-\d.Ee+]+)\s*,\s*([-\d.Ee+]+)\s*\)", text)]
    box = None
    if pts:
        box = [round(max(p[i] for p in pts) - min(p[i] for p in pts), 3) for i in range(3)]
    ok = (solids + shells) > 0 and faces >= 4
    return {"ok": ok, "solids": solids, "faces": faces, "surface_models": shells, "extent": box,
            "why": "" if ok else f"{solids} solids, {faces} faces: no real geometry"}


# ----------------------------------------------------------------------------------------- commands

def cmd_types(_a):
    for tid in type_ids():
        t = load_type(tid)
        print(f"{tid:10s} ${t.get('pay', '?'):<4} {t['title']}")


def next_id(tid):
    os.makedirs(TASKS, exist_ok=True)
    n = 1 + sum(1 for d in os.listdir(TASKS) if d.startswith(tid + "-"))
    return f"{tid}-{n:03d}-{_dt.datetime.now():%Y%m%d}"


def cmd_new(a):
    t = load_type(a.type)
    boards = t.get("boards")
    if boards and not a.board:
        die(f"type {a.type} needs --board, one of: {', '.join(boards)}")
    if a.board and boards and a.board not in boards:
        die(f"unknown board {a.board!r}; boards: {', '.join(boards)}")
    tid = a.id or next_id(a.type if not a.board else f"{a.type}-{a.board}")
    tdir = os.path.join(TASKS, tid)
    if os.path.exists(tdir):
        die(f"{tdir} exists")
    shutil.copytree(os.path.join(t["dir"], "kit"), tdir)
    for d in ("agent", "task", "references", "verifier", "meta"):
        os.makedirs(os.path.join(tdir, d), exist_ok=True)
    if a.board and os.path.isdir(os.path.join(t["dir"], "boards", a.board, "kit")):
        shutil.copytree(os.path.join(t["dir"], "boards", a.board, "kit"), tdir, dirs_exist_ok=True)
    state = {"id": tid, "type": a.type, "board": a.board, "version": 1, "created": _dt.datetime.now().isoformat(timespec="seconds"),
             "label": "AI-authored", "reviews": []}
    save_json(os.path.join(tdir, "meta", "state.json"), state)
    reads = [p for p in (
        os.path.join(SKILL, "reference", "RULES.md"), os.path.join(SKILL, "reference", "METHOD.md"), os.path.join(t["dir"], "BRIEF.md"), os.path.join(t["dir"], "PLAYBOOK.md"),
        os.path.join(t["dir"], "SEEDS.md"), os.path.join(LESSONS, f"{a.type}.md"))
        if os.path.isfile(p)]
    if a.board:
        bp = os.path.join(t["dir"], "boards", a.board, "BOARD.md")
        if os.path.isfile(bp):
            reads.append(bp)
    print(f"created tasks/{tid}")
    print("read, in order: " + ", ".join(reads))
    used = [e for e in ledger_entries() if e.get("type") == a.type]
    print(f"ideas already used for {a.type}: {len(used)} (zr ledger --type {a.type})")


# ---- check

class Report:
    def __init__(self):
        self.fails, self.warns, self.notes = [], [], []

    def fail(self, m):
        self.fails.append(m)

    def warn(self, m):
        self.warns.append(m)

    def note(self, m):
        self.notes.append(m)

    def print(self, quiet=False):
        for m in self.fails:
            print("FAIL " + m)
        for m in self.warns:
            print("WARN " + m)
        if not quiet:
            for m in self.notes:
                print("note " + m)
        print(f"{len(self.fails)} fail, {len(self.warns)} warn")


def check_task(tdir, quiet=False) -> Report:
    st = state_of(tdir)
    t = load_type(st["type"])
    r = Report()
    up = uploaded_files(tdir)

    # required files
    for req in t.get("required", []):
        if req.endswith("/"):
            if not files_under(tdir, req.rstrip("/")):
                r.fail(f"{req} is empty")
        elif not os.path.isfile(os.path.join(tdir, req)) or not read(os.path.join(tdir, req)).strip():
            r.fail(f"missing or empty: {req}")

    # TODO markers left from the kit (uploaded files and the notes)
    for f in up + ["IDEA.md", "HANDOFF.md", "meta/derived.json"]:
        if is_text(f) and re.search(r"\bTODO\b|NotImplementedError|<FILL|EXAMPLE-REPLACE", read(os.path.join(tdir, f))):
            r.fail(f"{f}: still has TODO / NotImplementedError / <FILL> / EXAMPLE-REPLACE from the kit")

    # wrong answers
    naives = sorted(f for f in files_under(tdir, "references") if re.match(r"references/naive_[a-z0-9]+\.", f))
    lo, hi = t.get("naive_min", 2), t.get("naive_max")
    if len(naives) < lo:
        r.fail(f"{len(naives)} wrong answers (references/naive_*), need at least {lo}")
    if hi is not None and len(naives) > hi:
        r.fail(f"{len(naives)} wrong answers, the brief allows at most {hi}")
    for f in naives:
        first = read(os.path.join(tdir, f)).lstrip().splitlines()[:1]
        if not first or not re.match(r"^(#|//|/\*|--|;|\*)", first[0]):
            r.fail(f"{f}: first line must be a comment naming its one mistake")

    # python compiles
    for f in up:
        if f.endswith(".py"):
            try:
                py_compile.compile(os.path.join(tdir, f), doraise=True, cfile=os.path.join(tempfile.gettempdir(), "zr_pyc"))
            except py_compile.PyCompileError as e:
                r.fail(f"{f}: does not compile: {str(e).splitlines()[-1][:200]}")

    # report.py contract
    rp = read(os.path.join(tdir, "verifier", "report.py"))
    if rp:
        for needle in ("/out", "reward.json", "strict_pass", "failure_category"):
            if needle not in rp and not any(needle in read(os.path.join(tdir, f)) for f in files_under(tdir, "verifier") if f.endswith(".py")):
                r.fail(f"verifier never mentions {needle!r}: /out/reward.json must carry reward, strict_pass, failure_category, info.checks, info.failed")

    # forbidden words in anything uploaded
    for f in up:
        if not is_text(f):
            continue
        text = read(os.path.join(tdir, f))
        for pat in FORBIDDEN:
            m = re.search(pat, text, re.I)
            if m:
                r.fail(f"{f}: contains {m.group()!r} (no tooling names or authorship claims in uploaded files)")
                break

    # the prompt and the handouts: leaks
    public = ["agent/PROMPT.md", "agent/CONTEXT.md"] + [f for f in up if f.startswith("task/") and is_text(f)]
    for f in public:
        text = read(os.path.join(tdir, f))
        for pat in PROMPT_LEAKS:
            m = re.search(pat, text, re.I)
            if m:
                r.warn(f"{f}: {m.group()!r} talks about grading or the method; the solver reads this")
                break
    prompt = read(os.path.join(tdir, "agent", "PROMPT.md"))
    words = len(prompt.split())
    if prompt and words > t.get("prompt_words_max", 600):
        r.warn(f"PROMPT.md has {words} words; a work request is usually under {t.get('prompt_words_max', 600)}. Move data to handouts")

    # giveaways: values the solver must derive must not be printed in public text
    derived = load_json(os.path.join(tdir, "meta", "derived.json"))
    if derived is None:
        r.fail("meta/derived.json missing: list every value the solver must work out (name, value, unit, tol). zr checks none is printed in the prompt or handouts")
    else:
        if len(derived) < t.get("derived_min", 3):
            r.fail(f"meta/derived.json lists {len(derived)} derived values; a task with fewer than {t.get('derived_min', 3)} independent derived values is usually solved every run")
        corpus = [(f, read(os.path.join(tdir, f))) for f in public if f.endswith((".md", ".txt", ".csv", ".json"))]
        for d in derived:
            try:
                v = float(d["value"])
            except (KeyError, TypeError, ValueError):
                r.fail(f"meta/derived.json: entry without a numeric value: {d}")
                continue
            tol = float(d.get("tol", max(abs(v) * 0.005, 1e-9)))
            for f, text in corpus:
                for x, pos in numbers_in(text):
                    if abs(x - v) <= tol:
                        ctx = text[max(0, pos - 40):pos + 25].replace("\n", " ")
                        msg = f"giveaway: {d.get('name', '?')} = {v} appears in {f}: ...{ctx}..."
                        (r.warn if (abs(v) < 10 and float(v).is_integer()) or d.get("weak") else r.fail)(msg)
                        break

    # handout files
    allowed = set(t.get("allowed_ext", []))
    for f in files_under(tdir, "task"):
        ext = os.path.splitext(f)[1].lower()
        if ext in set(t.get("forbidden_ext", [])):
            r.fail(f"{f}: {ext} is not allowed in handouts")
        elif allowed and ext not in allowed:
            r.warn(f"{f}: {ext} is not a usual handout type for this brief")
        if t.get("flat_task_dir") and f.count("/") > 1:
            r.fail(f"{f}: handouts must sit directly in task/, no sub-folders")
        if ext in (".step", ".stp"):
            g = step_geometry(os.path.join(tdir, f))
            if not g["ok"]:
                r.fail(f"{f}: {g['why']}. Export a real solid (the platform sent a task back for exactly this)")
            else:
                r.note(f"{f}: {g['solids']} solid(s), {g['faces']} faces, extent {g['extent']}")

    # size
    total = sum(os.path.getsize(os.path.join(tdir, f)) for f in up)
    if total > 45 * 1024 * 1024:
        r.fail(f"uploaded files total {total / 1e6:.1f} MB; folders over 50 MB are not sent")

    # steps.md: the four parts
    steps = read(os.path.join(tdir, "references", "steps.md"))
    for part in t.get("steps_sections", []):
        alts = part.split("|")
        if not any(re.search(r"^#+\s*" + re.escape(x), steps, re.I | re.M) for x in alts):
            r.fail(f"references/steps.md has no '{alts[0]}' section")
    checks = verifier_check_names(tdir)
    if checks and steps:
        missing = [c for c in checks if c not in steps]
        if missing:
            r.warn(f"check names not in steps.md requirements table: {', '.join(missing[:8])}")
    if checks:
        r.note(f"verifier checks: {', '.join(checks)}")
        if len(checks) < t.get("checks_min", 4):
            r.warn(f"only {len(checks)} checks; spread comes from several independent checks")

    # the beliefs model, if there is one: every check must be failed by some wrong answer, every naive file modelled
    bj = load_json(os.path.join(tdir, "meta", "beliefs.json"))
    if bj:
        nobody = [c for c in bj["checks"] if not any(c in n["failed"] for n in bj["naives"].values())]
        if nobody:
            r.warn(f"checks no wrong belief fails (meta/beliefs.json): {', '.join(nobody)}")
        if checks:
            extra = [c for c in checks if c not in bj["checks"] and c not in ("single_solid", "decks_run", "no_unconstrained_endpoints")]
            if extra:
                r.warn(f"verifier checks not in the beliefs model: {', '.join(extra)}")
        for f in naives:
            stem = os.path.splitext(os.path.basename(f))[0]
            if stem not in bj["naives"]:
                r.warn(f"{f} is not a belief in references/beliefs.py: its failing checks are unpredicted")
    elif t.get("beliefs_expected"):
        r.warn("no meta/beliefs.json: run zr beliefs to prove each wrong answer loses a check (the method behind the tasks that met the bar)")

    # handoff
    if not read(os.path.join(tdir, "HANDOFF.md")).strip():
        r.fail("HANDOFF.md missing: the human who revises this needs the idea, the trap, the dependency map, safe edits, what is unproven")

    # IDEA.md
    idea = read(os.path.join(tdir, "IDEA.md"))
    if not re.search(r"^Idea:", idea, re.M):
        r.fail("IDEA.md needs a line starting 'Idea:' (one sentence; it goes in the ledger)")

    # type-specific
    fn = TYPE_CHECKS.get(st["type"])
    if fn:
        fn(tdir, st, t, r)
    return r


def verifier_check_names(tdir):
    """Check names the verifier declares: a CHECKS dict/list, REQUIREMENTS entries, or scenario JSON 'name's."""
    names = []
    for f in files_under(tdir, "verifier"):
        text = read(os.path.join(tdir, f))
        if f.endswith(".py"):
            m = re.search(r"^CHECKS\s*=\s*([\[{].*?^[\]}])", text, re.M | re.S)
            if m:
                names += re.findall(r"""^\s*["']([a-z0-9_]+)["']\s*[:,]""", m.group(1), re.M)
            names += re.findall(r"""["']name["']\s*:\s*["']([a-z0-9_]+)["']""", text)
        elif f.endswith("plan.json"):
            try:
                pl = json.loads(text)
            except json.JSONDecodeError:
                continue
            if "answers" in pl:  # CalculiX
                names.append("decks_run")
                for x in pl["answers"]:
                    names.append(x["name"])
                    if x.get("deck_result"):
                        names.append(x["name"] + "_from_deck")
                names += [x["name"] for x in pl.get("setup", [])]
            if "paths" in pl:  # SDC
                names += [x["name"] for x in pl.get("clocks", [])] + [x["name"] for x in pl["paths"]] + ["no_unconstrained_endpoints"]
        elif f.endswith(".json") and "scenario" in f:
            try:
                sc = json.loads(text)
                names += [c["name"] for c in sc.get("checks", []) if "name" in c]
            except (json.JSONDecodeError, AttributeError, TypeError):
                pass
    seen = []
    for n in names:
        if n not in seen:
            seen.append(n)
    return seen


# ---- type-specific checks

def tc_cad(tdir, st, t, r):
    gold = read(os.path.join(tdir, "references", "gold.py"))
    for name in ("part.FCStd", "scene.FCStd", "rules.json"):
        if gold and name not in gold:
            r.fail(f"gold.py never writes {name}: the grader build runs gold.py with no handouts and needs part, scene and rules")
    if gold and re.search(r"/app/data/task|/app/files", gold):
        r.fail("gold.py reads a handout; the grader image runs it with no handouts. Build every shape from numbers in the file")
    for f in files_under(tdir, "verifier"):
        text = read(os.path.join(tdir, f))
        if re.search(r"\bexec\s*\(|runpy|import\s+part\b|part\.py['\"]\s*\)", text):
            r.fail(f"{f}: may execute the solver's part.py; never run the answer's code")
    if not any(f.lower().endswith((".step", ".stp")) for f in files_under(tdir, "task")):
        r.warn("no STEP handout: a CAD task usually fits a part to real mating geometry")


def tc_renode(tdir, st, t, r):
    zips = [f for f in files_under(tdir, "task") if f.endswith(".zip")]
    if not zips:
        r.fail("task/ has no project .zip (the brief hands the project over as a zip)")
    for z in zips:
        try:
            with zipfile.ZipFile(os.path.join(tdir, z)) as zf:
                names = zf.namelist()
            if not any(n.endswith("CMakeLists.txt") for n in names) or not any(n.endswith("prj.conf") for n in names):
                r.fail(f"{z}: needs CMakeLists.txt and prj.conf")
        except zipfile.BadZipFile:
            r.fail(f"{z}: not a readable zip")
    setup = read(os.path.join(tdir, "hooks", "setup.sh"))
    if not re.search(r"unzip|python3 -m zipfile|bsdtar", setup):
        r.fail("hooks/setup.sh must unpack the project zip into /app/<project>")
    scen = [f for f in files_under(tdir, "verifier") if re.search(r"scenarios?/.*\.json$", f)]
    if len(scen) < 3:
        r.fail(f"{len(scen)} hidden scenarios in verifier/scenarios/; use at least 3 with different hidden inputs")
    total_s = 0.0
    for f in scen:
        try:
            sc = json.loads(read(os.path.join(tdir, f)))
        except json.JSONDecodeError as e:
            r.fail(f"{f}: bad JSON: {e}")
            continue
        total_s += float(sc.get("duration_s", 0))
        if not sc.get("checks"):
            r.fail(f"{f}: no checks")
        for c in sc.get("checks", []):
            if c.get("type") in ("uart_match", "no_uart_match", "uart_value") and not c.get("hidden_input"):
                r.fail(f"{f}: console check {c.get('name')} has no hidden_input; printed text may only count for values that depend on an input the solver cannot see")
            if c.get("type") == "no_uart_match" and not any(x.get("type") in ("uart_match", "uart_value") for x in sc["checks"]):
                r.fail(f"{f}: no_uart_match passes on silence; pair it with a check that something was printed")
    if total_s > 120:
        r.warn(f"hidden scenarios total {total_s:.0f} simulated seconds; Renode may run slower than real time, keep the grade well under the timeout")
    visible = [f for f in files_under(tdir, "task") if f.endswith(".json") and "scenario" in f]
    for v in visible:
        vt = read(os.path.join(tdir, v))
        for h in scen:
            if vt.strip() and vt.strip() == read(os.path.join(tdir, h)).strip():
                r.fail(f"hidden scenario {h} is identical to visible {v}: a solver can tune to it")


def tc_board(tdir, st, t, r):
    rp = read(os.path.join(tdir, "verifier", "report.py"))
    if rp and "def read_serial" not in rp:
        r.fail("verifier/report.py must keep reading the serial text in one function read_serial() (its source is unconfirmed)")
    if not st.get("board"):
        r.fail("meta/state.json has no board")
    if st.get("serial_source_confirmed") is not True:
        r.warn("serial source not confirmed on the platform: the first Verify must show where read_serial() found the text (info.details.serial_source)")
    fx = load_json(os.path.join(tdir, "meta", "fixtures.json"))
    if not fx:
        r.fail("meta/fixtures.json missing: made-up transcripts with the reward each must get (gold 1.0, each naive < 1.0, a printed-the-expected-text fake < 1.0, stale pre-reset lines)")
    hand = [f for f in files_under(tdir, "references") if f.startswith("references/gold") or f.startswith("references/naive_")]
    for f in hand:
        if not re.search(r"/app/[A-Za-z0-9_]+", read(os.path.join(tdir, f))):
            r.warn(f"{f}: does not seem to create the answer folder under /app")


def tc_sdc(tdir, st, t, r):
    ref = files_under(tdir, "references")
    if not any(f.endswith(".sdc") and "alt" in f for f in ref) or sum(1 for f in ref if f.endswith(".sdc") and "alt" in f) < 2:
        r.fail("need 2 differently written correct SDCs: references/alt_1.sdc, references/alt_2.sdc")
    names = " ".join(ref)
    if "empty" not in names or "prose" not in names:
        r.fail("need wrong answers that are an empty file and a prose file (references/naive_empty.*, references/naive_prose.*)")
    if not any(f.endswith("plan.json") for f in files_under(tdir, "verifier")):
        r.fail("verifier/plan.json missing (what the grader measures: clocks, exceptions, probe paths)")
    probes = [f for f in files_under(tdir, "verifier") if "probe" in f and f.endswith(".v")]
    if len(probes) < 1:
        r.fail("no probe netlists in verifier/ (a constraint that hides a real path must be caught)")
    if not any(f.endswith(".v") for f in files_under(tdir, "task")):
        r.fail("no netlist (.v) in task/")
    if any(re.search(r"-datapath_only", read(os.path.join(tdir, f))) for f in ref + files_under(tdir, "task") if f.endswith(".sdc")):
        r.fail("-datapath_only is not supported by OpenSTA; do not use it")


def tc_calculix(tdir, st, t, r):
    prompt = read(os.path.join(tdir, "agent", "PROMPT.md")) + read(os.path.join(tdir, "agent", "CONTEXT.md"))
    if "/app/answer.txt" not in prompt:
        r.fail("the prompt or CONTEXT must say what /app/answer.txt holds (one labelled line per result)")
    if "/app/fea" not in prompt:
        r.fail("the prompt or CONTEXT must ask for the input decks under /app/fea/")
    steps = read(os.path.join(tdir, "references", "steps.md"))
    if not re.search(r"mesh", steps, re.I) or not re.search(r"hand", steps, re.I):
        r.fail("steps.md needs the hand calculation and the three-mesh study for every reference value")
    if not files_under(tdir, "references/decks") and not any(f.endswith(".inp") for f in files_under(tdir, "references")):
        r.warn("no reference .inp decks under references/ (gold.py should write them, but keep a copy for the human reviser)")


TYPE_CHECKS = {"cad": tc_cad, "renode": tc_renode, "board": tc_board, "sdc": tc_sdc, "calculix": tc_calculix}


def cmd_check(a):
    tdir = task_dir(a.task)
    r = check_task(tdir, quiet=a.quiet)
    r.print(quiet=a.quiet)
    sys.exit(1 if r.fails else 0)


# ---- selftest: report.py against made-up fixtures (no image, no model)

def cmd_selftest(a):
    tdir = task_dir(a.task)
    st = state_of(tdir)
    t = load_type(st["type"])
    if not t.get("selftest"):
        die(f"type {st['type']} has no plain-Python selftest; use zr rehearse")
    fx = load_json(os.path.join(tdir, "meta", "fixtures.json")) or []
    if not fx:
        die("meta/fixtures.json is empty")
    bad = 0
    for item in fx:
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "out")
            os.makedirs(out)
            env = dict(os.environ, ZR_SERIAL_FILE=os.path.join(tdir, "meta", "fixtures", item["file"]), ZR_OUT=out)
            p = subprocess.run([sys.executable, os.path.join(tdir, "verifier", "report.py")], env=env, capture_output=True, text=True, timeout=120)
            rw = load_json(os.path.join(out, "reward.json"))
            if rw is None:
                print(f"FAIL {item['file']}: no reward.json (exit {p.returncode}) {p.stderr[-300:]}")
                bad += 1
                continue
            lo, hi = item.get("reward", [0, 1]) if isinstance(item.get("reward"), list) else (item["reward"], item["reward"])
            ok = lo - 1e-9 <= rw["reward"] <= hi + 1e-9
            want_failed = set(item.get("failed", [])) if "failed" in item else None
            if want_failed is not None and set(rw["info"]["failed"]) != want_failed:
                ok = False
            print(f"{'ok  ' if ok else 'FAIL'} {item['file']}: reward {rw['reward']} (want {lo}..{hi}) failed={rw['info']['failed']}")
            bad += not ok
    sys.exit(1 if bad else 0)


# ---- rehearse: optional, docker, no model

def docker(*args, timeout=1800):
    return subprocess.run(["docker", *args], capture_output=True, text=True, timeout=timeout)


def cmd_rehearse(a):
    tdir = task_dir(a.task)
    st = state_of(tdir)
    t = load_type(st["type"])
    rh = t.get("rehearse")
    if not rh:
        die(f"type {st['type']} has no rehearsal recipe")
    image = t["image"] if not st.get("board") else t["boards"][st["board"]]["image"]
    if shutil.which("docker") is None or docker("image", "inspect", image).returncode != 0:
        die(f"image {image} not present locally (docker pull it once); rehearsal is optional, the platform's Verify is the real test")
    refs = ["gold.py"] + sorted(os.path.basename(f) for f in files_under(tdir, "references") if re.match(r"references/naive_[a-z0-9]+\.py$", f))
    results = {}
    work = tempfile.mkdtemp(prefix="zr-rehearse-")
    for ref in refs:
        if ref == "gold.py" and not os.path.isfile(os.path.join(tdir, "references", ref)):
            continue
        res = rehearse_one(tdir, t, st, image, rh, ref, work)
        results[ref] = res
        print(f"{ref:20s} {res}")
    bj = load_json(os.path.join(tdir, "meta", "beliefs.json"))
    if bj:
        for ref, res in results.items():
            want = bj["naives"].get(os.path.splitext(ref)[0], {}).get("failed")
            if want is not None and res.get("failed") is not None and set(want) != set(res["failed"]):
                print(f"NOTE {ref}: grader failed {res['failed']}, beliefs model predicted {want}: find out which is right before changing either")
    save_json(os.path.join(tdir, "meta", "rehearsal.json"), {"when": _dt.datetime.now().isoformat(timespec="seconds"), "image": image, "results": results})
    if rh.get("build_only"):
        bad = any(v.get("stage") == "solve" for v in results.values())
        print("build-only rehearsal: every answer " + ("did NOT build" if bad else "built") + "; behaviour is tested on the bench")
        sys.exit(1 if bad else 0)
    gold = results.get("gold.py", {})
    bad = gold.get("reward") != 1.0 or any((v.get("reward") is None or v.get("reward", 1) >= 1.0) for k, v in results.items() if k != "gold.py")
    sys.exit(1 if bad else 0)


def rehearse_one(tdir, t, st, image, rh, ref, work):
    """One answer: solve container (handouts, setup hook, reference script), then grade container (verifier at /tests)."""
    name = f"zr-{os.getpid()}-{re.sub(r'[^a-z0-9]', '', ref.lower())}"
    ans = os.path.join(work, name)
    os.makedirs(ans, exist_ok=True)
    mounts = ["-v", f"{tdir}:/src:ro", "-v", f"{ans}:/answer"]
    solve = (
        "set -e; mkdir -p /app/data/task /app/files; cp -r /src/task/. /app/data/task/ 2>/dev/null || true; "
        "cp -r /src/task/. /app/files/ 2>/dev/null || true; cd /app; "
        "[ -f /src/hooks/setup.sh ] && bash /src/hooks/setup.sh; "
        f"{rh['solve'].format(ref='/src/references/' + ref)}; "
        + " ; ".join(f"cp -r {p.rstrip('/')} /answer/ 2>/dev/null || true" for p in t["answer_paths"]))
    p = docker("run", "--rm", "--network", "none", *mounts, "--entrypoint", "bash", image, "-lc", solve, timeout=rh.get("solve_timeout_s", 1800))
    if p.returncode != 0:
        return {"reward": None, "stage": "solve", "exit": p.returncode, "tail": (p.stdout + p.stderr)[-400:]}
    if rh.get("build_only"):
        return {"stage": "built"}
    grade = (
        "set -e; mkdir -p /tests /out /app; cp -r /src/verifier/. /tests/; cp /src/references/gold.py /tests/gold.py 2>/dev/null || true; "
        + (rh.get("grader_build", "") + "; " if rh.get("grader_build") else "")
        + " ; ".join(f"cp -r /answer/{os.path.basename(p.rstrip('/'))} {os.path.dirname(p.rstrip('/'))}/ 2>/dev/null || true" for p in t["answer_paths"])
        + f"; cd /app; {rh['grade']}; cat /out/reward.json")
    g = docker("run", "--rm", "--network", "none", *mounts, "--entrypoint", "bash", image, "-lc", grade, timeout=rh.get("grade_timeout_s", 1800))
    m = re.search(r"\{[\s\S]*\}\s*$", g.stdout)
    if not m:
        return {"reward": None, "stage": "grade", "exit": g.returncode, "tail": (g.stdout + g.stderr)[-400:]}
    try:
        rw = json.loads(m.group())
    except json.JSONDecodeError:
        return {"reward": None, "stage": "grade", "tail": g.stdout[-400:]}
    return {"reward": rw.get("reward"), "failed": rw.get("info", {}).get("failed")}



# ---- beliefs: does each intended mistake really cost a check? (plain Python, before any grader exists)

BELIEF_DRIVER = r"""
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("beliefs", sys.argv[1])
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
data = m.DATA
def run(b):
    d = m.design(b, data)
    return d, {k: bool(v) for k, v in m.checks(d, data).items()}
gold_d, gold_c = run(m.TRUTH)
out = {"gold": {"design": gold_d, "failed": [k for k, v in gold_c.items() if not v]}, "checks": list(gold_c), "naives": {}, "variants": []}
for name, wrong in m.WRONG.items():
    b = dict(m.TRUTH); b.update({k: v for k, v in wrong.items() if k != "why"})
    d, c = run(b)
    out["naives"][name] = {"why": wrong.get("why", ""), "design": d, "failed": [k for k, v in c.items() if not v]}
for v in getattr(m, "VARIANTS", []):
    d = dict(gold_d); d.update(v)
    c = {k: bool(x) for k, x in m.checks(d, data).items()}
    out["variants"].append({"overrides": v, "failed": [k for k, x in c.items() if not x]})
space = getattr(m, "space", None)
if space:
    only, n, feasible = {k: 0 for k in out["checks"]}, 0, 0
    for d in space(data):
        n += 1
        f = [k for k, x in m.checks(d, data).items() if not x]
        feasible += not f
        if len(f) == 1:
            only[f[0]] += 1
    out["space"] = {"sampled": n, "feasible": feasible, "excluded_only_by": only}
print(json.dumps(out, default=str))
"""


def cmd_beliefs(a):
    tdir = task_dir(a.task)
    path = os.path.join(tdir, "references", "beliefs.py")
    if not os.path.isfile(path):
        die("no references/beliefs.py (copy the kit's template: DATA, TRUTH, WRONG, design(), checks(), VARIANTS, space())")
    p = subprocess.run([sys.executable, "-c", BELIEF_DRIVER, path], capture_output=True, text=True, timeout=600, cwd=tdir)
    if p.returncode != 0:
        die("beliefs.py failed:\n" + p.stderr[-2000:], 1)
    res = json.loads(p.stdout.strip().splitlines()[-1])
    save_json(os.path.join(tdir, "meta", "beliefs.json"), res)
    bad = 0
    print(f"gold: {'passes every check' if not res['gold']['failed'] else 'FAILS ' + ', '.join(res['gold']['failed'])}")
    bad += bool(res["gold"]["failed"])
    used = {c: [] for c in res["checks"]}
    for name, n in res["naives"].items():
        for c in n["failed"]:
            used[c].append(name)
        flag = "FAIL (passes everything: not a wrong answer)" if not n["failed"] else ("WARN fails more than half the checks" if len(n["failed"]) > len(res["checks"]) / 2 else "ok")
        bad += not n["failed"]
        print(f"{name:14s} {flag:6s} fails {', '.join(n['failed']) or '-'}   ({n['why'][:80]})")
    for c, who in used.items():
        if not who:
            print(f"WARN check {c} is failed by no wrong belief: either add the mistake that breaks it or drop the check")
    for v in res["variants"]:
        if v["failed"]:
            print(f"FAIL valid variant {v['overrides']} fails {', '.join(v['failed'])}: the rule is stricter than the requirement")
            bad += 1
    if "space" in res:
        sp = res["space"]
        print(f"design space: {sp['sampled']} sampled, {sp['feasible']} feasible")
        for c, k in sp["excluded_only_by"].items():
            print(f"  {c:22s} excludes {k} designs nothing else excludes" + ("   WARN never binds alone" if k == 0 else ""))
        if sp["feasible"] == 0:
            print("FAIL no design satisfies every rule: change the data")
            bad += 1
    print("saved meta/beliefs.json (zr check compares the verifier's checks with it)")
    sys.exit(1 if bad else 0)


# ---- result: what the platform's Verify / Run said

def cmd_result(a):
    tdir = task_dir(a.task)
    st = state_of(tdir)
    path = os.path.join(tdir, "meta", "results.json")
    res = load_json(path, [])
    scores = [float(x) for x in re.split(r"[,\s]+", a.scores.strip()) if x]
    failed = [f.split(",") if f else [] for f in a.failed.split(";")] if a.failed else []
    res.append({"version": st["version"], "model": a.model, "scores": scores, "failed_checks": failed,
                "when": _dt.date.today().isoformat(), "note": a.note or ""})
    save_json(path, res)
    cur = [r for r in res if r["version"] == st["version"]]
    full = {r["model"]: sum(1 for s in r["scores"] if s >= 0.9999) for r in cur}
    runs = {r["model"]: len(r["scores"]) for r in cur}
    kimi = next((m for m in full if "kimi" in m.lower()), None)
    summary = ", ".join(f"{m} {full[m]}/{runs[m]} full" for m in full)
    verdict = []
    if kimi:
        verdict.append("difficulty bar met (Kimi <= 2 of 5 full)" if full[kimi] <= 2 * runs[kimi] / 5 else "TOO EASY for the bar (Kimi passes more than 2 of 5)")
    verdict.append("some run passes fully" if any(full.values()) else "NO run passes fully: the bar also needs one full pass; check for an unfair or hidden requirement")
    print(f"v{st['version']}: {summary}. " + "; ".join(verdict))
    update_ledger(st["id"], outcome=f"v{st['version']}: {summary}")
    if a.lesson:
        with open(os.path.join(LESSONS, f"{st['type']}.md"), "a") as f:
            f.write(f"- {_dt.date.today().isoformat()} {st['id']} v{st['version']}: {summary}. {a.lesson.strip()}\n")
        print("lesson added")


# ---- bundle (Renode): the starter project folder -> task/project.zip

def cmd_bundle(a):
    tdir = task_dir(a.task)
    src = os.path.join(tdir, "project")
    if not os.path.isdir(src):
        die("no project/ folder (the starter) in this task")
    dst = os.path.join(tdir, "task", "project.zip")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files_under(tdir, "project"):
            z.write(os.path.join(tdir, f), f)
    print(f"wrote task/project.zip ({len(files_under(tdir, 'project'))} files); the setup hook unpacks it to /app/project")


# ---- pack

def cmd_pack(a):
    tdir = task_dir(a.task)
    st = state_of(tdir)
    t = load_type(st["type"])
    r = check_task(tdir, quiet=True)
    if r.fails and not a.force:
        r.print(quiet=True)
        die("not packed: fix the FAIL lines (or --force to pack anyway and say so in the READ-ME)", 1)
    out = os.path.join(SUBMIT, f"{st['id']}-v{st['version']}")
    if os.path.exists(out):
        shutil.rmtree(out)
    os.makedirs(out)
    layout = []
    for screen, spec in t["screens"]:
        dest = os.path.join(out, screen)
        got = []
        for src in spec:
            for f in files_under(tdir, src.rstrip("/")):
                if f.startswith("references/") and screen.startswith("5.3") and not re.match(r"references/naive_", f):
                    continue
                if f.startswith("references/") and screen.startswith("5.2") and re.match(r"references/naive_", f):
                    continue
                rel = os.path.relpath(f, src.rstrip("/")) if src.endswith("/") else os.path.basename(f)
                d = os.path.join(dest, rel)
                os.makedirs(os.path.dirname(d), exist_ok=True)
                shutil.copy2(os.path.join(tdir, f), d)
                got.append(rel.replace(os.sep, "/"))
        layout.append((screen, got))
    steps_lines = steps_for_screen(read(os.path.join(tdir, "references", "steps.md")))
    if steps_lines:
        with open(os.path.join(out, "5.1-steps", "paste-one-step-per-line.txt") if os.path.isdir(os.path.join(out, "5.1-steps")) else os.path.join(out, "paste-steps.txt"), "w") as f:
            f.write("\n".join(steps_lines[:20]) + "\n")
    answer_paths = t["answer_paths"] if not st.get("board") else t["boards"][st["board"]].get("answer_paths", t["answer_paths"])
    readme = [
        "DO NOT UPLOAD THIS FILE.",
        f"Task {st['id']} version {st['version']}  type {t['title']}" + (f"  board {st['board']}" if st.get("board") else ""),
        "Label: AI-authored benchmark task (ZeeRicks2). Nothing uploaded claims human authorship; do not tick any such box.",
        "",
        "SCREEN 5.2 FIRST: delete the default answer path /app/answer.txt" + (" unless it is listed below" if "/app/answer.txt" in answer_paths else "") + ", then add:",
        *[f"  {p}" for p in answer_paths],
        "",
        "WHAT GOES WHERE",
        *[f"  {s:28s} {', '.join(g) if g else '(nothing)'}" for s, g in layout],
        "",
        "LIMITS TO SET ON 2.2 (if the screen is not locked): " + json.dumps(t.get("limits", {})),
    ]
    if r.fails:
        readme += ["", "PACKED WITH OPEN FAILURES (--force):", *[f"  {m}" for m in r.fails]]
    if r.warns:
        readme += ["", "Warnings from the free check:", *[f"  {m}" for m in r.warns]]
    if st.get("type") == "board" and not st.get("serial_source_confirmed"):
        readme += ["", "UNCONFIRMED: how the bench hands serial text to report.py. Read info.details.serial_source in the first Verify result,",
                   "then run: zr confirm-serial " + st["id"] + " <what it said>"]
    readme += ["", "After Verify/Run: paste the platform's result or review into a file and run  zr revise " + st["id"] + " --review <file>"]
    with open(os.path.join(out, "READ-ME-DO-NOT-UPLOAD.txt"), "w") as f:
        f.write("\n".join(readme) + "\n")
    zpath = out + ".zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files_under(out):
            z.write(os.path.join(out, f), f"{os.path.basename(out)}/{f}")
    # ledger: record the idea once
    idea = re.search(r"^Idea:\s*(.+)$", read(os.path.join(tdir, "IDEA.md")), re.M)
    if idea and not any(e.get("id") == st["id"] for e in ledger_entries()):
        add_ledger({"id": st["id"], "type": st["type"], "board": st.get("board"), "idea": idea.group(1).strip()[:300],
                    "when": _dt.date.today().isoformat(), "outcome": "packed"})
    st["packed"] = os.path.relpath(out, ROOT)
    save_json(os.path.join(tdir, "meta", "state.json"), st)
    print(f"packed {os.path.relpath(out, ROOT)}/ and {os.path.relpath(zpath, ROOT)}")
    for m in r.warns:
        print("WARN " + m)


def steps_for_screen(md):
    """The 5.1 screen takes one step per line, at most 20: take the requirement rows or the numbered list."""
    lines = []
    for ln in md.splitlines():
        m = re.match(r"^\s*(?:\d+[.)]|[-*])\s+(.{10,})$", ln)
        if m:
            lines.append(re.sub(r"\s+", " ", m.group(1)).strip())
    return lines


# ---- revise / import / ledger / lessons / status

def cmd_revise(a):
    tdir = task_dir(a.task)
    st = state_of(tdir)
    text = sys.stdin.read() if a.review == "-" else read(a.review)
    if not text.strip():
        die("empty review text")
    snap = os.path.join(tdir, "history", f"v{st['version']}")
    if os.path.exists(snap):
        shutil.rmtree(snap)
    os.makedirs(snap)
    for item in UPLOADED + ["meta", "IDEA.md", "HANDOFF.md"]:
        src = os.path.join(tdir, item)
        if os.path.isdir(src):
            shutil.copytree(src, os.path.join(snap, item))
        elif os.path.isfile(src):
            shutil.copy2(src, os.path.join(snap, item))
    n = len(st.get("reviews", [])) + 1
    rpath = os.path.join(tdir, "meta", "reviews", f"{n}.md")
    os.makedirs(os.path.dirname(rpath), exist_ok=True)
    with open(rpath, "w") as f:
        f.write(text)
    kind = classify_review(text)
    st.setdefault("reviews", []).append({"n": n, "file": os.path.relpath(rpath, tdir), "kind": kind, "of_version": st["version"],
                                         "when": _dt.datetime.now().isoformat(timespec="seconds")})
    st["version"] += 1
    save_json(os.path.join(tdir, "meta", "state.json"), st)
    for e in ledger_entries():
        if e.get("id") == st["id"]:
            update_ledger(st["id"], outcome=f"review {n}: {kind}")
    items = [ln.strip(" -*\t") for ln in text.splitlines() if re.match(r"^\s*[-*]\s+\S", ln)]
    print(f"stored review {n} ({kind}); v{st['version'] - 1} kept in history/; now editing v{st['version']}")
    print("Revision checklist (address each, then zr check, then zr pack):")
    for i, it in enumerate(items or [text.strip()[:400]], 1):
        print(f"  {i}. {it[:300]}")
    if kind == "too_easy":
        print("  * Too easy: follow the 'Making it harder' section of the type PLAYBOOK. Replace given numbers with the real inputs an engineer gets,")
        print("    and add independent derived values to meta/derived.json. Keep gold deterministic; each naive must still lose a checked value.")


def classify_review(text):
    t = text.lower()
    if re.search(r"solve[sd]? it in every run|too easy|make it harder|\b5 of 5\b|every run", t):
        return "too_easy"
    if re.search(r"unsound|gold (does not|doesn't) score|verify fail|0\.00|scores? 0", t):
        return "broken"
    if re.search(r"ambigu|unclear|not stated|hidden requirement|unstated", t):
        return "unclear"
    return "other"


OLD_SCREENS = {"3-task-files": "task", "3.1-task-files": "task", "5.2-correct-answer": "references", "5.3-common-mistakes": "references",
               "5.4-verifier": "verifier", "hooks": "hooks", "3.1-hooks": "hooks"}


def cmd_import(a):
    src = os.path.abspath(a.dir)
    if not os.path.isdir(src):
        die(f"no folder {src}")
    readme = read(os.path.join(src, "READ-ME-DO-NOT-UPLOAD.txt"))
    tid_type = a.type or ("cad" if ("FCStd" in readme or os.path.isdir(os.path.join(src, "3-task-files")) and any(f.endswith((".step", ".stp")) for f in files_under(src))) else None)
    if not tid_type:
        die("could not tell the type; pass --type")
    tid = a.id or next_id(tid_type)
    tdir = os.path.join(TASKS, tid)
    os.makedirs(tdir)
    for d in ("agent", "task", "references", "verifier", "meta", "hooks"):
        os.makedirs(os.path.join(tdir, d), exist_ok=True)
    for f in files_under(src):
        top, _, rest = f.partition("/")
        dst = None
        if top in OLD_SCREENS and rest:
            dst = os.path.join(OLD_SCREENS[top], rest)
        elif top in ("4-prompt", "4.3-prompt") and rest == "PROMPT.md":
            dst = "agent/PROMPT.md"
        elif top in ("4-prompt", "4.1-title") and rest == "title.txt":
            dst = "title.txt"
        elif top in ("4.2-context",) or rest == "CONTEXT.md":
            dst = "agent/CONTEXT.md"
        elif top in ("5.1-steps",) and rest == "steps.md":
            dst = "references/steps.md"
        if dst:
            os.makedirs(os.path.dirname(os.path.join(tdir, dst)) or tdir, exist_ok=True)
            shutil.copy2(os.path.join(src, f), os.path.join(tdir, dst))
    if not os.listdir(os.path.join(tdir, "hooks")):
        os.rmdir(os.path.join(tdir, "hooks"))
    with open(os.path.join(tdir, "IDEA.md"), "w") as f:
        f.write(f"Idea: (imported from {os.path.basename(src)}; write the one-sentence idea here)\n")
    with open(os.path.join(tdir, "HANDOFF.md"), "w") as f:
        f.write(f"# Handoff\n\nImported from an earlier submit folder ({os.path.basename(src)}). Rewrite this note after revising.\n")
    save_json(os.path.join(tdir, "meta", "state.json"), {"id": tid, "type": tid_type, "board": None, "version": 1, "label": "AI-authored",
                                                        "imported_from": src, "created": _dt.datetime.now().isoformat(timespec="seconds"), "reviews": []})
    print(f"imported into tasks/{tid}. meta/derived.json is not filled: list the values the solver must derive before zr check.")


def ledger_entries():
    out = []
    if os.path.isfile(LEDGER):
        for ln in read(LEDGER).splitlines():
            try:
                out.append(json.loads(ln))
            except json.JSONDecodeError:
                pass
    return out


def add_ledger(e):
    os.makedirs(os.path.dirname(LEDGER), exist_ok=True)
    with open(LEDGER, "a") as f:
        f.write(json.dumps(e) + "\n")


def update_ledger(tid, **kw):
    es = ledger_entries()
    for e in es:
        if e.get("id") == tid:
            e.update(kw)
    with open(LEDGER, "w") as f:
        f.write("".join(json.dumps(e) + "\n" for e in es))


def cmd_ledger(a):
    for e in ledger_entries():
        if a.type and e.get("type") != a.type:
            continue
        print(f"- [{e.get('type')}{'/' + e['board'] if e.get('board') else ''}] {e.get('idea')} ({e.get('outcome', '')})")


def cmd_lesson(a):
    load_type(a.type)
    p = os.path.join(LESSONS, f"{a.type}.md")
    with open(p, "a") as f:
        f.write(f"- {_dt.date.today().isoformat()}: {a.text.strip()}\n")
    print(f"added to {os.path.relpath(p, ROOT)}")


def cmd_confirm_serial(a):
    tdir = task_dir(a.task)
    st = state_of(tdir)
    st["serial_source_confirmed"] = True
    st["serial_source"] = a.source
    save_json(os.path.join(tdir, "meta", "state.json"), st)
    p = os.path.join(LESSONS, "board.md")
    with open(p, "a") as f:
        f.write(f"- {_dt.date.today().isoformat()}: CONFIRMED on the platform ({st.get('board')}): serial text reaches report.py via {a.source}\n")
    print("recorded; lessons/board.md updated so every later board task uses it")


def cmd_status(_a):
    if not os.path.isdir(TASKS):
        print("no tasks")
        return
    for d in sorted(os.listdir(TASKS)):
        st = load_json(os.path.join(TASKS, d, "meta", "state.json"))
        if st:
            rv = st.get("reviews", [])
            print(f"{d:34s} v{st['version']}  {'packed' if st.get('packed') else 'open':6s}  reviews: {', '.join(r['kind'] for r in rv) or '-'}")


def main(argv=None):
    p = argparse.ArgumentParser(prog="zr", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="cmd", required=True)
    s.add_parser("types").set_defaults(fn=cmd_types)
    n = s.add_parser("new")
    n.add_argument("type")
    n.add_argument("--board")
    n.add_argument("--id")
    n.set_defaults(fn=cmd_new)
    c = s.add_parser("check")
    c.add_argument("task")
    c.add_argument("-q", "--quiet", action="store_true")
    c.set_defaults(fn=cmd_check)
    for name, fn in (("selftest", cmd_selftest), ("rehearse", cmd_rehearse)):
        x = s.add_parser(name)
        x.add_argument("task")
        x.set_defaults(fn=fn)
    bl = s.add_parser("beliefs")
    bl.add_argument("task")
    bl.set_defaults(fn=cmd_beliefs)
    rs = s.add_parser("result")
    rs.add_argument("task")
    rs.add_argument("--model", required=True)
    rs.add_argument("--scores", required=True, help="per-run rewards, e.g. 1,0.82,0.82,0.82,0.73")
    rs.add_argument("--failed", help="failed checks per run if known: 'a,b;b;;a' (runs separated by ;)")
    rs.add_argument("--note")
    rs.add_argument("--lesson", help="one line for lessons/<type>.md")
    rs.set_defaults(fn=cmd_result)
    b = s.add_parser("bundle")
    b.add_argument("task")
    b.set_defaults(fn=cmd_bundle)
    k = s.add_parser("pack")
    k.add_argument("task")
    k.add_argument("--force", action="store_true")
    k.set_defaults(fn=cmd_pack)
    r = s.add_parser("revise")
    r.add_argument("task")
    r.add_argument("--review", required=True)
    r.set_defaults(fn=cmd_revise)
    i = s.add_parser("import")
    i.add_argument("dir")
    i.add_argument("--type")
    i.add_argument("--id")
    i.set_defaults(fn=cmd_import)
    l = s.add_parser("ledger")
    l.add_argument("--type")
    l.set_defaults(fn=cmd_ledger)
    ls = s.add_parser("lesson")
    ls.add_argument("type")
    ls.add_argument("text")
    ls.set_defaults(fn=cmd_lesson)
    cs = s.add_parser("confirm-serial")
    cs.add_argument("task")
    cs.add_argument("source")
    cs.set_defaults(fn=cmd_confirm_serial)
    s.add_parser("status").set_defaults(fn=cmd_status)
    a = p.parse_args(argv)
    ensure_workspace()
    a.fn(a)


if __name__ == "__main__":
    main()
