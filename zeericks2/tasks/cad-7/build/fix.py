s = open('generate.py', encoding='utf-8').read()
a = s.index('def hole_angles(s):')
b = s.index('def washer_count(s):')
new = '''def hole_angles(s):
    """Axis directions of any cross-wise cylindrical face, then a coarse sweep for passages drawn otherwise."""
    angles = []
    for face in s.Faces:
        axis = getattr(face.Surface, "Axis", None)
        if axis is not None and abs(axis.z) < 0.001:
            angles.append(round(math.degrees(math.atan2(axis.y, axis.x)) % 180, 3))
    return sorted(set(angles)) + list(range(0, 180, 3))


def open_line(s, z, a):
    """Cheap rejection: the pin axis and its edges must be empty before the exact cut is worth making."""
    return not any(inside(s, r, d, zz) for r in (0.0, 1.5, 2.8) for d in (a, a + 180) for zz in (z - 0.9, z, z + 0.9))


def pin_ok(s, n):
    """A 2 mm pin passes through the bolt inside the slot depth of the nut at both thickness extremes."""
    import Part
    low = T_MAX + n * WASHER + NUT - SLOT + PIN / 2
    high = T_MIN + n * WASHER + NUT - PIN / 2
    if high < low:
        return False
    angles = hole_angles(s)
    for z in levels(low - TOL, high + TOL, 0.02):
        if s.BoundBox.ZMax < z + PIN / 2 + 0.5:
            continue
        for a in angles:
            if not open_line(s, z, a):
                continue
            u = point(1, a, 0)
            pin = Part.makeCylinder(PIN / 2 - 0.001, 16, vec(-8 * u.x, -8 * u.y, z), u)
            if s.common(pin).Volume > 0.005:
                continue
            # A drilled passage, not a slot or a missing end: metal just beyond it along the axis.
            if inside(s, 2.0, a + 5, z - 1.9) and inside(s, 2.0, a + 5, z + 1.9):
                return True
    return False


'''
s = s[:a] + new + s[b:]
s = s.replace('''    def value(n):
        return 2 * runout_ok(s, n) + 2 * thread_ok(s, n) + 3 * pin_ok(s, n)
    if not hasattr(washer_count, "found"):
        washer_count.found = max(range(6), key=lambda n: (value(n), -n))''', '''    def value(n):
        return 2 * runout_ok(s, n) + 2 * thread_ok(s, n) + 3 * pin_ok(s, n)
    if not hasattr(washer_count, "found"):
        best, found = -1, 0
        for n in range(6):
            got = value(n)
            if got > best:
                best, found = got, n
            if got == 7:
                break
        washer_count.found = found''')
open('generate.py', 'w', encoding='utf-8', newline='\n').write(s)
