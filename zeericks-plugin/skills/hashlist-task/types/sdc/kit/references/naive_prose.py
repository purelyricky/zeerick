# Wrong answer: a prose description instead of SDC commands
import os

ANSWER = "/app/block/constraints/block.sdc"
os.makedirs(os.path.dirname(ANSWER), exist_ok=True)
with open(ANSWER, "w") as f:
    f.write("The core clock runs at the new frequency and the receive interface is constrained to the bus clock.\n")
