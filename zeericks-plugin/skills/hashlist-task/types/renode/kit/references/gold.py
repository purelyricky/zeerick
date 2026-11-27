# Correct answer: writes the fixed project into /app/project (the setup hook has unpacked the starter there).
# Only files under src/, prj.conf, app.overlay, CMakeLists.txt reach the grader's build.
import os

PROJECT = "/app/project"
FILES = {
    "prj.conf": """TODO
""",
    "src/main.c": r"""TODO
""",
}

for rel, text in FILES.items():
    path = os.path.join(PROJECT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        f.write(text)
