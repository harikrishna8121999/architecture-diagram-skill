// Turns the spec into absolute coordinates with ELK (Eclipse Layout Kernel).
// The model never writes coordinates: ELK places nodes, nests groups and routes edges.
import ELK from 'elkjs/lib/elk.bundled.js';
import { measureNode, measureEdgeLabel, groupLabelHeight } from './measure.mjs';
import { textWidth } from './text.mjs';

const DIR = { right: 'RIGHT', down: 'DOWN', left: 'LEFT', up: 'UP' };
// Gaps in px. "normal" is tuned so labels on edges between layers have room.
const SPACING = {
  // "layer" is the gap between columns. An edge label adds its own column in that gap,
  // so labelled gaps end up about twice as wide: keep this value modest.
  compact: { node: 28, layer: 36, edge: 12 },
  normal: { node: 44, layer: 52, edge: 16 },
  roomy: { node: 64, layer: 84, edge: 24 },
};

export async function layoutDiagram(spec, theme) {
  const sp = SPACING[spec.spacing];
  const routing = (spec.routing || theme.edge.routing).toUpperCase();
  const gl = groupLabelHeight(theme);
  const outside = theme.group.labelOutside;

  const nodeInfo = new Map();
  // Icon-style nodes: edges meet at the icon's centre line, not beside the label text.
  const usePorts = theme.node.style === 'icon';
  const PORT = {
    right: (m) => [['in', 'WEST', 0, m.iconBox / 2], ['out', 'EAST', m.w, m.iconBox / 2]],
    left: (m) => [['in', 'EAST', m.w, m.iconBox / 2], ['out', 'WEST', 0, m.iconBox / 2]],
    down: (m) => [['in', 'NORTH', m.w / 2, 0], ['out', 'SOUTH', m.w / 2, m.h]],
    up: (m) => [['in', 'SOUTH', m.w / 2, m.h], ['out', 'NORTH', m.w / 2, 0]],
  }[spec.direction];
  const elkNode = (n) => {
    const m = measureNode(n, theme);
    nodeInfo.set(n.id, m);
    const out = { id: n.id, width: m.w, height: m.h };
    if (usePorts) {
      out.layoutOptions = { 'elk.portConstraints': 'FIXED_POS' };
      out.ports = PORT(m).map(([k, side, x, y]) => ({ id: n.id + '__' + k, x, y, width: 0, height: 0, layoutOptions: { 'elk.port.side': side } }));
    }
    return out;
  };
  const nodeIds = new Set(spec.nodes.map((n) => n.id));
  const src = (id) => (usePorts && nodeIds.has(id) ? id + '__out' : id);
  const dst = (id) => (usePorts && nodeIds.has(id) ? id + '__in' : id);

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
    const out = { id: e.id, sources: [src(e.from)], targets: [dst(e.to)] };
    if (lab) out.labels = [{ id: e.id + '_l', text: e.label, width: lab.w, height: lab.h }];
    return out;
  });

  const SHARED = ["elk.spacing.nodeNode","elk.layered.spacing.nodeNodeBetweenLayers","elk.spacing.edgeNode","elk.spacing.edgeEdge","elk.layered.spacing.edgeNodeBetweenLayers","elk.layered.spacing.edgeEdgeBetweenLayers","elk.spacing.edgeLabel","elk.spacing.componentComponent"];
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
      'elk.layered.crossingMinimization.forceNodeModelOrder': 'true',
      'elk.layered.thoroughness': '30',
      'elk.padding': '[top=0,left=0,bottom=0,right=0]',
    },
    children: roots,
    edges,
  };

  // ELK does not inherit options into compound nodes: copy spacing/direction to every group.
  for (const g of elkGroups.values()) for (const k of SHARED) g.layoutOptions[k] = graph.layoutOptions[k];

  const elk = new ELK();
  let res;
  try {
    res = await elk.layout(graph);
  } catch (e) {
    const msg = String(e?.message || e).split('\n')[0].slice(0, 300);
    throw new Error(`Layout engine failed: ${msg}. Check for edges between a group and its own children, or simplify nesting.`);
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
  return { nodes, groups, edges: edgesOut, width: res.width, height: res.height, routing };
}
