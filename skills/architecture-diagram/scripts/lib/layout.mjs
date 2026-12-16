// Turns the spec into absolute coordinates with ELK (Eclipse Layout Kernel).
// The model never writes coordinates: ELK places nodes, nests groups and routes edges.
import ELK from 'elkjs/lib/elk.bundled.js';
import { measureNode, measureEdgeLabel, groupLabelHeight, LINE } from './measure.mjs';
import { textWidth } from './text.mjs';
import { groupStyle } from './render-svg.mjs';
import { segs, segRect, sharedLength, countCrossings } from './geom.mjs';

const DIR = { right: 'RIGHT', down: 'DOWN', left: 'LEFT', up: 'UP' };
// Gaps in px. "normal" is tuned so labels on edges between layers have room.
const SPACING = {
  // "layer" is the gap between columns. An edge label adds its own column in that gap,
  // so labelled gaps end up about twice as wide: keep this value modest.
  compact: { node: 28, layer: 36, edge: 12 },
  normal: { node: 44, layer: 52, edge: 16 },
  roomy: { node: 64, layer: 84, edge: 24 },
};

// ELK ignores node model order inside groups (INCLUDE_CHILDREN), so the spec order is passed
// as start positions and kept with semi-interactive crossing minimisation. Keeping the order can
// cost crossings when the spec order is poor: then the free layout wins.
export async function layoutDiagram(spec, theme) {
  const kept = await layoutOnce(spec, theme, true);
  const c = countCrossings(kept.edges);
  if (c === 0) return { ...kept, orderKept: true };
  const free = await layoutOnce(spec, theme, false);
  return countCrossings(free.edges) < c ? { ...free, orderKept: false } : { ...kept, orderKept: true };
}

