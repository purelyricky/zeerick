# Wrong answer: an empty constraints file
import os

ANSWER = "/app/block/constraints/block.sdc"
os.makedirs(os.path.dirname(ANSWER), exist_ok=True)
with open(ANSWER, "w") as f:
    f.write("")
