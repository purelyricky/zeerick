# Writes one FIXTURE package per board, to prove the firmware rehearsal in the real images. They are not tasks.
# Each reference assembles a small project from what is inside its own box.
import json
import pathlib

HERE = pathlib.Path(__file__).parent
KIT = HERE.parents[1] / "types"

SKETCH = '''void setup() {
  Serial.begin(115200);
}

void loop() {
  static int n;
  Serial.print("COUNT ");
  Serial.println(++n);
  delay(__DELAY__);
}
'''
UNOQ = '''#include <Arduino_RouterBridge.h>

void setup() {
  Monitor.begin();
}

void loop() {
  static int n;
  Monitor.print("COUNT ");
  Monitor.println(++n);
  delay(__DELAY__);
}
'''


def writes(folder, name, source):
    return f'import os\nos.makedirs("{folder}", exist_ok=True)\nopen("{folder}/{name}", "w").write({source!r})\n'


def copies(source, folder):
    return f'import os, shutil\nshutil.copytree(os.path.expandvars("{source}"), "{folder}", dirs_exist_ok=True)\n'


BOARDS = {
    "nano-matter": ("/app/mysketch", lambda d: writes("/app/mysketch", "mysketch.ino", SKETCH.replace("__DELAY__", d))),
    "uno-q": ("/app/mysketch", lambda d: writes("/app/mysketch", "mysketch.ino", UNOQ.replace("__DELAY__", d))),
    "nucleo-h503rb": ("/app/myproject", lambda d: copies("/opt/st/templates/hello", "/app/myproject") + f"# delay {d}\n"),
    "psoc6-ai": ("/app/myproject", lambda d: copies("/opt/mtb/templates/blinky", "/app/myproject") + f"# delay {d}\n"),
    "xg24-devkit": ("/app/myproject", lambda d: copies("$SISDK/platform_sample_app/app/common/example/iostream_usart_baremetal", "/app/myproject") + f"# delay {d}\n"),
}


def put(root, rel, text):
    p = root / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8", newline="\n")


for board, (folder, project) in BOARDS.items():
    root = HERE / "fw" / board
    report = (KIT / board / "kit" / "report.py").read_text(encoding="utf-8")
    report = report.replace('    # "samples_in_range": 3,', '    "count_reaches_three": 1,')
    report = report.replace("    raise NotImplementedError", '    seen = [int(n) for n in re.findall(r"^COUNT (\\d+)", text, re.M)]\n    return {"count_reaches_three": (max(seen, default=0) >= 3, "highest count %s" % max(seen, default=None))}')
    put(root, "verifier/report.py", report)
    put(root, "references/gold.py", project("1000"))
    put(root, "references/naive_a.py", "# mistake: counts too slowly\n" + project("60000"))
    put(root, "evidence/starter.py", project("2000"))
    put(root, "evidence/transcripts/gold.txt", "SYNTHETIC\nCOUNT 1\nCOUNT 2\nCOUNT 3\n")
    put(root, "evidence/transcripts/naive_a.txt", "SYNTHETIC\nCOUNT 1\n")
    put(root, "evidence/transcripts/fake.txt", "SYNTHETIC\nOK\n")
    put(root, "environment/data/task/report.txt", "FIXTURE. The count must reach 3 within 5 seconds.\n")
    put(root, "title.txt", f"FIXTURE counter {board}\n")
    put(root, "agent/PROMPT.md", f"FIXTURE. Print COUNT n each second. Hand in the folder {folder}/.\n")
    put(root, "references/steps.md", "FIXTURE\n## Idea\nx\n## Trap\nx\n## Checks\ncount_reaches_three\n## Bench\nnone\n")
    put(root, "HANDOFF.md", "FIXTURE\n")
    put(root, "task.json", json.dumps({"idea": "FIXTURE", "deciding_step": "FIXTURE", "answer": folder + "/", "numbers": [], "checks": [{"name": "count_reaches_three", "statement": "The count reaches 3."}], "mistakes": {"naive_a": {"summary": "too slow", "fails": ["count_reaches_three"]}}, "not_used": {"hooks/setup.sh": "none", "hooks/teardown.sh": "none", "agent/CONTEXT.md": "none"}}, indent=2) + "\n")
print("wrote", len(BOARDS), "fixture packages")