async function layoutOnce(spec, theme, keepOrder) {
  const sp = SPACING[spec.spacing];
  const routing = (spec.routing || theme.edge.routing).toUpperCase();
  const gl = groupLabelHeight(theme);
  const outside = theme.group.labelOutside;

  const nodeInfo = new Map();
  // Icon-style nodes: edges meet the icon, not the label text below it.
  // Each edge end gets its own port, so edges never share a line. Two passes:
  // pass 1 lets ELK pick the port order on each side, pass 2 packs the ports onto the icon in that order.
  const usePorts = theme.node.style === 'icon';
  const [IN_SIDE, OUT_SIDE] = { right: ['WEST', 'EAST'], left: ['EAST', 'WEST'], down: ['NORTH', 'SOUTH'], up: ['SOUTH', 'NORTH'] }[spec.direction];
  const nodeIds = new Set(spec.nodes.map((n) => n.id));
  const portsOf = new Map(); // node id -> [{ id, side }]
  const portId = (e, end) => `${end === 's' ? e.from : e.to}__${e.id}__${end}`;
  if (usePorts) {
    const add = (nid, p) => { if (!portsOf.has(nid)) portsOf.set(nid, []); portsOf.get(nid).push(p); };
    for (const e of spec.edges) {
      if (nodeIds.has(e.from)) add(e.from, { id: portId(e, 's'), side: OUT_SIDE, other: e.to });
      if (nodeIds.has(e.to)) add(e.to, { id: portId(e, 't'), side: IN_SIDE, other: e.from });
    }
  }
  let placement = null; // port id -> {x, y}; null in pass 1
  const elkNode = (n) => {
    const m = measureNode(n, theme);
    nodeInfo.set(n.id, m);
    const out = { id: n.id, width: m.w, height: m.h };
    if (keepOrder) {
      const p = spec.nodes.indexOf(n) * 1000; // same value on both axes, so it works in every direction
      out.layoutOptions = { 'elk.position': `(${p}, ${p})` };
    }
    const ps = portsOf.get(n.id);
    if (ps) {
      out.layoutOptions = { ...out.layoutOptions, 'elk.portConstraints': placement ? 'FIXED_POS' : 'FIXED_SIDE' };
      out.ports = ps.map((p) => ({ id: p.id, ...(placement?.get(p.id) || { x: 0, y: 0 }), width: 0, height: 0, layoutOptions: { 'elk.port.side': p.side } }));
    }
    return out;
  };
  const src = (e) => (usePorts && nodeIds.has(e.from) ? portId(e, 's') : e.from);
  const dst = (e) => (usePorts && nodeIds.has(e.to) ? portId(e, 't') : e.to);

  const build = () => {
  const groupsById = new Map(spec.groups.map((g) => [g.id, { ...g, children: [] }]));
  const roots = [];
  // Keep spec order: ELK's model-order option uses it to break ties.
  const usedGroups = new Set();
  const markUsed = (gid) => { while (gid && !usedGroups.has(gid)) { usedGroups.add(gid); gid = groupsById.get(gid).parent; } };
  for (const n of spec.nodes) markUsed(n.group);

  const groupNode = (g) => {
    const labelW = textWidth(g.label, theme.group.labelSize, theme.font.file, true) + 48;
    return {
      id: g.id,
      layoutOptions: {
        'elk.padding': `[top=${outside ? 24 : gl + 10},left=24,bottom=24,right=24]`,
        'elk.nodeSize.constraints': 'MINIMUM_SIZE',
        'elk.nodeSize.minimum': `(${Math.ceil(labelW)}, 60)`,
      },
      children: [],
    };
  };
  const elkGroups = new Map();
  for (const g of spec.groups) if (usedGroups.has(g.id)) elkGroups.set(g.id, groupNode(g));
  // Place nodes and groups in reading order: a group enters its parent where its first node appears.
  // ELK's model order (used for tie-breaks and cycle breaking) then follows the spec's node order.
  const placed = new Set();
  const placeGroup = (gid) => {
    if (!gid || placed.has(gid)) return;
    const g = groupsById.get(gid);
    placeGroup(g.parent);
    placed.add(gid);
    (g.parent ? elkGroups.get(g.parent).children : roots).push(elkGroups.get(gid));
  };
  for (const n of spec.nodes) {
    placeGroup(n.group);
    (n.group ? elkGroups.get(n.group).children : roots).push(elkNode(n));
  }

  const edgeInfo = new Map();
  const edges = spec.edges.map((e) => {
    const lab = measureEdgeLabel(e.label, theme);
    edgeInfo.set(e.id, lab);
    const out = { id: e.id, sources: [src(e)], targets: [dst(e)] };
    if (lab) out.labels = [{ id: e.id + '_l', text: e.label, width: lab.w, height: lab.h }];
    return out;
  });

  const SHARED = ["elk.spacing.nodeNode","elk.layered.spacing.nodeNodeBetweenLayers","elk.spacing.edgeNode","elk.spacing.edgeEdge","elk.layered.spacing.edgeNodeBetweenLayers","elk.layered.spacing.edgeEdgeBetweenLayers","elk.spacing.edgeLabel","elk.spacing.componentComponent"];
  if (keepOrder) SHARED.push('elk.layered.crossingMinimization.semiInteractive');
  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': DIR[spec.direction],
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.edgeRouting': routing,
      'elk.spacing.nodeNode': String(sp.node),
      'elk.layered.spacing.nodeNodeBetweenLayers': String(sp.layer),
      'elk.spacing.edgeNode': String(sp.edge + 6),
      'elk.spacing.edgeEdge': String(sp.edge),
      'elk.layered.spacing.edgeNodeBetweenLayers': String(sp.edge + 6),
      'elk.layered.spacing.edgeEdgeBetweenLayers': String(sp.edge),
      'elk.spacing.edgeLabel': '4',
      'elk.spacing.componentComponent': String(sp.layer),
      'elk.edgeLabels.placement': 'CENTER',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      // Only real cycles get an edge reversed; spec order picks which one (the edge back to an earlier node).
      'elk.layered.cycleBreaking.strategy': 'GREEDY_MODEL_ORDER',
      // Keep the spec's node order inside each layer, so reordering nodes is a reliable fix.
      // (Model order only works at the top level; inside groups, keepOrder uses positions instead.)
      'elk.layered.crossingMinimization.forceNodeModelOrder': 'true',
      ...(keepOrder ? { 'elk.layered.crossingMinimization.semiInteractive': 'true' } : {}),
      'elk.layered.thoroughness': '30',
      'elk.padding': '[top=0,left=0,bottom=0,right=0]',
    },
    children: roots,
    edges,
  };

  // ELK does not inherit options into compound nodes: copy spacing/direction to every group.
  for (const g of elkGroups.values()) for (const k of SHARED) g.layoutOptions[k] = graph.layoutOptions[k];

  return { graph, edgeInfo };
  };

  const elk = new ELK();
  const run = async () => {
    const { graph, edgeInfo } = build();
    try {
      return { res: await elk.layout(graph), edgeInfo };
    } catch (e) {
      const msg = String(e?.message || e).split('\n')[0].slice(0, 300);
      throw new Error(`Layout engine failed: ${msg}. Check for edges between a group and its own children, or simplify nesting.`);
    }
  };
  let { res, edgeInfo } = await run();
  if (usePorts && portsOf.size) {
    placement = packPorts(res, portsOf, nodeInfo, theme);
    ({ res, edgeInfo } = await run());
  }

  // Flatten to absolute coordinates.
  const abs = new Map(); // id -> {x,y,w,h,depth,parent}
  const walk = (node, ox, oy, depth, parent) => {
    for (const c of node.children || []) {
      const x = ox + c.x, y = oy + c.y;
      abs.set(c.id, { x, y, w: c.width, h: c.height, depth, parent });
      walk(c, x, y, depth + 1, c.id);
    }
  };
  walk(res, 0, 0, 0, null);
  const off = (cid) => (cid && cid !== 'root' && abs.has(cid) ? abs.get(cid) : { x: 0, y: 0 });

  const outEdges = [];
  const collectEdges = (node) => {
    for (const e of node.edges || []) {
      const o = off(e.container || node.id);
      const s = e.sections?.[0];
      if (!s) continue;
      const pts = [s.startPoint, ...(s.bendPoints || []), s.endPoint].map((p) => ({ x: p.x + o.x, y: p.y + o.y }));
      const l = e.labels?.[0];
      const label = l && l.x != null ? { x: l.x + o.x, y: l.y + o.y, w: l.width, h: l.height } : null;
      outEdges.push({ id: e.id, points: pts, label });
    }
    for (const c of node.children || []) collectEdges(c);
  };
  collectEdges(res);

  const nodes = spec.nodes.map((n) => ({ ...n, ...abs.get(n.id), m: nodeInfo.get(n.id) }));
  if (usePorts) {
    // Ports sit on the node box, which is wider than the icon. Pull side endpoints in to the icon edge.
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const GAP = 4;
    for (const e of outEdges) {
      const se = spec.edges.find((x) => x.id === e.id);
      for (const [idx, nid] of [[0, se.from], [e.points.length - 1, se.to]]) {
        const n = byId.get(nid);
        if (!n) continue;
        const p = e.points[idx];
        const inset = (n.w - theme.node.iconSize) / 2 - GAP;
        if (Math.abs(p.x - n.x) < 1) p.x += inset;
        else if (Math.abs(p.x - (n.x + n.w)) < 1) p.x -= inset;
      }
    }
  }
  const groups = spec.groups.filter((g) => abs.has(g.id)).map((g) => ({ ...g, ...abs.get(g.id) }));
  const edgesOut = spec.edges.map((e) => {
    const r = outEdges.find((x) => x.id === e.id);
    return { ...e, points: r ? r.points : [], labelBox: r?.label || null, m: edgeInfo.get(e.id) };
  });
  if (routing === 'ORTHOGONAL') straightenJogs(edgesOut, nodes, theme, usePorts);
  placeGroupTitles(groups, edgesOut, theme);
  return { nodes, groups, edges: edgesOut, width: res.width, height: res.height, routing };
}

