# Measuring functions for CAD checks. Run under freecadcmd (import FreeCAD and Part work there).
# Measure whole regions with Boolean volumes and exact distances; never sample a few points.
# Each function takes shapes and numbers and returns a number or a bool. Units are the document's (mm).
import math

import FreeCAD  # noqa: F401  (available under freecadcmd)
import Part

V = FreeCAD.Vector
TOL_VOL = 1e-3  # mm^3 treated as zero volume (Boolean noise)


def fuse(solids):
    """One shape from the candidate's visible solids."""
    if not solids:
        raise ValueError("no solids")
    s = solids[0]
    for x in solids[1:]:
        s = s.fuse(x)
    return s


def interference(a, b):
    """Volume both shapes occupy (mm^3). 0 means no overlap."""
    try:
        return a.common(b).Volume
    except Part.OCCError:
        return float("inf")


def clearance(a, b):
    """Shortest distance between two shapes (mm). 0 when touching or overlapping."""
    return a.distToShape(b)[0]


def keeps_out(part, zone):
    """True when the part takes no volume inside a keep-out zone (a solid the author builds in the scene)."""
    return interference(part, zone) <= TOL_VOL


def fills(part, zone, share=0.999):
    """True when the part fills at least `share` of a zone solid (material that must be there)."""
    return zone.common(part).Volume >= share * zone.Volume


def cylinder_zone(radius, height, base, axis):
    """A cylinder solid, for keep-out and must-fill zones. base and axis are (x, y, z) tuples."""
    return Part.makeCylinder(radius, height, V(*base), V(*axis))


def box_zone(dx, dy, dz, corner):
    return Part.makeBox(dx, dy, dz, V(*corner))


def swept_ring(r_in, r_out, height, base, axis, start_deg, span_deg):
    """An annular sector solid: a guard band, a groove envelope, a cable path around a pulley."""
    outer = Part.makeCylinder(r_out, height, V(*base), V(*axis), span_deg)
    inner = Part.makeCylinder(r_in, height, V(*base), V(*axis), span_deg)
    ring = outer.cut(inner)
    ring.rotate(V(*base), V(*axis), start_deg)
    return ring


def through_access(part, radius, start, end):
    """True when a straight tool of `radius` from start to end passes without touching the part (tool, wrench, pin access)."""
    d = V(*end).sub(V(*start))
    tool = Part.makeCylinder(radius, d.Length, V(*start), d)
    return interference(part, tool) <= TOL_VOL


def min_wall(part, probe_faces=None):
    """Thinnest material between distinct faces, by distance between faces that do not share an edge.
    Slow on large parts; pass the faces that matter."""
    faces = probe_faces or part.Faces
    best = float("inf")
    for i, f in enumerate(faces):
        for g in faces[i + 1:]:
            if any(e1.isSame(e2) for e1 in f.Edges for e2 in g.Edges):
                continue
            best = min(best, f.distToShape(g)[0])
    return best


def hole_diameters(part, axis=(0, 0, 1), tol_deg=1.0):
    """Diameters of cylindrical faces whose axis is parallel to `axis` (holes and bosses)."""
    ax = V(*axis).normalize()
    out = []
    for f in part.Faces:
        s = f.Surface
        if isinstance(s, Part.Cylinder):
            ang = math.degrees(s.Axis.getAngle(ax))
            if min(ang, 180 - ang) <= tol_deg:
                out.append(round(2 * s.Radius, 4))
    return sorted(set(out))


def contact_area(a, b, gap=0.01):
    """Area of a's faces lying within `gap` of b: a bearing or seating face."""
    return sum(_face_on(f, b, gap) for f in a.Faces if f.distToShape(b)[0] <= gap)


def _face_on(face, other, gap):
    """Face area whose sample grid lies within gap of the other shape (fallback when the Boolean fails)."""
    u0, u1, v0, v1 = face.ParameterRange
    n, hit = 12, 0
    for i in range(n):
        for j in range(n):
            p = face.valueAt(u0 + (u1 - u0) * (i + .5) / n, v0 + (v1 - v0) * (j + .5) / n)
            if face.isInside(p, 1e-6, True) and other.distToShape(Part.Vertex(p))[0] <= gap:
                hit += 1
    return face.Area * hit / (n * n)


def extent_along(part, axis):
    """Length of the part's projection on an axis (mm)."""
    ax = V(*axis).normalize()
    vals = [ax.dot(v.Point) for v in part.Vertexes]
    return max(vals) - min(vals)
