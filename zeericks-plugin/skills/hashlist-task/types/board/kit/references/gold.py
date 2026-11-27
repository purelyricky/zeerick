# Correct answer: writes the project folder the bench builds and flashes.
# Use the board's answer folder (/app/myproject/ or /app/mysketch/<name>.ino for the Arduino boards).
import os

FOLDER = "/app/myproject"
FILES = {
    "TODO.c": r"""TODO: every source file, complete
""",
}

os.makedirs(FOLDER, exist_ok=True)
for name, source in FILES.items():
    path = os.path.join(FOLDER, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="\n") as f:
        f.write(source)
