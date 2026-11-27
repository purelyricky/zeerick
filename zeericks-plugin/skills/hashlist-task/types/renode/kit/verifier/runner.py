# Scenario runner for the zephyr-renode box (Renode 1.17.0, Zephyr 4.4.2). Original code; no third-party runner copied.
#
# It asks the box's own `zephyr-renode-run --resc` for the Renode script that loads the board and the ELF (so the
# platform file, the console UART and the ELF path are exactly the box's), then replaces its single
# `emulation RunFor` with timed pieces: events (Monitor commands, console input, button presses) are applied with the
# emulation paused at their instant, and the console is switched to a new file at every window boundary, so each
# console character is known to within its window.
#
# Scenario JSON:
# {"name": "s1", "duration_s": 2.0,
#  "events": [{"at_s": 0.5, "uart_in": "12\r\n"},            # characters on the console receiver
#             {"at_s": 0.3, "monitor": "sysbus.gpioPortC.UserButton Press"},   # any Renode Monitor command
#             {"at_s": 0.0, "monitor": "sysbus.adc1 FeedSample 3000 0 -1"}],
#  "checks": [{"name": "sum_ok", "type": "uart_value", "pattern": "SUM=(-?\\d+)", "min": 141, "max": 147,
#              "from_s": 0.5, "to_s": 2.0, "hidden_input": "the 12 numbers sent at 0.5 s"},
#             {"name": "said_something", "type": "uart_match", "pattern": "SUM=", "min_count": 1, "hidden_input": "-"},
#             {"name": "one_boot", "type": "boot_count", "count": 1},
#             {"name": "flash", "type": "flash_max", "bytes": 65536}]}
#
# Check types: uart_match / no_uart_match (regex; count, min_count, max_count), uart_value (the LAST capture of group 1
# in the window, as a number, within [min, max]), uart_sequence (regexes that must appear in this order), boot_count
# (Zephyr boot banners in the window: resets), flash_max / ram_max (from the ELF, not the log).
import json
import os
import re
import subprocess
import tempfile

BANNER = re.compile(r"\*\*\* Booting Zephyr OS")
RENODE_TIMEOUT_S = 600


class HarnessError(Exception):
    """The runner, the scenario or Renode failed: never the firmware's fault."""


def base_script(build_dir, board=None):
    cmd = ["zephyr-renode-run", "--resc", "-t", "1"] + (["-b", board] if board else []) + [build_dir]
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    if p.returncode != 0 or "RunFor" not in p.stdout:
        raise HarnessError("zephyr-renode-run --resc failed: %s" % (p.stderr or p.stdout)[-500:])
    lines = [ln for ln in p.stdout.splitlines() if ln.strip() and not ln.startswith("emulation RunFor") and ln.strip() != "quit"]
    m = re.search(r"^(sysbus\.\S+) CreateFileBackend", p.stdout, re.M)
    if not m:
        raise HarnessError("no console UART in the box's script")
    uart = m.group(1)
    lines = [ln for ln in lines if "CreateFileBackend" not in ln]
    return lines, uart


def to_us(s):
    return int(round(float(s) * 1e6))


def window_edges(scenario):
    """Instants (us) where the console moves to a new file: window edges only (needs Renode's CloseFileBackend)."""
    end = to_us(scenario["duration_s"])
    edges = {0, end}
    for c in scenario.get("checks", []):
        for k in ("from_s", "to_s"):
            if k in c:
                edges.add(min(to_us(c[k]), end))
    return sorted(edges)


def plan(scenario):
    """Instants (us) where the run must pause: events and window edges."""
    cuts = set(window_edges(scenario))
    for e in scenario.get("events", []):
        cuts.add(to_us(e["at_s"]))
    return sorted(cuts)


def event_commands(e, uart):
    if "monitor" in e:
        return [e["monitor"]]
    if "uart_in" in e:
        return ["%s WriteChar %d" % (uart, b) for b in e["uart_in"].encode("latin-1")]
    raise HarnessError("unknown event %r" % e)


def script_for(scenario, base, uart, workdir):
    """The Renode script and the console files: [(start_us, end_us, path)]."""
    cuts, edges = plan(scenario), window_edges(scenario)
    out, files = list(base), []
    for i, t in enumerate(cuts[:-1]):
        if t in edges:
            if files:
                out.append("%s CloseFileBackend @%s" % (uart, files[-1][2]))
            nxt = min(e for e in edges if e > t)
            files.append((t, nxt, os.path.join(workdir, "seg%04d.txt" % len(files))))
            out.append("%s CreateFileBackend @%s true" % (uart, files[-1][2]))
        for e in scenario.get("events", []):
            if to_us(e["at_s"]) == t:
                out += event_commands(e, uart)
        out.append('emulation RunFor "%.6f"' % ((cuts[i + 1] - t) / 1e6))
    out.append("quit")
    return "\n".join(out) + "\n", files


