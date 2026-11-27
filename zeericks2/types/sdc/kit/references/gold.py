# Correct answer: writes the reference SDC at the answer path. verifier/reference.sdc holds the same text.
import os

ANSWER = "/app/block/constraints/block.sdc"
SDC = r"""TODO the reference SDC
"""

os.makedirs(os.path.dirname(ANSWER), exist_ok=True)
with open(ANSWER, "w") as f:
    f.write(SDC)
