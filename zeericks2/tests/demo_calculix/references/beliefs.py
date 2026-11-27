# Beliefs model of the demo task: closed-form beam theory stands in for the FE runs (good to about 1 %).
import math

DATA = {"L": 100.0, "b": 10.0, "h": 10.0, "E": 210000.0, "rho": 7.85e-9, "F": 100.0, "k_stud": 20000.0, "grid": 5, "pitch": 2.5}
TRUTH = {"root": "studs", "answer_source": "model"}
WRONG = {
    "naive_rigid": {"root": "clamped", "why": "treats the mounting plate as rigid"},
    "naive_typed": {"answer_source": "typed", "why": "writes plausible numbers its own clamped deck does not produce"},
}


def design(b, d):
    I = d["b"] * d["h"] ** 3 / 12
    k_beam = 3 * d["E"] * I / d["L"] ** 3
    zs = [(i - (d["grid"] - 1) / 2) * d["pitch"] for i in range(d["grid"])]
    k_theta = d["k_stud"] * d["grid"] * sum(z * z for z in zs)
    clamped = b["root"] == "clamped" or b["answer_source"] == "typed"
    flex = 1 / k_beam + (0 if clamped else d["L"] ** 2 / k_theta)
    defl = d["F"] * flex
    freq = first_mode(d, I, None if clamped else k_theta)
    if b["answer_source"] == "typed":  # the answer file says the flexible values, the deck does not
        return {"deflection": 0.353, "freq": 568.0, "deck_deflection": defl, "deck_freq": freq}
    return {"deflection": defl, "freq": freq, "deck_deflection": defl, "deck_freq": freq}


def first_mode(d, I, k_theta):
    """Euler-Bernoulli cantilever, root on a rotational spring (None = clamped): lowest root of the frequency equation
    1 + cos(bL)cosh(bL) + (bL)(EI/(k L))(cos(bL)sinh(bL) - sin(bL)cosh(bL)) = 0, by bisection."""
    EI, L = d["E"] * I, d["L"]
    r = 0.0 if k_theta is None else EI / (k_theta * L)
    g = lambda x: 1 + math.cos(x) * math.cosh(x) + x * r * (math.cos(x) * math.sinh(x) - math.sin(x) * math.cosh(x))
    lo, hi = 0.3, 1.875105
    for _ in range(200):
        mid = (lo + hi) / 2
        if g(lo) * g(mid) <= 0:
            hi = mid
        else:
            lo = mid
    bl = (lo + hi) / 2
    return bl ** 2 / (2 * math.pi * L ** 2) * math.sqrt(EI / (d["rho"] * d["b"] * d["h"]))


def checks(x, d):
    return {
        "tip_deflection": 0.338 <= x["deflection"] <= 0.368,
        "first_frequency": 545 <= x["freq"] <= 592,
        "tip_stiffness": 271 <= d["F"] / x["deflection"] <= 296,
        "tip_deflection_from_deck": abs(x["deck_deflection"] - x["deflection"]) <= 0.03 * x["deflection"],
        "first_frequency_from_deck": abs(x["deck_freq"] - x["freq"]) <= 0.03 * x["freq"],
    }


VARIANTS = [{"deflection": 0.345, "deck_deflection": 0.345}, {"freq": 585.0, "deck_freq": 585.0}]
