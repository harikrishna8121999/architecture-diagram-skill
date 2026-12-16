// Renders every example in every theme and checks the output is sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSpec } from '../skills/architecture-diagram/scripts/lib/spec.mjs';
import { loadTheme, listThemes } from '../skills/architecture-diagram/scripts/lib/themes.mjs';
import { layoutDiagram } from '../skills/architecture-diagram/scripts/lib/layout.mjs';
import { renderSvg } from '../skills/architecture-diagram/scripts/lib/render-svg.mjs';
import { toExcalidraw } from '../skills/architecture-diagram/scripts/lib/export-excalidraw.mjs';
import { toDrawio } from '../skills/architecture-diagram/scripts/lib/export-drawio.mjs';
import { toMermaid } from '../skills/architecture-diagram/scripts/lib/export-mermaid.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examples = fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.json'));
// Nodes in the same group and the same column (or row) must follow spec order.
function orderErrors(L, spec) {
  const vert = spec.direction === 'down' || spec.direction === 'up';
  const idx = new Map(spec.nodes.map((n, i) => [n.id, i]));
  const bad = [];
  for (let i = 0; i < L.nodes.length; i++)
    for (let j = i + 1; j < L.nodes.length; j++) {
      const a = L.nodes[i], b = L.nodes[j];
      if ((a.group || null) !== (b.group || null)) continue;
      const shared = vert ? Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) : Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      if (shared <= 0.5 * (vert ? Math.min(a.h, b.h) : Math.min(a.w, b.w))) continue;
      if ((idx.get(a.id) < idx.get(b.id)) !== ((vert ? a.x : a.y) < (vert ? b.x : b.y))) bad.push(a.id + '/' + b.id);
    }
  return bad;
}
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

for (const ex of examples) {
  const raw = JSON.parse(fs.readFileSync(path.join(root, 'examples', ex), 'utf8'));
  test(`${ex}: valid`, () => assert.deepEqual(validateSpec(raw).errors, []));
  for (const t of listThemes()) {
    test(`${ex} in ${t}: layout, SVG and exports`, async () => {
      const { spec } = validateSpec({ ...raw, theme: t });
      const theme = loadTheme(t);
      const L = await layoutDiagram(spec, theme);
      for (let i = 0; i < L.nodes.length; i++)
        for (let j = i + 1; j < L.nodes.length; j++)
          assert.ok(!overlap(L.nodes[i], L.nodes[j]), `${L.nodes[i].id} overlaps ${L.nodes[j].id}`);
      for (const e of L.edges) assert.ok(e.points.length >= 2, `edge ${e.from}->${e.to} has no route`);
      if (L.orderKept) assert.deepEqual(orderErrors(L, spec), [], 'spec node order not kept');
      const out = renderSvg(L, spec, theme);
      assert.match(out.svg, /^<svg[^>]+viewBox="0 0 \d+ \d+"/);
      assert.ok(!out.svg.includes('NaN') && !out.svg.includes('undefined'));
      const exc = toExcalidraw(L, spec, theme, out.offset);
      assert.equal(exc.type, 'excalidraw');
      assert.ok(exc.elements.filter((e) => e.type === 'arrow').length === spec.edges.length);
      assert.match(toDrawio(L, spec, theme, out.offset), /^<mxfile[\s\S]*<\/mxfile>\n$/);
      assert.match(toMermaid(spec, theme), /flowchart (LR|TB|RL|BT)/);
    });
  }
}

test('node order is kept inside groups in every direction', async () => {
  const raw = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'aws-web-app.json'), 'utf8'));
  for (const direction of ['right', 'down', 'left', 'up']) {
    const { spec } = validateSpec({ ...raw, direction, theme: 'clean' });
    const L = await layoutDiagram(spec, loadTheme('clean'));
    assert.ok(L.orderKept, direction + ': order dropped');
    assert.deepEqual(orderErrors(L, spec), [], direction);
  }
});

test('a poor node order does not add crossings', async () => {
  const { countCrossings } = await import('../skills/architecture-diagram/scripts/lib/geom.mjs');
  const raw = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'k8s-microservices.json'), 'utf8'));
  const nodes = [...raw.nodes].reverse();
  const { spec } = validateSpec({ ...raw, nodes, theme: 'clean' });
  const L = await layoutDiagram(spec, loadTheme('clean'));
  const { spec: good } = validateSpec({ ...raw, theme: 'clean' });
  const G = await layoutDiagram(good, loadTheme('clean'));
  assert.ok(countCrossings(L.edges) <= Math.max(2, countCrossings(G.edges) + 2), 'reversed order adds many crossings');
});
