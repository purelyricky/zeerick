# Writes the project folder.
import os

FOLDER = "/app/myproject"
FILES = {
    # "name.slcp": r"""...source...""",
}

assert FILES, "TODO: put the sources here"
os.makedirs(FOLDER, exist_ok=True)
for name, source in FILES.items():
    with open(os.path.join(FOLDER, name), "w", newline="\n") as f:
        f.write(source)
