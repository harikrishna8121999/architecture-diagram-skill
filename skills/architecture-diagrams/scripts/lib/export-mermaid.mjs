// Exports Mermaid flowchart text (renders natively in GitHub, GitLab, Notion and Obsidian).
// Mermaid does its own layout, so this keeps structure, labels and colours, not exact positions.
import { kindColor } from './themes.mjs';
import { groupStyle } from './render-svg.mjs';

const DIR = { right: 'LR', down: 'TB', left: 'RL', up: 'BT' };
const q = (s) => String(s).replace(/"/g, '#quot;').replace(/</g, '#lt;').replace(/>/g, '#gt;');

export function toMermaid(spec, theme) {
  const lines = [];
  if (spec.title) lines.push('---', `title: ${spec.title.replace(/:/g, ' -')}`, '---');
  lines.push(`flowchart ${DIR[spec.direction]}`);
  const nodeLine = (n, ind) => {
    const label = n.sublabel ? `${q(n.label)}<br/><small>${q(n.sublabel)}</small>` : q(n.label);
    return `${ind}${n.id}["${label}"]`;
  };
  const emitGroup = (g, ind) => {
    lines.push(`${ind}subgraph ${g.id}["${q(g.label || g.id)}"]`);
    for (const c of spec.groups.filter((x) => x.parent === g.id)) emitGroup(c, ind + '  ');
    for (const n of spec.nodes.filter((x) => x.group === g.id)) lines.push(nodeLine(n, ind + '  '));
    lines.push(`${ind}end`);
  };
  const used = new Set();
  const mark = (gid) => { while (gid && !used.has(gid)) { used.add(gid); gid = spec.groups.find((g) => g.id === gid)?.parent; } };
  spec.nodes.forEach((n) => mark(n.group));
  for (const g of spec.groups.filter((g) => !g.parent && used.has(g.id))) emitGroup(g, '  ');
  for (const n of spec.nodes.filter((n) => !n.group)) lines.push(nodeLine(n, '  '));
  for (const e of spec.edges) {
    const dashed = e.style !== 'solid';
    let op = dashed ? '-.->' : '-->';
    if (e.arrow === 'none') op = dashed ? '-.-' : '---';
    if (e.arrow === 'both') op = dashed ? '<-.->' : '<-->';
    let [a, b] = [e.from, e.to];
    if (e.arrow === 'start') [a, b] = [b, a];
    const label = [e.step != null ? e.step + '.' : '', e.label || ''].filter(Boolean).join(' ');
    lines.push(label ? `  ${a} ${op}|"${q(label)}"| ${b}` : `  ${a} ${op} ${b}`);
  }
  // colours by kind
  const kinds = [...new Set(spec.nodes.map((n) => n.kind))];
  for (const k of kinds) {
    const c = kindColor(theme, k);
    const fill = theme.node.fill === 'kind' || theme.node.fill === 'kind-pastel' ? c : theme.node.fill === 'none' ? '#ffffff' : theme.node.fill;
    const stroke = theme.node.fill === 'kind' || theme.node.fill === 'kind-pastel' ? (theme.node.stroke === 'none' ? c : theme.node.stroke) : c;
    lines.push(`  classDef k_${k} fill:${fill},stroke:${stroke},color:${theme.font.color}`);
    lines.push(`  class ${spec.nodes.filter((n) => n.kind === k).map((n) => n.id).join(',')} k_${k}`);
  }
  for (const g of spec.groups.filter((g) => used.has(g.id))) {
    const st = groupStyle(g, theme);
    lines.push(`  style ${g.id} fill:${st.fill === 'none' ? 'transparent' : st.fill},stroke:${st.stroke}${st.dash ? ',stroke-dasharray:6 4' : ''}`);
  }
  return lines.join('\n') + '\n';
}
