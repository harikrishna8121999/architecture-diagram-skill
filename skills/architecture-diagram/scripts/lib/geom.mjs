// Small geometry helpers shared by the layout post-passes and the lint check.
export const segs = (pts) => pts.slice(1).map((p, i) => [pts[i], p]);

/** True when segment a-b enters rect r. pad > 0 shrinks the rect, pad < 0 grows it (Liang-Barsky clip). */
export function segRect(a, b, r, pad = 2) {
  const x0 = r.x + pad, y0 = r.y + pad, x1 = r.x + r.w - pad, y1 = r.y + r.h - pad;
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x - x0], [dx, x1 - a.x], [-dy, a.y - y0], [dy, y1 - a.y]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t1 - t0 > 1e-6;
}

/** Length of the stretch two axis-aligned segments share on the same line (0 if none). */
export function sharedLength([a, b], [c, d]) {
  const vert = (p, q) => Math.abs(p.x - q.x) < 0.5, hor = (p, q) => Math.abs(p.y - q.y) < 0.5;
  const span = (u1, u2, v1, v2) => Math.max(0, Math.min(Math.max(u1, u2), Math.max(v1, v2)) - Math.max(Math.min(u1, u2), Math.min(v1, v2)));
  if (vert(a, b) && vert(c, d) && Math.abs(a.x - c.x) < 0.5 && !(hor(a, b) || hor(c, d))) return span(a.y, b.y, c.y, d.y);
  if (hor(a, b) && hor(c, d) && Math.abs(a.y - c.y) < 0.5 && !(vert(a, b) || vert(c, d))) return span(a.x, b.x, c.x, d.x);
  return 0;
}
