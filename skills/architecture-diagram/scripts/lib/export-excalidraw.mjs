// Exports an editable .excalidraw file (open at excalidraw.com, or in the VS Code / Obsidian plugins).
import { nodeIconSvg, b64 } from './node-art.mjs';
import { kindColor } from './themes.mjs';
import { groupStyle, mix, simplify } from './render-svg.mjs';

let n = 0;
const uid = (p) => p + '_' + (++n).toString(36) + Math.random().toString(36).slice(2, 7);
const seed = () => Math.floor(Math.random() * 2 ** 31);

function base(type, x, y, w, h, o = {}) {
  return {
    id: o.id || uid(type), type, x, y, width: w, height: h, angle: 0,
    strokeColor: o.stroke ?? '#1e1e1e', backgroundColor: o.fill ?? 'transparent',
    fillStyle: o.fillStyle || 'solid', strokeWidth: o.strokeWidth ?? 1, strokeStyle: o.strokeStyle || 'solid',
    roughness: o.roughness ?? 0, opacity: 100, groupIds: o.groupIds || [], frameId: null,
    roundness: o.round ? { type: 3 } : null, seed: seed(), version: 1, versionNonce: seed(), isDeleted: false,
    boundElements: o.boundElements || [], updated: Date.now(), link: null, locked: false,
  };
}

function textEl(x, y, str, o = {}) {
  const size = o.size || 16;
  const lines = String(str).split('\n');
  const width = o.width ?? Math.max(...lines.map((l) => l.length)) * size * 0.55;
  const height = lines.length * size * 1.25;
  return {
    ...base('text', o.align === 'center' ? x - width / 2 : x, y, width, height, { stroke: o.color || '#1e1e1e', groupIds: o.groupIds, id: o.id }),
    text: str, originalText: str, fontSize: size, fontFamily: o.family || 5,
    textAlign: o.align || 'left', verticalAlign: o.valign || 'top', containerId: o.containerId || null,
    autoResize: true, lineHeight: 1.25,
  };
}

export function toExcalidraw(L, spec, theme, offset) {
  const ox = offset.x, oy = offset.y;
  const hand = !!theme.rough || theme.name === 'whiteboard';
  const family = hand ? 5 : 6; // 5 = Excalifont (hand-drawn), 6 = Nunito (clean)
  const roughness = theme.rough ? 1 : 0;
  const els = [];
  const files = {};
  const byId = new Map();

  if (spec.title) els.push(textEl(40, 30, spec.title, { size: 28, family }));

  for (const g of [...L.groups].sort((a, b) => a.depth - b.depth)) {
    const st = groupStyle(g, theme);
    const r = base('rectangle', g.x + ox, g.y + oy, g.w, g.h, {
      stroke: st.stroke, fill: st.fill === 'none' ? 'transparent' : st.fill, strokeStyle: st.dash ? 'dashed' : 'solid', roughness, round: theme.group.radius > 0,
    });
    els.push(r);
    byId.set(g.id, r);
    els.push(textEl((g.titleX ?? g.x + 12) + ox, g.y + oy + (theme.group.labelOutside ? -26 : 8), g.label, { size: 16, family, color: theme.group.labelColor }));
  }

  for (const node of L.nodes) {
    const gid = uid('node');
    const accent = kindColor(theme, node.kind);
    const N = theme.node;
    const x = node.x + ox, y = node.y + oy;
    const art = nodeIconSvg(node, theme);
    const fileId = uid('file');
    files[fileId] = { mimeType: 'image/svg+xml', id: fileId, dataURL: 'data:image/svg+xml;base64,' + b64(art.svg), created: Date.now(), lastRetrieved: Date.now() };
    const label = node.label + (node.sublabel ? '\n' + node.sublabel : '');
    let shape;
    if (N.style === 'icon') {
      const s = N.iconSize;
      shape = base('rectangle', x + (node.w - s) / 2, y, s, s, { stroke: 'transparent', fill: 'transparent', groupIds: [gid] });
      els.push(shape);
      els.push({ ...base('image', x + (node.w - s) / 2, y, s, s, { groupIds: [gid] }), fileId, status: 'saved', scale: [1, 1], crop: null });
      els.push(textEl(x + node.w / 2, y + s + 6, label, { size: 15, family, align: 'center', groupIds: [gid] }));
    } else {
      const fill = N.fill === 'kind' || N.fill === 'kind-pastel' ? accent : N.fill;
      shape = base('rectangle', x, y, node.w, node.h, {
        stroke: N.stroke === 'none' ? 'transparent' : N.stroke, fill, roughness, round: N.radius > 4, groupIds: [gid],
        fillStyle: theme.rough ? 'hachure' : 'solid', strokeWidth: Math.max(1, N.strokeWidth),
      });
      els.push(shape);
      if (N.style === 'sticky') {
        els.push({ ...base('image', x + node.w / 2 - 12, y + 14, 24, 24, { groupIds: [gid] }), fileId, status: 'saved', scale: [1, 1], crop: null });
        els.push(textEl(x + node.w / 2, y + 46, label, { size: 18, family, align: 'center', groupIds: [gid] }));
      } else {
        const s = N.iconSize;
        els.push({ ...base('image', x + N.padding, y + (node.h - s) / 2, s, s, { groupIds: [gid] }), fileId, status: 'saved', scale: [1, 1], crop: null });
        els.push(textEl(x + N.padding + s + 14, y + node.h / 2 - (node.sublabel ? 20 : 10), label, { size: 16, family, groupIds: [gid] }));
      }
    }
    byId.set(node.id, shape);
  }

  for (const e of L.edges) {
    if (e.points.length < 2) continue;
    const pts = simplify(e.points, 3).map((p) => ({ x: p.x + ox, y: p.y + oy }));
    const x0 = pts[0].x, y0 = pts[0].y;
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const a = base('arrow', x0, y0, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), {
      stroke: theme.edge.color, strokeWidth: Math.max(1, theme.edge.width), roughness,
      strokeStyle: e.style === 'solid' ? 'solid' : e.style, round: false,
    });
    Object.assign(a, {
      points: pts.map((p) => [p.x - x0, p.y - y0]),
      lastCommittedPoint: null,
      startBinding: byId.has(e.from) ? { elementId: byId.get(e.from).id, focus: 0, gap: 4 } : null,
      endBinding: byId.has(e.to) ? { elementId: byId.get(e.to).id, focus: 0, gap: 4 } : null,
      startArrowhead: e.arrow === 'start' || e.arrow === 'both' ? 'arrow' : null,
      endArrowhead: e.arrow === 'end' || e.arrow === 'both' ? 'arrow' : null,
      elbowed: false,
    });
    for (const end of [e.from, e.to]) byId.get(end)?.boundElements.push({ id: a.id, type: 'arrow' });
    els.push(a);
    if (e.label || e.step != null) {
      const t = textEl(0, 0, [e.step != null ? e.step + '.' : '', e.label || ''].filter(Boolean).join(' '), { size: 14, family, align: 'center', valign: 'middle', containerId: a.id, color: theme.edge.labelColor });
      const lb = e.labelBox;
      if (lb) { t.x = lb.x + ox; t.y = lb.y + oy; }
      a.boundElements.push({ id: t.id, type: 'text' });
      els.push(t);
    }
  }
  return {
    type: 'excalidraw', version: 2, source: 'https://github.com/harikrishna8121999/architecture-diagram-skill',
    elements: els,
    appState: { viewBackgroundColor: theme.background, gridSize: null },
    files,
  };
}
