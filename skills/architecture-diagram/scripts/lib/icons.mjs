// Icon lookup. The model writes a name ("postgres", "aws:ec2"); this file finds the SVG.
import fs from 'node:fs';
import path from 'node:path';
import { ICONS_DIR } from './paths.mjs';

const CLOUD_ORDER = ['aws', 'gcp', 'azure', 'oci', 'k8s'];
// Bare names look here in order. "custom" (icons the user fetched on purpose) wins.
const LOOKUP_ORDER = ['custom', 'brands', 'generic', ...CLOUD_ORDER];
let cache = null;

export function loadManifest() {
  if (cache) return cache;
  const base = JSON.parse(fs.readFileSync(path.join(ICONS_DIR, 'manifest.json'), 'utf8'));
  const icons = { ...base.icons };
  const aliases = { ...base.aliases };
  const cloudDir = path.join(ICONS_DIR, 'cloud');
  const providers = [];
  if (fs.existsSync(cloudDir)) {
    for (const p of fs.readdirSync(cloudDir)) {
      const mf = path.join(cloudDir, p, 'manifest.json');
      if (!fs.existsSync(mf)) continue;
      const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
      providers.push(p);
      for (const [k, v] of Object.entries(m.icons)) icons[k] = { ...v, file: 'cloud/' + p + '/' + v.file };
      Object.assign(aliases, m.aliases || {});
    }
  }
  const customMf = path.join(ICONS_DIR, 'custom', 'manifest.json');
  if (fs.existsSync(customMf)) {
    const m = JSON.parse(fs.readFileSync(customMf, 'utf8'));
    providers.push('custom');
    for (const [k, v] of Object.entries(m.icons)) icons[k] = { ...v, file: 'custom/' + v.file };
  }
  cache = { icons, aliases, providers };
  return cache;
}

const norm = (s) => String(s).trim().toLowerCase().replace(/[\s_]+/g, '-');

/** Forget the cached manifest (after icons are fetched). */
export function reloadManifest() { cache = null; }

/** Returns the manifest key for a name, or null. */
export function resolveKey(name) {
  if (!name) return null;
  const { icons, aliases } = loadManifest();
  const n = norm(name);
  if (icons[n]) return n;                       // fully qualified, e.g. "aws:ec2"
  if (aliases[n] && icons[aliases[n]]) return aliases[n];
  if (n.includes(':')) {                        // "brand:x" / "aws:amazon-ec2" style
    const [set, id] = n.split(':');
    const setName = { brand: 'brands', icon: 'generic' }[set] || set;
    if (icons[setName + ':' + id]) return setName + ':' + id;
    if (aliases[set + ':' + id]) return aliases[set + ':' + id];
    return null;
  }
  for (const set of LOOKUP_ORDER) if (icons[set + ':' + n]) return set + ':' + n;
  return null;
}

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Ranked search over keys, titles and aliases. */
export function searchIcons(query, limit = 12) {
  const { icons, aliases } = loadManifest();
  let q = norm(query);
  if (q.includes(':') && !icons[q]) q = q.split(':')[1];
  const scored = new Map();
  const add = (key, score) => { if (!scored.has(key) || scored.get(key) > score) scored.set(key, score); };
  for (const [key, v] of Object.entries(icons)) {
    const id = key.split(':')[1];
    const title = norm(v.title || '');
    if (id === q || title === q) add(key, 0);
    else if (id.startsWith(q) || title.startsWith(q)) add(key, 1);
    else if (id.includes(q) || title.includes(q)) add(key, 2);
    else if (q.length > 3 && lev(q, id) <= (q.length > 6 ? 2 : 1)) add(key, 3);
  }
  for (const [alias, key] of Object.entries(aliases)) {
    if (alias === q) add(key, 0);
    else if (alias.includes(q)) add(key, 2);
  }
  return [...scored.entries()].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).slice(0, limit)
    .map(([key]) => ({ key, title: icons[key].title }));
}

/**
 * Returns {key, svg, dataUri, color} ready to place, or null.
 * tint: color for single-colour icons; mono: force everything to tint.
 */
export function loadIcon(name, { tint = '#111827', mono = false } = {}) {
  const key = resolveKey(name);
  if (!key) return null;
  const meta = loadManifest().icons[key];
  let svg = fs.readFileSync(path.join(ICONS_DIR, meta.file), 'utf8');
  svg = svg.replace(/<\?xml[^>]*>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE[^>]*>/gi, '').trim();
  svg = svg.replace(/<title>[\s\S]*?<\/title>/g, '');
  if (meta.tint === 'stroke') {
    svg = svg.replace(/currentColor/g, tint);
  } else if (meta.tint === 'fill') {
    const c = mono ? tint : meta.color;
    svg = svg.replace(/<svg\b/, `<svg fill="${c}"`);
  }
  if (!/\bwidth=/.test(svg.match(/<svg[^>]*>/)[0])) svg = svg.replace(/<svg\b/, '<svg width="64" height="64"');
  const dataUri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
  // monochrome: drawn in one theme colour (generic icons, and fetched icons that use currentColor)
  return { key, svg, dataUri, set: meta.set, title: meta.title, monochrome: meta.tint === 'stroke' };
}
