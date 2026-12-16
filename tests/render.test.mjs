// Renders every example in every theme and checks the output is sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSpec } from '../skills/architecture-diagrams/scripts/lib/spec.mjs';
import { loadTheme, listThemes } from '../skills/architecture-diagrams/scripts/lib/themes.mjs';
import { layoutDiagram } from '../skills/architecture-diagrams/scripts/lib/layout.mjs';
import { renderSvg } from '../skills/architecture-diagrams/scripts/lib/render-svg.mjs';
import { toExcalidraw } from '../skills/architecture-diagrams/scripts/lib/export-excalidraw.mjs';
import { toDrawio } from '../skills/architecture-diagrams/scripts/lib/export-drawio.mjs';
import { toMermaid } from '../skills/architecture-diagrams/scripts/lib/export-mermaid.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examples = fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.json'));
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
