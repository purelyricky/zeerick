/**
 * Where design rules that a first draft tends to skip are usually found, per domain of work. They steer which
 * passages are read for rule cards; they are search queries, not rules, and carry no numbers.
 */
export const TOPICS: Record<string, string[]> = {
  cad: [
    "shaft shoulder fillet radius at a rolling bearing seat",
    "bearing seat tolerance and fit on the shaft depending on load",
    "minimum thread engagement length of a screw in a tapped hole",
    "bolt edge distance and spacing in a bolted joint",
    "key and keyway length and hub length for torque transmission",
    "retaining ring groove depth and distance to the shaft end",
    "interference fit hub dimensions and permissible pressure",
    "compression spring buckling and guide clearance",
    "seal and O-ring groove dimensions and surface finish",
    "slender column or push rod buckling safety",
    "washer, counterbore and wrench clearance around a bolt head",
    "gear rim thickness and minimum number of teeth without undercut",
  ],
}

export const topicsFor = (domain: string) => TOPICS[domain] ?? []