// Pass-2 port positions. Order the ports on each side by where the edge's other end sits in pass 1
// (ties: the order ELK chose), so edges leave without crossing. Then pack them around the icon's centre line.
function packPorts(res, portsOf, nodeInfo, theme) {
  const found = new Map(); // port id -> position from pass 1
  const centre = new Map(); // node or group id -> absolute centre in pass 1
  const walk = (n, ox, oy) => {
    for (const c of n.children || []) {
      const x = ox + c.x, y = oy + c.y;
      centre.set(c.id, { x: x + c.width / 2, y: y + c.height / 2 });
      for (const p of c.ports || []) found.set(p.id, p);
      walk(c, x, y);
    }
  };
  walk(res, 0, 0);
  const placement = new Map();
  const span = Math.max(0, theme.node.iconSize - 14);
  for (const [nid, ps] of portsOf) {
    const m = nodeInfo.get(nid);
    for (const side of new Set(ps.map((p) => p.side))) {
      const horiz = side === 'NORTH' || side === 'SOUTH';
      const key = (p) => { const c = centre.get(p.other); return c ? (horiz ? c.x : c.y) : 0; };
      const own = (p) => (horiz ? found.get(p.id).x : found.get(p.id).y);
      const list = ps.filter((p) => p.side === side).sort((a, b) => key(a) - key(b) || own(a) - own(b));
      const k = list.length;
      const step = k > 1 ? Math.min(14, span / (k - 1)) : 0;
      list.forEach((p, i) => {
        const off = (i - (k - 1) / 2) * step;
        const pos = side === 'NORTH' ? { x: m.w / 2 + off, y: 0 }
          : side === 'SOUTH' ? { x: m.w / 2 + off, y: m.h }
          : side === 'WEST' ? { x: 0, y: m.iconBox / 2 + off }
          : { x: m.w, y: m.iconBox / 2 + off };
        placement.set(p.id, pos);
      });
    }
  }
  return placement;
}

