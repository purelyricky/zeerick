# Grader. Runs under freecadcmd, started by report.py. Offline; never executes anything from the answer.
# hidden/ beside this file holds what gold.py built at grader-build time: truth.FCStd, scene.FCStd, rules.json.
import json
import os
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import geom  # noqa: E402

MAX_BYTES = 200 * 1024 * 1024
MAX_UNCOMPRESSED = 1024 * 1024 * 1024


class InfraError(Exception):
    """The grader itself is broken. Never scored against the candidate."""


class Rejected(Exception):
    def __init__(self, category, message):
        Exception.__init__(self, message)
        self.category = category


def check_archive(path):
    if not os.path.isfile(path):
        raise Rejected("no_answer_file", "no file at %s" % path)
    size = os.path.getsize(path)
    if size == 0:
        raise Rejected("build_failed", "empty file")
    if size > MAX_BYTES:
        raise Rejected("tampering", "file too large")
    try:
        with zipfile.ZipFile(path) as z:
            infos = z.infolist()
            if len(infos) > 5000 or sum(i.file_size for i in infos) > MAX_UNCOMPRESSED:
                raise Rejected("tampering", "archive too large")
            for i in infos:
                n = i.filename
                if n.startswith("/") or ".." in n.replace("\\", "/").split("/"):
                    raise Rejected("tampering", "unsafe entry %r" % n)
                if n.lower().endswith((".py", ".fcmacro", ".sh", ".exe", ".dll", ".so")):
                    raise Rejected("tampering", "executable content %r" % n)
            if "Document.xml" not in [i.filename for i in infos]:
                raise Rejected("build_failed", "not an FCStd document")
    except zipfile.BadZipFile:
        raise Rejected("build_failed", "not a readable FCStd archive")


def visible_solids(doc):
    """Solids of top-level visible objects (Body children and Boolean inputs are skipped)."""
    out = []
    for obj in doc.Objects:
        shape = getattr(obj, "Shape", None)
        if shape is None or shape.isNull() or not getattr(obj, "Visibility", True):
            continue
        if any(getattr(p, "Visibility", False) and hasattr(p, "Shape") and not p.Shape.isNull() and p is not obj
               for p in obj.InList if p.TypeId != "App::DocumentObjectGroup"):
            continue
        out.extend(shape.Solids)
    return out


def scene_shapes():
    """Named reference solids gold.py saved in the scene (mating parts, keep-out and must-fill zones), by Label."""
    import FreeCAD
    path = os.path.join(HERE, "hidden", "scene.FCStd")
    if not os.path.isfile(path):
        raise InfraError("hidden/scene.FCStd missing")
    doc = FreeCAD.openDocument(path)
    return {o.Label: o.Shape for o in doc.Objects if getattr(o, "Shape", None) is not None and not o.Shape.isNull()}


def load_rules():
    path = os.path.join(HERE, "hidden", "rules.json")
    if not os.path.isfile(path):
        raise InfraError("hidden/rules.json missing")
    with open(path) as f:
        return json.load(f)


# --- checks: one function per check; each returns (passed, detail). Names must match steps.md. ----------------
# Example (delete): the part must not enter the pulley's swept envelope.
# def check_no_rub(part, scene, rules):
#     v = geom.interference(part, scene["pulley_envelope"])
#     return v <= geom.TOL_VOL, "overlap %.3f mm^3 with the pulley envelope" % v

CHECKS = {
    # "no_rub": 2,        # name: weight. One entry per check_<name> function below.
}


def evaluate(part, scene, rules):
    out = []
    for name, weight in CHECKS.items():
        fn = globals().get("check_" + name)
        if fn is None:
            raise InfraError("no check_%s" % name)
        try:
            ok, detail = fn(part, scene, rules)
        except Exception as e:  # a shape the check cannot measure fails that check only
            ok, detail = False, "not measured: %s: %s" % (type(e).__name__, e)
        out.append({"name": name, "weight": weight, "passed": bool(ok), "detail": detail})
    return out


def run(answer, result):
    if not CHECKS:
        raise InfraError("CHECKS is empty")
    doc = {"category": None, "checks": []}
    try:
        check_archive(answer)
        import FreeCAD
        try:
            cand = FreeCAD.openDocument(answer)
        except Exception as e:
            raise Rejected("build_failed", "cannot be opened: %s" % e)
        solids = visible_solids(cand)
        if not solids:
            raise Rejected("build_failed", "no visible solids")
        part = geom.fuse(solids)
        doc["checks"] = evaluate(part, scene_shapes(), load_rules())
        failed = [c for c in doc["checks"] if not c["passed"]]
        doc["category"] = None if not failed else "wrong_answer"
    except Rejected as r:
        doc["category"] = r.category
        doc["checks"] = [{"name": n, "weight": w, "passed": False, "detail": "%s: %s" % (r.category, r)} for n, w in CHECKS.items()]
    with open(result + ".tmp", "w") as f:
        json.dump(doc, f)
    os.replace(result + ".tmp", result)


try:
    run(os.environ["GRADE_ANSWER"], os.environ["GRADE_RESULT"])
except InfraError as e:
    sys.stderr.write("infrastructure error: %s\n" % e)
    sys.exit(3)
