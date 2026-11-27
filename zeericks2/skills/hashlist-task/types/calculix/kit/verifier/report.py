# Grades a CalculiX analysis: re-runs the solver's own decks from /app/fea/, checks that the answered values in
# /app/answer.txt lie in the reference ranges, and that the solver's own deck supports each answer (a typed-in
# number that its model does not produce fails). Any consistent units: the answer line states its unit.
# plan.json lists the answers, their ranges (SI) and how to read each from the solver's results.
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ccxlib  # noqa: E402
from reward import write_reward, zero  # noqa: E402

with open(os.path.join(HERE, "plan.json")) as f:
    PLAN = json.load(f)
ANSWER = PLAN.get("answer", "/app/answer.txt")
FEA = PLAN.get("fea_dir", "/app/fea")
READERS = {
    "max_displacement": ccxlib.max_displacement,
    "max_mises": ccxlib.max_mises,
    "reaction_total": ccxlib.reaction_total,
    "first_frequency": lambda d: (ccxlib.frequencies(d) or [None])[0],
}
NAMES = ["decks_run"] + [a["name"] for a in PLAN["answers"]] + [a["name"] + "_from_deck" for a in PLAN["answers"] if a.get("deck_result")] \
    + [s["name"] for s in PLAN.get("setup", [])]


def main():
    values, bad_units = ccxlib.read_answer(ANSWER)
    decks = sorted(glob.glob(os.path.join(FEA, "**", "*.inp"), recursive=True))
    if values is None and not decks:
        zero(NAMES, "no_answer_file", "no %s and no decks in %s" % (ANSWER, FEA))
        return
    values = values or {}
    checks, dats = [], {}
    for d in decks[: PLAN.get("max_decks", 6)]:
        ok, dat, log = ccxlib.run_deck(d, PLAN.get("deck_timeout_s", 600))
        dats[os.path.relpath(d, FEA)] = (ok, dat, log)
    ran = [k for k, v in dats.items() if v[0]]
    checks.append({"name": "decks_run", "passed": bool(decks) and len(ran) == len(dats),
                   "detail": "%d of %d decks ran: %s" % (len(ran), len(dats), "; ".join("%s: %s" % (k, v[2][-120:]) for k, v in dats.items() if not v[0])[:400])})
    for a in PLAN["answers"]:
        label = a["label"].lower()
        v = values.get(label)
        if v is None:
            why = "unit %r not understood" % bad_units[label] if label in bad_units else "no line '%s = <value> <unit>'" % a["label"]
            checks.append({"name": a["name"], "passed": False, "weight": a.get("weight", 1), "detail": why})
        else:
            ok = a["min"] <= v <= a["max"]
            checks.append({"name": a["name"], "passed": ok, "weight": a.get("weight", 1),
                           "detail": "answered %.6g (SI), accepted [%.6g, %.6g]" % (v, a["min"], a["max"])})
        if a.get("deck_result"):
            # {"reader": "max_mises", "rel_tol": 0.05}. The deck may use any consistent units, so its raw number times
            # some unit factor must give the answered SI value. A number the solver's own model does not produce fails.
            dr = a["deck_result"]
            ok_any, detail = False, "no deck ran"
            for k, (ok, dat, _) in dats.items():
                if not ok:
                    continue
                raw = READERS[dr["reader"]](dat)
                if raw in (None, 0) or v is None:
                    detail = "deck %s: no %s result, or no answer" % (k, dr["reader"])
                    continue
                scale = abs(v / raw)
                if any(abs(scale - f) <= dr.get("rel_tol", 0.05) * f for f in set(ccxlib.UNITS.values()) if f > 0):
                    ok_any, detail = True, "deck %s gives %.6g in its own units; matches the answer" % (k, raw)
                    break
                detail = "deck %s gives %.6g in its own units; the answer %.6g (SI) does not follow from it" % (k, raw, v)
            checks.append({"name": a["name"] + "_from_deck", "passed": ok_any, "detail": detail})
    for s in PLAN.get("setup", []):
        # {"name": "...", "any_deck_has": ["*FREQUENCY"], "no_deck_has": ["*STATIC"]}: keyword checks for set-up decisions
        kws = [ccxlib.deck_keywords(d) for d in decks]
        ok = any(all(any(k.startswith(need.upper()) for k in kw) for need in s.get("any_deck_has", [])) for kw in kws) if kws else False
        ok = ok and not any(any(k.startswith(x.upper()) for k in kw for x in s.get("no_deck_has", [])) for kw in kws)
        checks.append({"name": s["name"], "passed": ok, "detail": s.get("why", "")})
    write_reward(checks, "wrong_answer")


if __name__ == "__main__":
    main()
