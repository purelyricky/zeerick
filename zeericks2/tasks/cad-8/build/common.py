"""Shared package writer: reuses the grader framework and report script of the earlier bolt package."""
import json
import os

SRC = "C:/Users/Window/Downloads/ZeeRicks1-handoff/workspace/submit/cad-7-20261127-1532/5.4-verifier/"


def writer(out):
    def put(rel, text):
        path = os.path.join(out, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", newline="\n", encoding="utf-8") as f:
            f.write(text)
    return put


def grader(checks, measures):
    old = open(SRC + "grade.py", encoding="utf-8").read()
    framework = old[:old.index("# --- measurements")]
    a, b = framework.index("REQUIREMENTS = ["), framework.index("MAX_BYTES")
    rows = "".join(' {"name": "%s", "weight": %d, "interval": None},\n' % (n, w) for n, w, _ in checks)
    framework = framework[:a] + "REQUIREMENTS = [\n" + rows + "]\n" + framework[b:]
    framework = framework.replace(
        "# The grader image keeps gold.py's scene.FCStd, rules.json and truth.FCStd (the correct part) in hidden/ beside this file.\n",
        "# All geometry limits are written in this file.\n")
    return framework + measures + old[old.index("try:\n run(os.environ"):]


def report():
    return open(SRC + "report.py", encoding="utf-8").read()


HEAD = '''import json, math, os, subprocess, sys
try:
    import FreeCAD as A, Part
except ImportError:
    r = subprocess.run(['freecadcmd', os.path.abspath(__file__)])
    sys.exit(0 if r.returncode == 0 and all(os.path.isfile('/app/' + n) for n in %(need)s) else 1)
V = A.Vector
'''

SAVE = '''

def save(shape):
    assert shape.isValid() and len(shape.Solids) == 1, 'part is not one valid solid'
    doc = A.newDocument('Answer')
    doc.addObject('Part::Feature', %(label)r).Shape = shape
    doc.recompute()
    doc.saveAs('/app/part.FCStd')
    with open(os.path.abspath(__file__)) as f:
        text = f.read()
    with open('/app/part.py', 'w') as g:
        g.write(text)

'''

NEED = "('part.FCStd', 'part.py')"
NEED_GOLD = "('part.FCStd', 'part.py', 'scene.FCStd', 'rules.json')"


def scene(function, checks):
    return '''
# Installation reference and requirement list kept beside the answer.
scene = A.newDocument('Scene')
for i, solid in enumerate(%s()):
    scene.addObject('Part::Feature', 'Ref%%d' %% i).Shape = solid
scene.recompute()
scene.saveAs('/app/scene.FCStd')
with open('/app/rules.json', 'w') as f:
    json.dump({'requirements': [{'name': n, 'weight': w} for n, w in %r]}, f, indent=1)
''' % (function, [(n, w) for n, w, _ in checks])


def head(library, label, need=NEED):
    return HEAD % {"need": need} + library + SAVE % {"label": label}


def solutions(put, library, installed, gold_body, wrong, valid, checks, label):
    """library: helper code shared by every script; installed: name of the function returning the handout solids."""
    put("references/gold.py", head(library, label, NEED_GOLD) + gold_body + scene(installed, checks))
    for name, (summary, body, _) in wrong.items():
        put("references/%s.py" % name, "# Mistake: %s\n" % summary + head(library, label) + body)
    for name, body in valid.items():
        put("evidence/%s.py" % name, head(library, label) + body)


def steps_table(checks, wrong):
    rows = []
    for n, w, s in checks:
        typical = next((v[0] for v in wrong.values() if n in v[2]), "Forgets the part, or splits it")
        rows.append("| `%s`: %s | %d | %s |\n" % (n, s, w, typical))
    return "| Check | Weight | Typical incorrect answer |\n|---|---:|---|\n" + "".join(rows)


def declaration(put, base, checks, wrong, title, handoff):
    base["checks"] = [{"name": n, "statement": s} for n, _, s in checks]
    base["mistakes"] = {k: {"summary": v[0], "fails": v[2]} for k, v in wrong.items()}
    base["not_used"] = {"hooks/setup.sh": "No setup needed.", "hooks/teardown.sh": "No teardown needed.",
                        "agent/CONTEXT.md": "Handout and prompt provide all needed information."}
    put("task.json", json.dumps(base, indent=1))
    put("title.txt", title)
    put("HANDOFF.md", handoff)


def number(name, value, unit, quote):
    return {"name": name, "value": value, "unit": unit, "origin": "handout", "quote": quote}