// Remove small sideways steps next to a node ("zig-zags"): slide the end segment over
// so it lines up with the next one, when the new end point still lands on the node.
const JOG = 20;
function straightenJogs(edges, nodes, theme, usePorts) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const N = theme.node;
  const range = (n, vertical) => {
    if (usePorts) {
      const half = N.iconSize / 2 - 6;
      const c = vertical ? n.x + n.w / 2 : n.y + n.m.iconBox / 2;
      return [c - half, c + half];
    }
    const r = Math.min(N.radius || 0, 12) + 6;
    return vertical ? [n.x + r, n.x + n.w - r] : [n.y + r, n.y + n.h - r];
  };
  const near = (box, a, b, d) => box && segRect(a, b, box, -d);
  for (const e of edges) {
    for (const atEnd of [false, true]) {
      const pts = e.points;
      if (pts.length < 4) break;
      const [p0, p1, p2, p3] = atEnd ? pts.slice(-4).reverse() : pts.slice(0, 4);
      const vert = Math.abs(p0.x - p1.x) < 0.5;
      if (!vert && Math.abs(p0.y - p1.y) >= 0.5) continue;
      const dx = p2.x - p1.x, dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.5 || len >= JOG) continue;
      if (vert ? Math.abs(dy) > 0.5 : Math.abs(dx) > 0.5) continue; // the step must be sideways
      if (vert ? Math.abs(p2.x - p3.x) > 0.5 : Math.abs(p2.y - p3.y) > 0.5) continue; // and the line must go on straight
      const n = byId.get(atEnd ? e.to : e.from);
      if (!n) continue;
      const q0 = { x: p0.x + dx, y: p0.y + dy };
      const [lo, hi] = range(n, vert);
      const v = vert ? q0.x : q0.y;
      if (v < lo || v > hi) continue;
      // The label moves with the segment it sits beside.
      const ownLabel = e.labelBox && near(e.labelBox, p0, p1, 8) && !near(e.labelBox, p2, p3, 8);
      const lb = ownLabel ? { ...e.labelBox, x: e.labelBox.x + dx, y: e.labelBox.y + dy } : e.labelBox;
      let ok = true;
      for (const m of nodes) if (m !== n && m.id !== (atEnd ? e.from : e.to) && segRect(q0, p2, m)) ok = false;
      for (const f of edges) {
        if (f === e || !ok) continue;
        for (const [nid, p] of [[f.from, f.points[0]], [f.to, f.points[f.points.length - 1]]]) if (nid === n.id && p && Math.hypot(p.x - q0.x, p.y - q0.y) < 8) ok = false;
        if (segs(f.points).some((s) => sharedLength(s, [q0, p2]) > 2)) ok = false;
        if (near(f.labelBox, q0, p2, 2)) ok = false;
        if (ownLabel && f.labelBox && segs(f.points).some(([a, b]) => segRect(a, b, lb, 0))) ok = false;
      }
      if (ownLabel && nodes.some((m) => segRect({ x: lb.x, y: lb.y }, { x: lb.x + lb.w, y: lb.y + lb.h }, m, 0))) ok = false;
      if (!ok) continue;
      p0.x = q0.x; p0.y = q0.y;
      e.points = pts.filter((p) => p !== p1 && p !== p2);
      if (ownLabel) e.labelBox = lb;
    }
  }
}

// Group titles sit at the top left. When an edge runs through that spot, slide the title right
// to the first free place. Titles that cannot move keep their edges in titleBlockedBy (lint reports them).
function placeGroupTitles(groups, edges, theme) {
  const gl = groupLabelHeight(theme), ls = theme.group.labelSize;
  for (const g of groups) {
    if (!g.label) continue;
    const st = groupStyle(g, theme);
    const tw = textWidth(g.label, ls, theme.font.file, true);
    const ly = theme.group.labelOutside ? g.y - gl + 4 : g.y + 6;
    const lead = st.tab ? 0 : st.icon ? ls + 8 : 0;
    const box = (lx) => (st.tab
      ? { x: g.x, y: g.y, w: 34 + tw + 4, h: Math.max(26, ls * LINE + 6) }
      : { x: lx - 4, y: ly, w: lead + tw + 8, h: ls * LINE + 6 });
    const hits = (b) => edges.filter((e) => segs(e.points).some(([a, c]) => segRect(a, c, b, -3)));
    let lx = g.x + 12, b = box(lx), blocked = hits(b);
    if (blocked.length && !st.tab) {
      for (let x = lx + 4; x - 4 + b.w <= g.x + g.w - 8; x += 4) {
        const bb = box(x);
        if (!hits(bb).length) { lx = x; b = bb; blocked = []; break; }
      }
    }
    g.titleX = lx;
    g.titleBox = b;
    g.titleBlockedBy = blocked.map((e) => e.from + ' -> ' + e.to);
  }
}
