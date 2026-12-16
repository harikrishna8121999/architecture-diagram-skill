// Draws a laid-out diagram as SVG in the chosen theme.
import { makeShapes, polylinePath, smoothPath } from './shapes.mjs';
import { loadIcon } from './icons.mjs';
import { escapeXml, textWidth } from './text.mjs';
import { kindColor } from './themes.mjs';
import { LINE, groupLabelHeight } from './measure.mjs';

export const MARGIN = 40;

// Named group colours a spec may use ("color": "blue").
const NAMED = { blue: '#3b82f6', green: '#22c55e', purple: '#8b5cf6', orange: '#f97316', red: '#ef4444', teal: '#14b8a6', gray: '#64748b', pink: '#ec4899', yellow: '#eab308' };

// Vendor frame styles, modelled on the public AWS / GCP / Azure / Kubernetes diagram guidelines.
export const VENDOR_GROUPS = {
  'aws-cloud': { stroke: '#232f3e', icon: 'cloud' },
  'aws-account': { stroke: '#e7157b', icon: 'user' },
  'aws-region': { stroke: '#00a4a6', dash: '6 4', icon: 'flag' },
  'aws-az': { stroke: '#00a4a6', dash: '6 4' },
  'aws-vpc': { stroke: '#8c4fff', icon: 'cloud-cog' },
  'aws-subnet-public': { stroke: '#7aa116', fill: '#f2f6e8', icon: 'globe' },
  'aws-subnet-private': { stroke: '#00a4a6', fill: '#e6f6f7', icon: 'lock' },
  'aws-security-group': { stroke: '#dd344c' },
  'aws-autoscaling': { stroke: '#ed7100', dash: '6 4', icon: 'refresh-cw' },
  'gcp-project': { stroke: '#5f6368', fill: '#f8f9fa', icon: 'folder' },
  'gcp-region': { stroke: '#4285f4', dash: '6 4', icon: 'map-pin' },
  'gcp-zone': { stroke: '#4285f4', dash: '2 3' },
  'azure-subscription': { stroke: '#0078d4', icon: 'key' },
  'azure-resource-group': { stroke: '#0078d4', dash: '6 4', icon: 'boxes' },
  'azure-vnet': { stroke: '#0078d4', fill: '#f2f8fd', icon: 'network' },
  'k8s-cluster': { stroke: '#326ce5', icon: 'kubernetes' },
  'k8s-namespace': { stroke: '#326ce5', dash: '6 4' },
  onprem: { stroke: '#7d8998', icon: 'building' },
  boundary: { dash: '6 4' },
};

export function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return '#' + A.map((v, i) => Math.round(v * (1 - t) + B[i] * t).toString(16).padStart(2, '0')).join('');
}
const isHex = (c) => typeof c === 'string' && /^#[0-9a-f]{3,6}$/i.test(c);

function monogram(label) {
  const w = String(label).split(/[\s_-]+/).filter(Boolean);
  return ((w[0]?.[0] || '?') + (w[1]?.[0] || w[0]?.[1] || '')).toUpperCase();
}

function pointAt(pts, frac) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); segs.push(l); total += l; }
  let target = total * frac;
  for (let i = 0; i < segs.length; i++) {
    if (target <= segs[i] || i === segs.length - 1) {
      const t = segs[i] ? Math.min(1, target / segs[i]) : 0;
      return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t };
    }
    target -= segs[i];
  }
  return pts[0];
}

/** Drop near-duplicate and collinear points; tiny jogs look like glitches, and loop on curves. */
export function simplify(points, minSeg) {
  let pts = points.map((p) => ({ ...p }));
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = out[out.length - 1];
    if (Math.hypot(pts[i].x - p.x, pts[i].y - p.y) >= minSeg) out.push(pts[i]);
  }
  const last = pts[pts.length - 1];
  if (out.length > 1 && Math.hypot(last.x - out[out.length - 1].x, last.y - out[out.length - 1].y) < minSeg) out.pop();
  out.push(last);
  const res = [out[0]];
  for (let i = 1; i < out.length - 1; i++) {
    const a = res[res.length - 1], b = out[i], c = out[i + 1];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) > 1e-3 * (Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y) + 1)) res.push(b);
  }
  res.push(out[out.length - 1]);
  return res;
}

