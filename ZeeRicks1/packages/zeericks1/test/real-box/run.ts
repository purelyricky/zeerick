// Runs the real rehearsal in the real box: bun test/real-box/run.ts PACKAGE_DIR WORK_DIR [TYPE] [SMOKE_RECORD]
import { dockerBox } from "../../src/box"
import { rehearse } from "../../src/delivery/rehearsal"
import { loadType } from "../../src/types"
const type = loadType(process.argv[4] ?? "cad-freecad")
const r = await rehearse({ type, box: dockerBox(type), packageDir: process.argv[2]!, workDir: process.argv[3]!, smokeRecord: process.argv[5], log: (l) => console.log(l) })
console.log(JSON.stringify({ type: type.id, passed: r.passed, digest: r.digest, failures: r.failures.map((f) => f.slice(0, 900)) }, null, 2))
for (const s of r.runs) if (s.step === "compile" || s.step === "smoke") console.log(`${s.step.padEnd(8)} ${s.who.padEnd(10)} exit ${s.exit}  ${s.seconds}s`)
for (const [k, v] of Object.entries(r.rewards)) console.log(k.padEnd(12), v ? `reward ${v.reward} category ${v.failure_category} failed ${JSON.stringify(v.info.failed)}` : "none")
