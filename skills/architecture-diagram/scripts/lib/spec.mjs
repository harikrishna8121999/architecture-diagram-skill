// Validates and normalizes a diagram spec. Errors name the exact field and list valid options.
import { resolveKey, searchIcons, loadManifest } from './icons.mjs';

export const DIRECTIONS = ['right', 'down', 'left', 'up'];
export const KINDS = ['frontend', 'backend', 'data', 'messaging', 'infra', 'security', 'ai', 'external', 'user'];
export const EDGE_STYLES = ['solid', 'dashed', 'dotted'];
export const ARROWS = ['end', 'start', 'both', 'none'];
export const GROUP_TYPES = [
  'zone', 'boundary',
  'aws-cloud', 'aws-account', 'aws-region', 'aws-az', 'aws-vpc', 'aws-subnet-public', 'aws-subnet-private',
  'aws-security-group', 'aws-autoscaling',
  'gcp-project', 'gcp-region', 'gcp-zone',
  'azure-subscription', 'azure-resource-group', 'azure-vnet',
  'k8s-cluster', 'k8s-namespace', 'onprem',
];
export const SPACINGS = ['compact', 'normal', 'roomy'];
const ID_RE = /^[A-Za-z][A-Za-z0-9_-]*$/;

export function validateSpec(spec) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  if (!spec || typeof spec !== 'object') return { errors: ['Spec must be a JSON object.'], warnings, spec: null };

  const out = {
    title: spec.title ? String(spec.title) : '',
    subtitle: spec.subtitle ? String(spec.subtitle) : '',
    direction: spec.direction || 'right',
    theme: spec.theme || 'clean',
    spacing: spec.spacing || 'normal',
    routing: spec.routing || null,
    legend: !!spec.legend,
    nodes: [], groups: [], edges: [],
  };
  if (!DIRECTIONS.includes(out.direction)) err(`direction "${out.direction}" is not valid. Use one of: ${DIRECTIONS.join(', ')}.`);
  if (!SPACINGS.includes(out.spacing)) err(`spacing "${out.spacing}" is not valid. Use one of: ${SPACINGS.join(', ')}.`);
  if (out.routing && !['orthogonal', 'polyline', 'splines'].includes(out.routing)) err('routing must be orthogonal, polyline or splines.');

  const ids = new Map();
  const claim = (id, what) => {
    if (typeof id !== 'string' || !ID_RE.test(id)) { err(`${what} id "${id}" is not valid. Use letters, digits, "-" or "_", starting with a letter.`); return; }
    if (ids.has(id)) err(`id "${id}" is used twice (${ids.get(id)} and ${what}). Every node and group id must be unique.`);
    ids.set(id, what);
  };

  for (const [i, g] of (spec.groups || []).entries()) {
    claim(g.id, 'group');
    const type = g.type || 'zone';
    if (!GROUP_TYPES.includes(type)) err(`groups[${i}] ("${g.id}") type "${type}" is not valid. Use one of: ${GROUP_TYPES.join(', ')}.`);
    out.groups.push({ id: g.id, label: g.label ?? '', type, parent: g.parent || null, color: g.color || null, icon: g.icon || null });
  }
  if (!Array.isArray(spec.nodes) || spec.nodes.length === 0) err('nodes must be a non-empty array.');
  for (const [i, n] of (spec.nodes || []).entries()) {
    claim(n.id, 'node');
    if (!n.label && n.label !== '') warnings.push(`nodes[${i}] ("${n.id}") has no label; the id is shown instead.`);
    const kind = n.kind || 'default';
    if (n.kind && !KINDS.includes(n.kind)) err(`nodes[${i}] ("${n.id}") kind "${n.kind}" is not valid. Use one of: ${KINDS.join(', ')}.`);
    let icon = null;
    if (n.icon) {
      icon = resolveKey(n.icon);
      if (!icon) {
        const sug = searchIcons(n.icon, 5).map((s) => s.key);
        const pack = String(n.icon).toLowerCase().split(':')[0];
        if (['aws', 'gcp', 'azure', 'k8s'].includes(pack) && !loadManifest().providers.includes(pack)) {
          warnings.push(`nodes[${i}] ("${n.id}") icon "${n.icon}": the ${pack} icon pack is not installed. Run: node scripts/fetch-cloud-icons.mjs ${pack}`);
        } else warnings.push(`nodes[${i}] ("${n.id}") icon "${n.icon}" was not found; a monogram is drawn instead.` + (sug.length ? ` Close matches: ${sug.join(', ')}.` : '') + ` To download one: node scripts/icons.mjs fetch "${n.icon}"`);
      }
    }
    out.nodes.push({ id: n.id, label: n.label ?? n.id, sublabel: n.sublabel || '', kind, icon, iconName: n.icon || null, group: n.group || null });
  }
  const groupIds = new Set(out.groups.map((g) => g.id));
  for (const g of out.groups) {
    if (g.parent && !groupIds.has(g.parent)) err(`group "${g.id}" parent "${g.parent}" is not a group. Groups: ${[...groupIds].join(', ') || '(none)'}.`);
  }
  // cycle check on group parents
  for (const g of out.groups) {
    const seen = new Set([g.id]);
    let p = g.parent;
    while (p) {
      if (seen.has(p)) { err(`group "${g.id}" is inside itself (parent cycle).`); break; }
      seen.add(p);
      p = out.groups.find((x) => x.id === p)?.parent;
    }
  }
  for (const n of out.nodes) {
    if (n.group && !groupIds.has(n.group)) err(`node "${n.id}" group "${n.group}" does not exist. Groups: ${[...groupIds].join(', ') || '(none)'}.`);
  }
  const used = new Set([...out.nodes.map((n) => n.group), ...out.groups.map((g) => g.parent)]);
  for (const g of out.groups) if (!used.has(g.id)) warnings.push(`group "${g.id}" is empty; it is not drawn.`);

  const seenEdges = new Set();
  for (const [i, e] of (spec.edges || []).entries()) {
    for (const end of ['from', 'to']) {
      if (!ids.has(e[end])) err(`edges[${i}] ${end} "${e[end]}" does not exist. Ids: ${[...ids.keys()].join(', ')}.`);
    }
    if (e.from === e.to) err(`edges[${i}] connects "${e.from}" to itself. Self-loops are not supported.`);
    const style = e.style || 'solid';
    if (!EDGE_STYLES.includes(style)) err(`edges[${i}] style "${style}" is not valid. Use one of: ${EDGE_STYLES.join(', ')}.`);
    const arrow = e.arrow || 'end';
    if (!ARROWS.includes(arrow)) err(`edges[${i}] arrow "${arrow}" is not valid. Use one of: ${ARROWS.join(', ')}.`);
    if (e.step != null && !Number.isInteger(e.step)) err(`edges[${i}] step must be an integer.`);
    const k = e.from + '>' + e.to;
    if (seenEdges.has(k)) warnings.push(`edges[${i}] repeats ${e.from} -> ${e.to}; merge them into one edge with a combined label.`);
    seenEdges.add(k);
    out.edges.push({ id: 'e' + i, from: e.from, to: e.to, label: e.label || '', style, arrow, step: e.step ?? null });
  }
  if (out.nodes.length > 30) warnings.push(`${out.nodes.length} nodes. Diagrams over ~25 nodes are hard to read; split into an overview and detail diagrams.`);
  const lonely = out.nodes.filter((n) => !out.edges.some((e) => e.from === n.id || e.to === n.id));
  if (lonely.length && out.edges.length) warnings.push(`Nodes with no edges: ${lonely.map((n) => n.id).join(', ')}. Connect them or remove them.`);
  return { errors, warnings, spec: out };
}
