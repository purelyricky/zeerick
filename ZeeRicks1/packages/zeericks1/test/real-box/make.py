# Writes the FIXTURE package "sleeve": real geometry for testing the rehearsal in the real box. It is not a task.
import json, pathlib
ROOT = pathlib.Path(__file__).parent / "sleeve"
KIT = pathlib.Path(__file__).parents[2] / "types" / "cad-freecad" / "kit"
def put(rel, text):
    p = ROOT / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8", newline="\n")

template = (KIT / "gold_template.py").read_text(encoding="utf-8")
template = template.replace("    # TODO: add the surrounding geometry the requirements refer to (mating parts, envelopes).\n    raise NotImplementedError", '    scene.addObject("Part::Feature", "Pin").Shape = Part.makeCylinder(5, 20)')
def reference(comment, body):
    code = template.replace("    # TODO: add the finished solids to doc.\n    raise NotImplementedError", body)
    assert code != template
    return comment + code
def sleeve(bore, length, outer="Part.makeCylinder(8, L)"):
    return f'    L = {length}\n    body = {outer}.cut(Part.makeCylinder({bore} / 2.0, L))\n    doc.addObject("Part::Feature", "Sleeve").Shape = body'

put("references/gold.py", reference("", sleeve(10.2, 8)))
put("references/naive_a.py", reference("# mistake: bore at the pin's nominal size, no clearance\n", sleeve(10.0, 8)))
put("references/naive_b.py", reference("# mistake: sleeve too short\n", sleeve(10.2, 5)))
put("evidence/alternate.py", reference("# a different valid design: square outside, longer\n", sleeve(10.25, 12, "Part.makeBox(16, 16, L, FreeCAD.Vector(-8, -8, 0))")))

grade = (KIT / "grade.py").read_text(encoding="utf-8")
grade = grade.replace('    # {"name": "bore_fit", "weight": 3, "unit": "mm", "interval": [9.99, 10.01], "allowance": 0.0},',
    '    {"name": "bore_clearance", "weight": 3, "unit": "mm", "interval": [10.15, 10.30], "allowance": 0.01},\n    {"name": "length", "weight": 2, "unit": "mm", "interval": [8.0, None], "allowance": 0.01},')
grade = grade.replace("# freecadcmd passes no arguments reliably;", '''def measure_bore_clearance(solids):
    radii = [f.Surface.Radius for s in solids for f in s.Faces if f.Surface.TypeId == "Part::GeomCylinder"]
    return 2 * min(radii)


def measure_length(solids):
    return max(s.BoundBox.ZLength for s in solids)


# freecadcmd passes no arguments reliably;''')
put("verifier/grade.py", grade)
put("verifier/report.py", (KIT / "report.py").read_text(encoding="utf-8"))
put("title.txt", "FIXTURE sleeve on a pin\n")
put("agent/PROMPT.md", "FIXTURE. Design a sleeve for the pin in /app/data/task/pin.step. Save /app/part.FCStd and /app/part.py. It must slide on the pin and be at least 8 mm long.\n")
put("environment/data/task/notes.txt", "Pin diameter 10 mm. Sleeve bore 10.15 to 10.30 mm. Length at least 8 mm.\n")
put("references/steps.md", "FIXTURE\n## Idea\nA sleeve needs clearance.\n## Deciding clause\nnone, fixture\n## Requirements\nbore_clearance, length\n## Gold's margins\nbore 0.05 mm\n")
put("task.json", json.dumps({"idea": "FIXTURE", "deciding_step": "FIXTURE", "numbers": [], "checks": [{"name": "bore_clearance", "statement": "The bore is 10.15 to 10.30 mm."}, {"name": "length", "statement": "The sleeve is at least 8 mm long."}], "mistakes": {"naive_a": {"summary": "no clearance", "fails": ["bore_clearance"]}, "naive_b": {"summary": "too short", "fails": ["length"]}}, "not_used": {}}, indent=2) + "\n")
