// Checks the finished layout for problems a reader would notice.
const segs = (pts) => pts.slice(1).map((p, i) => [pts[i], p]);

function segRect(a, b, r, pad = 2) {
  // Liang-Barsky clip of segment a-b against rect shrunk by pad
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
function segSeg(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y));
  const o1 = o(a, b, c), o2 = o(a, b, d), o3 = o(c, d, a), o4 = o(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}
const overlap = (r, s, pad = 0) => r.x < s.x + s.w + pad && s.x < r.x + r.w + pad && r.y < s.y + s.h + pad && s.y < r.y + r.h + pad;

/** size: the final image size {width, height}; the shape check uses it because that is what a reader sees. */
export function lintLayout(L, spec, size = { width: L.width, height: L.height }) {
  const warnings = [];
  for (const e of L.edges) {
    for (const n of L.nodes) {
      if (n.id === e.from || n.id === e.to) continue;
      if (segs(e.points).some(([a, b]) => segRect(a, b, n))) warnings.push(`Edge ${e.from} -> ${e.to} passes through node "${n.id}". Try direction "${spec.direction === 'right' ? 'down' : 'right'}", reorder nodes, or put related nodes in a group.`);
    }
  }
  let crossings = 0;
  for (let i = 0; i < L.edges.length; i++)
    for (let j = i + 1; j < L.edges.length; j++)
      for (const [a, b] of segs(L.edges[i].points))
        for (const [c, d] of segs(L.edges[j].points)) if (segSeg(a, b, c, d)) crossings++;
  if (crossings > Math.max(2, L.edges.length / 4)) warnings.push(`${crossings} edge crossings. Reorder nodes in the spec (order is respected), group related nodes, or split the diagram.`);

  const labelBoxes = L.edges.filter((e) => e.labelBox).map((e) => ({ ...e.labelBox, id: e.from + '->' + e.to }));
  for (const lb of labelBoxes) {
    for (const n of L.nodes) if (overlap(lb, n)) warnings.push(`Label on edge ${lb.id} overlaps node "${n.id}". Shorten the label or use spacing "roomy".`);
  }
  for (let i = 0; i < labelBoxes.length; i++)
    for (let j = i + 1; j < labelBoxes.length; j++)
      if (overlap(labelBoxes[i], labelBoxes[j])) warnings.push(`Edge labels ${labelBoxes[i].id} and ${labelBoxes[j].id} overlap. Shorten them or use spacing "roomy".`);
  for (const n of L.nodes) if (n.m.lines.length > 2) warnings.push(`Node "${n.id}" label wraps to ${n.m.lines.length} lines. Keep labels to 1-3 words and move detail to "sublabel".`);
  for (const e of L.edges) if (e.m && e.m.lines.length > 1) warnings.push(`Edge ${e.from} -> ${e.to} label wraps. Keep edge labels to 1-3 words.`);

  const ratio = size.width / Math.max(1, size.height);
  if (ratio > 4.5) warnings.push(`Diagram is very wide (${ratio.toFixed(1)}:1). Try direction "down" or group nodes.`);
  if (ratio < 0.33) warnings.push(`Diagram is very tall (1:${(1 / ratio).toFixed(1)}). Try direction "right".`);
  return { warnings: [...new Set(warnings)], stats: { nodes: L.nodes.length, edges: L.edges.length, groups: L.groups.length, crossings, width: Math.round(L.width), height: Math.round(L.height) } };
}
