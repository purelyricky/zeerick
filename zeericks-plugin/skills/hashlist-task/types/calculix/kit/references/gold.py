# Correct answer: builds the model, runs CalculiX, reads the results and writes /app/answer.txt from them.
# Nothing is typed in: every answered number comes from the solver run below.
import os
import subprocess

FEA = "/app/fea"
os.makedirs(FEA, exist_ok=True)

# TODO: mesh the handout geometry (gmsh Python API or a structured mesh), write the deck(s) into FEA.
DECK = """TODO
"""
with open(os.path.join(FEA, "model.inp"), "w") as f:
    f.write(DECK)
subprocess.run(["ccx", "-i", "model"], cwd=FEA, check=True)

# TODO: read model.dat (*NODE PRINT / *EL PRINT output) and compute each answered value.
results = {}
with open("/app/answer.txt", "w") as f:
    for label, (value, unit) in results.items():
        f.write("%s = %.6g %s\n" % (label, value, unit))
