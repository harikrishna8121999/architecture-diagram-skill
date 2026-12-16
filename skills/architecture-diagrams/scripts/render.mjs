#!/usr/bin/env node
/**
 * Render a diagram spec (JSON) to SVG/PNG and editable formats.
 *
 *   node scripts/render.mjs <spec.json> [options]
 *
 * Options:
 *   --theme <name|all>    override spec.theme (clean, sketch, cloud, whiteboard, blueprint, mono)
 *   --format <list>       comma list: svg,png,excalidraw,drawio,mermaid  or "all"  (default: svg,png)
 *   --out <dir>           output folder (default: folder of the spec)
 *   --name <base>         output file name without extension (default: spec file name)
 *   --scale <n>           PNG pixel ratio (default 2)
 *   --no-webfont          do not add the Google Fonts @import to the SVG (offline use)
 *   --json                print the report as JSON
 *
 * Exit codes: 0 ok (warnings may exist), 1 spec errors, 2 setup failure.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ensureDeps } from './lib/deps.mjs';

ensureDeps();
const { validateSpec } = await import('./lib/spec.mjs');
const { loadTheme, listThemes } = await import('./lib/themes.mjs');
const { layoutDiagram } = await import('./lib/layout.mjs');
const { renderSvg } = await import('./lib/render-svg.mjs');
const { lintLayout } = await import('./lib/lint.mjs');
const { FONTS_DIR } = await import('./lib/paths.mjs');

function parseArgs(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--no-webfont') a.webfont = false;
    else if (t === '--json') a.json = true;
    else if (t.startsWith('--')) a[t.slice(2)] = argv[++i];
    else a._.push(t);
  }
  return a;
}

const args = parseArgs(process.argv.slice(2));
if (!args._[0]) {
  console.error('Usage: node scripts/render.mjs <spec.json> [--theme name|all] [--format svg,png,excalidraw,drawio,mermaid|all] [--out dir]');
  process.exit(1);
}
const specPath = path.resolve(args._[0]);
let raw;
try { raw = JSON.parse(fs.readFileSync(specPath, 'utf8')); }
catch (e) { console.error(`Cannot read ${specPath}: ${e.message}`); process.exit(1); }

const { errors, warnings, spec } = validateSpec(raw);
if (errors.length) {
  console.error('Spec errors (fix these, then run again):\n' + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}

const formats = (args.format || 'svg,png').split(',').map((s) => s.trim());
const all = formats.includes('all');
const want = (f) => all || formats.includes(f);
const outDir = path.resolve(args.out || path.dirname(specPath));
fs.mkdirSync(outDir, { recursive: true });
const baseName = args.name || path.basename(specPath).replace(/\.json$/i, '');
const themeNames = args.theme === 'all' ? listThemes() : [args.theme || spec.theme];

const report = { spec: specPath, files: [], warnings: [...warnings], stats: null };
for (const tn of themeNames) {
  const theme = loadTheme(tn);
  const s = { ...spec, theme: tn };
  let L;
  try { L = await layoutDiagram(s, theme); }
  catch (e) { console.error(e.message); process.exit(1); }
  const suffix = themeNames.length > 1 ? '.' + tn : '';
  const file = (ext) => path.join(outDir, baseName + suffix + '.' + ext);
  const svg = renderSvg(L, s, theme, { webfont: args.webfont });
  const lint = lintLayout(L, s, { width: svg.width, height: svg.height });
  report.stats = lint.stats;
  for (const w of lint.warnings) {
    const msg = themeNames.length > 1 ? `[${tn}] ${w}` : w;
    if (!report.warnings.includes(msg)) report.warnings.push(msg);
  }
  if (want('svg')) { fs.writeFileSync(file('svg'), svg.svg); report.files.push(file('svg')); }
  if (want('png')) {
    const { Resvg } = await import('@resvg/resvg-js');
    const fontFiles = fs.readdirSync(FONTS_DIR).filter((f) => /\.(ttf|otf)$/i.test(f)).map((f) => path.join(FONTS_DIR, f));
    const r = new Resvg(svg.svg, {
      fitTo: { mode: 'zoom', value: Number(args.scale || 2) },
      font: { fontFiles, loadSystemFonts: true, defaultFontFamily: theme.font.family },
      background: theme.background,
    });
    fs.writeFileSync(file('png'), r.render().asPng());
    report.files.push(file('png'));
  }
  if (want('excalidraw')) {
    const { toExcalidraw } = await import('./lib/export-excalidraw.mjs');
    fs.writeFileSync(file('excalidraw'), JSON.stringify(toExcalidraw(L, s, theme, svg.offset), null, 1));
    report.files.push(file('excalidraw'));
  }
  if (want('drawio')) {
    const { toDrawio } = await import('./lib/export-drawio.mjs');
    fs.writeFileSync(file('drawio'), toDrawio(L, s, theme, svg.offset));
    report.files.push(file('drawio'));
  }
  if (want('mermaid')) {
    const { toMermaid } = await import('./lib/export-mermaid.mjs');
    fs.writeFileSync(file('mmd'), toMermaid(s, theme));
    report.files.push(file('mmd'));
  }
}

if (args.json) console.log(JSON.stringify(report, null, 2));
else {
  console.log('Wrote:\n' + report.files.map((f) => '  ' + f).join('\n'));
  console.log(`Stats: ${report.stats.nodes} nodes, ${report.stats.edges} edges, ${report.stats.groups} groups, ${report.stats.crossings} crossings`);
  console.log(report.warnings.length ? 'Warnings (fix, then render again):\n' + report.warnings.map((w) => '  - ' + w).join('\n') : 'No warnings.');
}
