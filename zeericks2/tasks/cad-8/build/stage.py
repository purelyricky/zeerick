"""stage.py <taskdir name> <generator out> <handout script> : lay a new package into the workspace."""
import json, os, shutil, subprocess, sys
W = "C:/Users/Window/Downloads/ZeeRicks1-handoff/workspace"
DOCKER = os.environ["LOCALAPPDATA"] + "/Programs/DockerDesktop/resources/bin/docker.exe"
IMAGE = "ghcr.io/talentrator/dop-desktop@sha256:1ca6b6a0ec50bcb9bde404ada88895c3e75a7e8d56bdeed0ccd21be8a9d3674c"
tid, out, handout = sys.argv[1], os.path.abspath(sys.argv[2]), sys.argv[3]
data = os.path.join(out, "environment/data/task")
subprocess.run([DOCKER, "run", "--rm", "--network", "none", "-v", data + ":/out", "-v", os.path.join(out, "evidence") + ":/ev:ro",
                IMAGE, "freecadcmd", "/ev/" + handout], check=True, env=dict(os.environ, MSYS_NO_PATHCONV="1"))
work, sub = W + "/work/" + tid, W + "/submit/" + tid
for p in (work, sub):
    assert not os.path.exists(p), p + " already exists"
shutil.copytree(out, work + "/box/package")
def cp(a, b):
    os.makedirs(os.path.dirname(sub + "/" + b), exist_ok=True)
    shutil.copy(out + "/" + a, sub + "/" + b)
for f in os.listdir(data): cp("environment/data/task/" + f, "3-task-files/" + f)
cp("agent/PROMPT.md", "4-prompt/PROMPT.md"); cp("title.txt", "4-prompt/title.txt")
cp("references/steps.md", "5.1-steps/steps.md"); cp("references/gold.py", "5.2-correct-answer/gold.py")
for f in os.listdir(out + "/references"):
    if f.startswith("naive_"): cp("references/" + f, "5.3-common-mistakes/" + f)
for f in ("grade.py", "report.py"): cp("verifier/" + f, "5.4-verifier/" + f)
def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="\n") as fh: json.dump(obj, fh, indent=1)
old = json.load(open(W + "/work/cad-7-20261127-1532/state.json"))
dump(work + "/state.json", dict(old, id=tid, created="2026-11-27T17:00:00.000Z"))
dump(work + "/export.json", {"dir": os.path.abspath(sub)})
dump(work + "/record/manifest.json", {"task_id": tid, "type": "cad-freecad", "label": "AI-authored", "ai_authored": True, "state": "draft", "fixture_run": False})
print("staged", tid)
