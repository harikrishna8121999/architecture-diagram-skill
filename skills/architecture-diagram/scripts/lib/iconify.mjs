// Finds and downloads open-licensed icons from the Iconify API (api.iconify.design, ~200k icons).
// Used when no bundled or cloud icon matches. Only icon sets with a permissive licence are accepted.
import fs from 'node:fs';
import path from 'node:path';
import { ICONS_DIR } from './paths.mjs';

const API = 'https://api.iconify.design';
export const CUSTOM_DIR = path.join(ICONS_DIR, 'custom');

// Licences that allow use and redistribution in diagrams without share-alike or non-commercial terms.
export const ALLOWED_LICENSES = new Set([
  'MIT', 'ISC', 'Apache-2.0', 'CC0-1.0', 'CC-BY-3.0', 'CC-BY-4.0', 'BSD-2-Clause', 'BSD-3-Clause', 'Unlicense', 'OFL-1.1',
]);
// Preferred sets: full-colour brand logos first, then monochrome tech logos, then general icon sets.
export const PREFERRED_SETS = ['logos', 'devicon', 'skill-icons', 'vscode-icons', 'simple-icons', 'mdi', 'tabler', 'lucide', 'material-symbols', 'carbon', 'ph'];
const BRAND_SETS = ['logos', 'devicon', 'skill-icons', 'simple-icons'];

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Ranks Iconify ids for a query. Pure function, so it is testable offline. */
export function rankCandidates(ids, collections, query) {
  const q = slug(query);
  const exact = new Set([q, q + '-icon', q + '-original', q + '-plain', q + '-logo', q + '-light']);
  return ids
    .map((id) => {
      const [prefix, name] = id.split(':');
      const lic = collections[prefix]?.license || {};
      return { id, prefix, name, license: lic.spdx || lic.title || 'unknown', licenseUrl: lic.url || '', author: collections[prefix]?.author?.name || '', setName: collections[prefix]?.name || prefix };
    })
    .filter((c) => ALLOWED_LICENSES.has(c.license))
    .map((c) => {
      const setRank = PREFERRED_SETS.includes(c.prefix) ? PREFERRED_SETS.indexOf(c.prefix) : PREFERRED_SETS.length;
      const nameRank = exact.has(c.name) ? 0 : c.name.startsWith(q) ? 1 : c.name.includes(q) ? 2 : 3;
      // "-icon" variants in the logos set are the square mark without the word, best for diagrams
      const markBonus = c.prefix === 'logos' && c.name === q + '-icon' ? -0.5 : 0;
      return { ...c, score: nameRank * 20 + setRank + markBonus + c.name.length / 100 };
    })
    .sort((a, b) => a.score - b.score);
}

async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'architecture-diagram-skill' } });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r.json();
}

/** Searches brand sets first, then everything. Returns ranked, licence-filtered candidates. */
export async function searchIconify(query, limit = 10) {
  const q = encodeURIComponent(query);
  const [brand, all] = await Promise.all([
    getJson(`${API}/search?query=${q}&limit=64&prefixes=${BRAND_SETS.join(',')}`).catch(() => ({ icons: [], collections: {} })),
    getJson(`${API}/search?query=${q}&limit=96`),
  ]);
  const ids = [...new Set([...(brand.icons || []), ...(all.icons || [])])];
  const collections = { ...(all.collections || {}), ...(brand.collections || {}) };
  return rankCandidates(ids, collections, query).slice(0, limit);
}

/** Basic safety check: icons are embedded in every output file. */
export function checkSvg(svg) {
  if (!/^\s*<svg[\s>]/.test(svg)) throw new Error('Downloaded file is not an SVG.');
  if (/<script|<foreignObject|\son[a-z]+\s*=|javascript:/i.test(svg)) throw new Error('SVG contains active content; refused.');
  return svg
    .replace(/\swidth="[^"]*"/, ' width="64"')
    .replace(/\sheight="[^"]*"/, ' height="64"');
}

export async function fetchIcon(candidate, asName) {
  const [prefix, name] = candidate.id.split(':');
  const r = await fetch(`${API}/${prefix}/${name}.svg`, { headers: { 'User-Agent': 'architecture-diagram-skill' } });
  if (!r.ok) throw new Error(`HTTP ${r.status} downloading ${candidate.id}`);
  const svg = checkSvg(await r.text());
  const id = slug(asName || name.replace(/-(icon|original|plain|logo)$/, ''));
  fs.mkdirSync(CUSTOM_DIR, { recursive: true });
  fs.writeFileSync(path.join(CUSTOM_DIR, id + '.svg'), svg);
  const mfPath = path.join(CUSTOM_DIR, 'manifest.json');
  const mf = fs.existsSync(mfPath) ? JSON.parse(fs.readFileSync(mfPath, 'utf8')) : { provider: 'custom', icons: {}, aliases: {} };
  mf.icons['custom:' + id] = {
    file: id + '.svg', title: name, set: 'custom', tint: svg.includes('currentColor') ? 'stroke' : 'none',
    source: 'iconify:' + candidate.id, license: candidate.license, licenseUrl: candidate.licenseUrl, author: candidate.author,
  };
  fs.writeFileSync(mfPath, JSON.stringify(mf, null, 1));
  // attribution file, required by CC-BY sets and good practice for all
  const lines = Object.entries(mf.icons).map(([k, v]) => `| \`${k}\` | ${v.source} | ${v.author} | [${v.license}](${v.licenseUrl}) |`);
  fs.writeFileSync(path.join(CUSTOM_DIR, 'ATTRIBUTION.md'), `# Downloaded icons\n\nFetched from the Iconify API by scripts/icons.mjs fetch.\n\n| Name | Source | Author | Licence |\n|---|---|---|---|\n${lines.join('\n')}\n`);
  return { key: 'custom:' + id, file: path.join(CUSTOM_DIR, id + '.svg') };
}
