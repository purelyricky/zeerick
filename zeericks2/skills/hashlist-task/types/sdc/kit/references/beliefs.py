# EXAMPLE-REPLACE: a worked example of the beliefs model. Replace it with your task's rules, then run: zr beliefs <id>
# (The example is a CAD pin; the same shape works for analysis choices or constraint choices: design() returns the answer a
# solver holding those beliefs would hand in, checks() the true acceptance rules, named like the grader checks.)
# Not uploaded. It proves, before any grader exists, that each intended mistake produces a clean design that fails
# a check, that valid variants pass, and that every limit binds somewhere.
#
# Example: a clevis pin through a joint whose stack-up varies with tolerances. The solver must pick the pin length
# so the retaining-clip groove clears the outer face at the THICKEST stack and the pin does not foul a wall at the
# THINNEST... and use the clip's required groove margin from its data sheet.

DATA = {
    "stack_min": 23.6, "stack_max": 24.4,     # mm, joint thickness range (handout)
    "head": 3.0,                              # mm, head height
    "groove_margin": 0.6,                     # mm, groove edge beyond the outer face (clip data sheet)
    "groove_width": 1.1,                      # mm
    "end_past_groove": 1.0,                   # mm, material beyond the groove (clip data sheet)
    "wall": 30.5,                             # mm from the head seat to a fixed wall behind the joint (handout STEP)
}

# The beliefs a correct solver holds. A wrong belief overrides one of them.
TRUTH = {"stack_for_groove": "max", "margin": "datasheet", "end": "datasheet", "length_rule": "minimum"}
WRONG = {
    "naive_a": {"stack_for_groove": "nominal", "why": "places the groove for the nominal stack"},
    "naive_b": {"margin": "none", "why": "puts the groove edge at the face, ignoring the clip's margin"},
    "naive_c": {"end": "catalogue", "why": "takes 0.5 mm end material from a generic catalogue, not the clip data sheet"},
    "naive_d": {"length_rule": "standard_32", "why": "rounds up to the next standard pin length, 32 mm"},
}


def design(b, d):
    """The design a solver holding beliefs b would build (the natural choice, not a strawman)."""
    stack = {"max": d["stack_max"], "min": d["stack_min"], "nominal": (d["stack_min"] + d["stack_max"]) / 2}[b["stack_for_groove"]]
    margin = d["groove_margin"] if b["margin"] == "datasheet" else 0.0
    end = d["end_past_groove"] if b["end"] == "datasheet" else 0.5
    groove_start = d["head"] + stack + margin
    length = groove_start + d["groove_width"] + end
    if b["length_rule"] == "standard_32":
        length = 32.0
    return {"length": round(length, 3), "groove_start": round(groove_start, 3)}


def checks(x, d):
    """The TRUE rules, one per grader check, with the same names."""
    return {
        "groove_clear_of_face": x["groove_start"] >= d["head"] + d["stack_max"] + d["groove_margin"] - 1e-9,
        "end_material": x["length"] - (x["groove_start"] + d["groove_width"]) >= d["end_past_groove"] - 1e-9,
        "wall_clearance": x["length"] <= d["wall"] + 1e-9,
    }


# Other valid designs (overrides of gold's design): every check must accept them.
VARIANTS = [{"length": 30.4}, {"groove_start": 28.2, "length": 30.3}]


def space(d):
    """Optional: a grid of designs, to find limits that never bind alone."""
    for gs in [27.0 + 0.05 * i for i in range(40)]:
        for ln in [29.0 + 0.05 * j for j in range(60)]:
            yield {"groove_start": gs, "length": ln}