def run_scenario(build_dir, scenario, board=None):
    """Returns [(start_us, end_us, text)] console pieces."""
    base, uart = base_script(build_dir, board)
    with tempfile.TemporaryDirectory() as wd:
        text, files = script_for(scenario, base, uart, wd)
        resc = os.path.join(wd, "run.resc")
        with open(resc, "w") as f:
            f.write(text)
        try:
            p = subprocess.run(["renode", "--disable-gui", "--plain", "-P", "-1", resc], capture_output=True, text=True, timeout=RENODE_TIMEOUT_S)
        except subprocess.TimeoutExpired:
            raise HarnessError("Renode did not finish in %d s (wall clock)" % RENODE_TIMEOUT_S)
        if p.returncode != 0:
            raise HarnessError("Renode exit %s: %s" % (p.returncode, (p.stdout + p.stderr)[-800:]))
        if re.search(r"(There is no such|Could not find|No such command)", p.stdout + p.stderr):
            raise HarnessError("Renode refused a command: %s" % (p.stdout + p.stderr)[-800:])
        pieces = []
        for a, b, f in files:
            with open(f, "rb") if os.path.exists(f) else open(os.devnull, "rb") as fh:
                pieces.append((a, b, fh.read().decode("latin-1")))
        return pieces


def window(pieces, c, duration_s):
    lo, hi = to_us(c.get("from_s", 0)), to_us(c.get("to_s", duration_s))
    return "".join(t for a, b, t in pieces if a >= lo and b <= hi)


def elf_sizes(elf):
    """(flash, ram) bytes from the ELF program headers, read with the toolchain's readelf."""
    tool = next((t for t in ("arm-zephyr-eabi-readelf", "readelf") if subprocess.run(["which", t], capture_output=True).returncode == 0), None)
    if not tool:
        raise HarnessError("no readelf")
    p = subprocess.run([tool, "-lW", elf], capture_output=True, text=True)
    flash = ram = 0
    for ln in p.stdout.splitlines():
        f = ln.split()
        if f and f[0] == "LOAD":
            filesz, memsz = int(f[4], 16), int(f[5], 16)
            phys, virt = int(f[3], 16), int(f[2], 16)
            flash += filesz
            if virt != phys or filesz == 0 or memsz > filesz:
                ram += memsz
    return flash, ram


def evaluate(scenario, pieces, elf=None):
    out = []
    dur = scenario["duration_s"]
    for c in scenario["checks"]:
        name, typ = c["name"], c["type"]
        ok, detail = False, ""
        if typ in ("uart_match", "no_uart_match"):
            n = len(re.findall(c["pattern"], window(pieces, c, dur)))
            if typ == "no_uart_match":
                ok = n == 0
            elif "count" in c:
                ok = n == c["count"]
            else:
                ok = n >= c.get("min_count", 1) and n <= c.get("max_count", 10 ** 9)
            detail = "%d match(es) of %r" % (n, c["pattern"])
        elif typ == "uart_value":
            caps = re.findall(c["pattern"], window(pieces, c, dur))
            if caps:
                v = float(caps[-1] if isinstance(caps[-1], str) else caps[-1][0])
                ok = c.get("min", -1e300) <= v <= c.get("max", 1e300)
                detail = "read %g, need [%s, %s]" % (v, c.get("min"), c.get("max"))
            else:
                detail = "no value printed"
        elif typ == "uart_sequence":
            text, pos = window(pieces, c, dur), 0
            ok = True
            for pat in c["patterns"]:
                m = re.compile(pat).search(text, pos)
                if not m:
                    ok, detail = False, "missing %r after position %d" % (pat, pos)
                    break
                pos = m.end()
            detail = detail or "all %d in order" % len(c["patterns"])
        elif typ == "boot_count":
            n = len(BANNER.findall(window(pieces, c, dur)))
            ok = n == c["count"] if "count" in c else c.get("min_count", 0) <= n <= c.get("max_count", 10 ** 9)
            detail = "%d boot(s)" % n
        elif typ in ("flash_max", "ram_max"):
            flash, ram = elf_sizes(elf)
            v = flash if typ == "flash_max" else ram
            ok = v <= c["bytes"]
            detail = "%d bytes, limit %d" % (v, c["bytes"])
        else:
            raise HarnessError("unknown check type %r" % typ)
        out.append({"name": name, "passed": ok, "weight": c.get("weight", 1), "detail": "%s: %s" % (scenario["name"], detail)})
    return out


def load_scenarios(folder):
    out = []
    for f in sorted(os.listdir(folder)):
        if f.endswith(".json"):
            with open(os.path.join(folder, f)) as fh:
                out.append(json.load(fh))
    return out