export function groupStyle(g, theme) {
  const base = theme.group;
  let stroke = base.stroke, fill = base.fill, dash = base.dash, icon = g.icon;
  const v = VENDOR_GROUPS[g.type];
  if (v && (theme.vendorGroups || g.type === 'boundary')) {
    stroke = v.stroke || stroke; dash = v.dash ?? dash; icon = icon || v.icon;
    fill = v.fill || (theme.vendorGroups ? 'none' : fill);
  }
  if (g.color) {
    const c = NAMED[g.color] || theme.palette[g.color] || (isHex(g.color) ? g.color : null);
    if (c && theme.vendorGroups !== false) { stroke = c; if (base.tintFill || theme.vendorGroups) fill = mix(c, theme.background, 0.93); }
  }
  return { stroke, fill, dash, icon, tab: !!(theme.vendorGroups && v && v.icon) };
}

export function renderSvg(L, spec, theme, opts = {}) {
  const S = makeShapes(theme);
  const f = theme.font;
  const family = `'${f.family}', ${f.fallback}`;
  const out = [];
  const defs = [];
  const text = (x, y, str, o = {}) =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="${escapeXml(family)}" font-size="${o.size || f.size}"${o.weight ? ` font-weight="${o.weight}"` : ''} fill="${o.color || f.color}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}>${escapeXml(str)}</text>`;
  // baseline for a line box of height lh starting at top
  const base = (top, size) => top + size * LINE / 2 + size * 0.35;

  // ---- frame: title, offsets, size ----
  const titleH = spec.title ? f.titleSize * 1.4 + (spec.subtitle ? f.size * 1.6 : 0) + 18 : 0;
  const ox = MARGIN, oy = MARGIN + titleH + (theme.group.labelOutside ? groupLabelHeight(theme) : 0);
  const kinds = [...new Set(L.nodes.map((n) => n.kind))].filter((k) => k !== 'default' && theme.palette[k]);
  const legendH = spec.legend && kinds.length ? 44 : 0;
  let W = Math.ceil(L.width + MARGIN * 2);
  if (spec.title) W = Math.max(W, Math.ceil(textWidth(spec.title, f.titleSize, f.file, true) + MARGIN * 2));
  const H = Math.ceil(oy + L.height + MARGIN + legendH);

  // ---- defs ----
  if (theme.node.shadow) defs.push('<filter id="shadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.10"/></filter>');
  if (theme.node.iconMono) defs.push('<filter id="mono"><feColorMatrix type="saturate" values="0"/></filter>');
  if (theme.grid) {
    const g = theme.grid;
    const cell = g.type === 'dots' ? `<circle cx="1" cy="1" r="1.1" fill="${g.color}"/>` : `<path d="M${g.size} 0H0V${g.size}" fill="none" stroke="${g.color}" stroke-width="1"/>`;
    defs.push(`<pattern id="grid" width="${g.size}" height="${g.size}" patternUnits="userSpaceOnUse">${cell}</pattern>`);
  }

  out.push(`<rect width="${W}" height="${H}" fill="${theme.background}"/>`);
  if (theme.grid) out.push(`<rect width="${W}" height="${H}" fill="url(#grid)"/>`);

  if (spec.title) {
    out.push(text(MARGIN, MARGIN + f.titleSize, spec.title, { size: f.titleSize, weight: 700 }));
    if (spec.subtitle) out.push(text(MARGIN, MARGIN + f.titleSize * 1.4 + f.size * 1.1, spec.subtitle, { color: f.muted }));
  }
  out.push(`<g transform="translate(${ox},${oy})">`);

  // ---- groups (outer first) ----
  // Frames now, titles later: titles go on top of edges so an entering edge never hides them.
  const gl = groupLabelHeight(theme);
  const groupTitles = [];
  for (const g of [...L.groups].sort((a, b) => a.depth - b.depth)) {
    const st = groupStyle(g, theme);
    out.push(`<g data-id="${escapeXml(g.id)}">`);
    out.push(S.rect(g.x, g.y, g.w, g.h, { radius: theme.group.radius, fill: st.fill, stroke: st.stroke, strokeWidth: theme.group.strokeWidth, dash: st.dash }));
    const ls = theme.group.labelSize;
    let lx = g.titleX ?? g.x + 12;
    const ly = theme.group.labelOutside ? g.y - gl + 4 : g.y + 6;
    const t = [];
    const x0 = lx;
    if (st.tab) {
      t.push(S.rect(g.x, g.y, 26, 26, { fill: st.stroke }));
      const ic = loadIcon(st.icon, { tint: '#ffffff', mono: true });
      if (ic) t.push(`<image href="${ic.dataUri}" x="${g.x + 5}" y="${g.y + 5}" width="16" height="16"/>`);
      lx = g.x + 34;
    } else if (st.icon) {
      const ic = loadIcon(st.icon, { tint: theme.group.labelColor, mono: true });
      if (ic) { t.push(`<image href="${ic.dataUri}" x="${lx}" y="${ly + (gl - 14 - ls) / 2 + 2}" width="${ls + 2}" height="${ls + 2}"/>`); lx += ls + 8; }
    }
    if (g.label) {
      const tw = textWidth(g.label, ls, f.file, true);
      const bg = st.fill && st.fill !== 'none' && !theme.group.labelOutside ? st.fill : theme.background;
      // backing plate in the frame's own colour hides edges that pass under the title
      t.unshift(`<rect x="${(st.tab ? lx : x0) - 4}" y="${ly + 2 + (st.tab ? 2 : 0)}" width="${tw + 8 + (st.tab ? 0 : lx - x0)}" height="${ls * LINE + 2}" rx="3" fill="${bg}"/>`);
      t.push(text(lx, base(ly + (st.tab ? 2 : 0), ls), g.label, { size: ls, weight: 600, color: theme.group.labelColor }));
    }
    groupTitles.push(t.join(''));
    out.push('</g>');
  }

  // ---- nodes ----
  const tintFor = (accent) => {
    const t = theme.node.iconTint;
    return t === 'kind' ? accent : t === 'text' ? f.color : t === 'white' ? '#ffffff' : t;
  };
  const placeIcon = (n, x, y, size, accent, tile) => {
    // tile: draw a coloured rounded square behind generic icons (AWS-style)
    const ic = n.icon ? loadIcon(n.icon, { tint: tile ? '#ffffff' : tintFor(accent), mono: !!theme.node.iconMono }) : null;
    if (!ic) {
      const s = [];
      s.push(S.rect(x, y, size, size, { radius: size * 0.22, fill: theme.node.iconMono ? 'none' : mix(accent, theme.background, tile ? 0 : 0.85), stroke: theme.node.iconMono ? f.color : 'none', strokeWidth: 1 }));
      s.push(text(x + size / 2, y + size / 2 + size * 0.14, monogram(n.label), { size: Math.round(size * 0.4), weight: 700, anchor: 'middle', color: tile ? '#ffffff' : theme.node.iconMono ? f.color : accent }));
      return s.join('');
    }
    const filter = theme.node.iconMono && ic.set !== 'generic' && ic.set !== 'brands' ? ' filter="url(#mono)"' : '';
    if (tile && ic.monochrome) {
      const pad = size * 0.2;
      return S.rect(x, y, size, size, { radius: size * 0.12, fill: accent }) + `<image href="${ic.dataUri}" x="${x + pad}" y="${y + pad}" width="${size - pad * 2}" height="${size - pad * 2}"/>`;
    }
    return `<image href="${ic.dataUri}" x="${x}" y="${y}" width="${size}" height="${size}"${filter}/>`;
  };

  const nodeFill = (accent) => {
    const nf = theme.node.fill;
    if (nf === 'kind' || nf === 'kind-pastel') return accent;
    return nf;
  };

  for (const n of L.nodes) {
    const m = n.m;
    const accent = kindColor(theme, n.kind);
    const N = theme.node;
    out.push(`<g data-id="${escapeXml(n.id)}">`);
    const weight = f.weight >= 500 ? f.weight : null;
    if (N.style === 'card') {
      out.push(S.rect(n.x, n.y, n.w, n.h, { radius: N.radius, fill: nodeFill(accent), stroke: N.stroke, strokeWidth: N.strokeWidth, filter: N.shadow ? 'url(#shadow)' : null }));
      const ib = m.iconBox;
      const ix = n.x + N.padding, iy = n.y + (n.h - ib) / 2;
      const vendor = n.icon && !/^(generic|brands|custom):/.test(n.icon);
      if (vendor) {
        // vendor icons already carry their own coloured tile
        out.push(placeIcon(n, ix + (ib - (ib - 4)) / 2, iy + 2, ib - 4, accent, false));
      } else if (N.iconBox === 'badge') {
        out.push(S.rect(ix, iy, ib, ib, { radius: 8, fill: mix(accent, theme.background, 0.88) }));
        out.push(placeIcon(n, ix + (ib - N.iconSize) / 2, iy + (ib - N.iconSize) / 2, N.iconSize, accent, false));
      } else {
        out.push(placeIcon(n, ix + (ib - N.iconSize) / 2, iy + (ib - N.iconSize) / 2, N.iconSize, accent, false));
      }
      const tx = ix + ib + 10;
      const blockH = m.lines.length * m.size * LINE + m.subLines.length * m.sub * LINE;
      let ty = n.y + (n.h - blockH) / 2;
      for (const l of m.lines) { out.push(text(tx, base(ty, m.size), l, { size: m.size, weight })); ty += m.size * LINE; }
      for (const l of m.subLines) { out.push(text(tx, base(ty, m.sub), l, { size: m.sub, color: f.muted })); ty += m.sub * LINE; }
    } else if (N.style === 'icon') {
      const ix = n.x + (n.w - N.iconSize) / 2;
      out.push(placeIcon(n, ix, n.y, N.iconSize, accent, N.iconBox === 'tile'));
      let ty = n.y + N.iconSize + 8;
      const cx = n.x + n.w / 2;
      for (const l of m.lines) { out.push(text(cx, base(ty, m.size), l, { size: m.size, weight, anchor: 'middle' })); ty += m.size * LINE; }
      for (const l of m.subLines) { out.push(text(cx, base(ty, m.sub), l, { size: m.sub, color: f.muted, anchor: 'middle' })); ty += m.sub * LINE; }
    } else {
      // sticky note
      out.push(S.rect(n.x, n.y, n.w, n.h, { radius: N.radius, fill: nodeFill(accent), stroke: N.stroke, strokeWidth: N.strokeWidth, filter: N.shadow ? 'url(#shadow)' : null }));
      const blockH = N.iconSize + 8 + m.lines.length * m.size * LINE + m.subLines.length * m.sub * LINE;
      let ty = n.y + (n.h - blockH) / 2;
      const cx = n.x + n.w / 2;
      out.push(placeIcon(n, cx - N.iconSize / 2, ty, N.iconSize, mix(accent, '#000000', 0.55), false));
      ty += N.iconSize + 8;
      for (const l of m.lines) { out.push(text(cx, base(ty, m.size), l, { size: m.size, weight, anchor: 'middle' })); ty += m.size * LINE; }
      for (const l of m.subLines) { out.push(text(cx, base(ty, m.sub), l, { size: m.sub, color: f.muted, anchor: 'middle' })); ty += m.sub * LINE; }
    }
    out.push('</g>');
  }

  // ---- edges (on top of nodes, so arrow tips stay visible) ----
  const E = theme.edge;
  const labels = [];
  for (const e of L.edges) {
    if (e.points.length < 2) continue;
    const pts = simplify(e.points, E.curve ? 14 : 3);
    const AL = 9 + E.width * 1.5; // arrow length grows a little with line width
    const heads = [];
    const trim = (arr, atEnd) => {
      const a = atEnd ? arr[arr.length - 1] : arr[0];
      const b = atEnd ? arr[arr.length - 2] : arr[1];
      const len = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const ux = (a.x - b.x) / len, uy = (a.y - b.y) / len;
      heads.push({ tip: { ...a }, ux, uy });
      if (E.arrow === 'triangle') { a.x -= ux * AL * 0.85; a.y -= uy * AL * 0.85; }
    };
    if (e.arrow === 'end' || e.arrow === 'both') trim(pts, true);
    if (e.arrow === 'start' || e.arrow === 'both') trim(pts, false);
    const d = E.curve ? smoothPath(pts) : polylinePath(pts, E.cornerRadius);
    const dash = e.style === 'dashed' ? '7 5' : e.style === 'dotted' ? '1.5 4' : null;
    out.push(`<g data-id="${e.id}">`);
    out.push(S.path(d, { stroke: E.color, strokeWidth: E.width, dash }));
    for (const h of heads) {
      const { tip, ux, uy } = h;
      const px = -uy, py = ux, wing = AL * 0.5;
      const back = { x: tip.x - ux * AL, y: tip.y - uy * AL };
      const p1 = { x: back.x + px * wing, y: back.y + py * wing }, p2 = { x: back.x - px * wing, y: back.y - py * wing };
      if (E.arrow === 'triangle') out.push(S.polygon([tip, p1, p2], { fill: E.color, stroke: E.color, strokeWidth: 1 }));
      else out.push(S.path(polylinePath([p1, tip, p2]), { stroke: E.color, strokeWidth: E.width }));
    }
    out.push('</g>');
    // label + step badge positions
    let lb = e.labelBox;
    if (e.m && !lb) { const mp = pointAt(e.points, 0.5); lb = { x: mp.x - e.m.w / 2, y: mp.y - e.m.h / 2, w: e.m.w, h: e.m.h }; }
    labels.push({ e, lb });
  }
  for (const { e, lb } of labels) {
    if (lb && e.m) {
      out.push(S.rect(lb.x, lb.y, lb.w, lb.h, { radius: Math.min(8, lb.h / 2), fill: E.labelBg, stroke: E.labelBorder || 'none', strokeWidth: 1, roughness: 0.4 }));
      let ty = lb.y + 3;
      for (const l of e.m.lines) { out.push(text(lb.x + lb.w / 2, base(ty, e.m.size), l, { size: e.m.size, color: E.labelColor, anchor: 'middle' })); ty += e.m.size * LINE; }
    }
    if (e.step != null) {
      const c = lb ? { x: lb.x - 12, y: lb.y + lb.h / 2 } : pointAt(e.points, 0.5);
      const col = theme.palette.default === E.color ? f.color : (theme.name === 'clean' || theme.name === 'cloud' ? '#2563eb' : f.color);
      out.push(S.circle(c.x, c.y, 10, { fill: col, stroke: col }));
      out.push(text(c.x, c.y + 4, String(e.step), { size: 11, weight: 700, anchor: 'middle', color: theme.background === '#0d3b66' ? '#0d3b66' : '#ffffff' }));
    }
  }
  out.push(...groupTitles);
  out.push('</g>');

  // ---- legend ----
  if (legendH) {
    let lx = MARGIN;
    const ly = H - MARGIN / 2 - 22;
    for (const k of kinds) {
      out.push(S.rect(lx, ly, 14, 14, { radius: 3, fill: theme.palette[k], stroke: theme.node.stroke === 'none' ? 'none' : theme.node.stroke, strokeWidth: 1 }));
      out.push(text(lx + 20, ly + 11.5, k, { size: f.size - 1, color: f.muted }));
      lx += 20 + textWidth(k, f.size - 1, f.file) + 22;
    }
  }

  const font = opts.webfont !== false && f.webfont
    ? `<style>@import url('https://fonts.googleapis.com/css2?family=${f.webfont}&amp;display=swap');</style>`
    : '';
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${font}<defs>${defs.join('')}</defs>${out.join('')}</svg>\n`,
    width: W, height: H, offset: { x: ox, y: oy },
  };
}
