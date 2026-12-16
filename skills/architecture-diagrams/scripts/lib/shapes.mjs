// Two drawing back-ends with one API: crisp SVG, or hand-drawn via rough.js.
import rough from 'roughjs';
import { escapeXml } from './text.mjs';

const r1 = (n) => Math.round(n * 10) / 10;

function hashSeed(str) {
  let h = 2166136261;
  for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) % 2 ** 31 || 1;
}

export function roundedRectPath(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (!r) return `M${r1(x)},${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`;
  return `M${r1(x + r)},${r1(y)}H${r1(x + w - r)}Q${r1(x + w)},${r1(y)} ${r1(x + w)},${r1(y + r)}V${r1(y + h - r)}Q${r1(x + w)},${r1(y + h)} ${r1(x + w - r)},${r1(y + h)}H${r1(x + r)}Q${r1(x)},${r1(y + h)} ${r1(x)},${r1(y + h - r)}V${r1(y + r)}Q${r1(x)},${r1(y)} ${r1(x + r)},${r1(y)}Z`;
}

/** Polyline with rounded bends (radius 0 = sharp). */
export function polylinePath(pts, radius = 0) {
  if (pts.length < 2) return '';
  let d = `M${r1(pts[0].x)},${r1(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i - 1], c = pts[i], n = pts[i + 1];
    const l1 = Math.hypot(c.x - p.x, c.y - p.y), l2 = Math.hypot(n.x - c.x, n.y - c.y);
    const r = Math.min(radius, l1 / 2, l2 / 2);
    if (r < 1) { d += `L${r1(c.x)},${r1(c.y)}`; continue; }
    const a = { x: c.x - ((c.x - p.x) / l1) * r, y: c.y - ((c.y - p.y) / l1) * r };
    const b = { x: c.x + ((n.x - c.x) / l2) * r, y: c.y + ((n.y - c.y) / l2) * r };
    d += `L${r1(a.x)},${r1(a.y)}Q${r1(c.x)},${r1(c.y)} ${r1(b.x)},${r1(b.y)}`;
  }
  const last = pts[pts.length - 1];
  return d + `L${r1(last.x)},${r1(last.y)}`;
}

/** Smooth curve through points (Catmull-Rom to cubic Bezier). */
export function smoothPath(pts) {
  if (pts.length < 3) return polylinePath(pts);
  let d = `M${r1(pts[0].x)},${r1(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C${r1(c1.x)},${r1(c1.y)} ${r1(c2.x)},${r1(c2.y)} ${r1(p2.x)},${r1(p2.y)}`;
  }
  return d;
}

const attrs = (o) => Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}="${escapeXml(v)}"`).join(' ');

export function makeShapes(theme) {
  const R = theme.rough;
  if (!R) {
    return {
      rough: false,
      rect: (x, y, w, h, o = {}) => `<path ${attrs({ d: roundedRectPath(x, y, w, h, o.radius || 0), fill: o.fill || 'none', stroke: o.stroke || 'none', 'stroke-width': o.strokeWidth, 'stroke-dasharray': o.dash, filter: o.filter })}/>`,
      path: (d, o = {}) => `<path ${attrs({ d, fill: o.fill || 'none', stroke: o.stroke || 'none', 'stroke-width': o.strokeWidth, 'stroke-dasharray': o.dash, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })}/>`,
      polygon: (pts, o = {}) => `<polygon ${attrs({ points: pts.map((p) => r1(p.x) + ',' + r1(p.y)).join(' '), fill: o.fill || 'none', stroke: o.stroke || 'none', 'stroke-width': o.strokeWidth, 'stroke-linejoin': 'round' })}/>`,
      circle: (cx, cy, r, o = {}) => `<circle ${attrs({ cx: r1(cx), cy: r1(cy), r: r1(r), fill: o.fill || 'none', stroke: o.stroke || 'none', 'stroke-width': o.strokeWidth })}/>`,
    };
  }
  const gen = rough.generator();
  // rough.js drops dash settings in toPaths(), so the dash pattern is re-applied to stroke paths here.
  const draw = (drawable, dash) => gen.toPaths(drawable).map((p) => `<path ${attrs({ d: p.d, fill: p.fill || 'none', stroke: p.stroke || 'none', 'stroke-width': p.strokeWidth, 'stroke-dasharray': p.stroke && p.stroke !== 'none' && (!p.fill || p.fill === 'none') ? dash : null, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })}/>`).join('');
  const opts = (o, seedKey) => ({
    roughness: o.roughness ?? R.roughness, bowing: R.bowing, seed: hashSeed(seedKey),
    stroke: o.stroke && o.stroke !== 'none' ? o.stroke : 'none', strokeWidth: o.strokeWidth || 1,
    fill: o.fill && o.fill !== 'none' ? o.fill : undefined, fillStyle: o.fillStyle || R.fillStyle,
    hachureGap: R.hachureGap, hachureAngle: R.hachureAngle, fillWeight: R.fillWeight ?? 1,
    strokeLineDash: o.dash ? o.dash.split(/\s+/).map(Number) : undefined,
    disableMultiStroke: !!o.dash, preserveVertices: true,
  });
  return {
    rough: true,
    rect: (x, y, w, h, o = {}) => draw(gen.path(roundedRectPath(x, y, w, h, o.radius || 0), opts(o, 'r' + x + y + w)), o.dash),
    path: (d, o = {}) => draw(gen.path(d, opts({ ...o, fill: o.fill }, 'p' + d.slice(0, 40))), o.dash),
    polygon: (pts, o = {}) => draw(gen.polygon(pts.map((p) => [p.x, p.y]), opts({ ...o, fillStyle: 'solid', roughness: 0.6 }, 'g' + pts[0].x + pts[0].y))),
    circle: (cx, cy, r, o = {}) => draw(gen.circle(cx, cy, r * 2, opts({ ...o, fillStyle: 'solid' }, 'c' + cx + cy))),
  };
}
