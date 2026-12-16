import fs from 'node:fs';
import path from 'node:path';
import { THEMES_DIR } from './paths.mjs';

export function listThemes() {
  return fs.readdirSync(THEMES_DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
}

export function loadTheme(name) {
  const file = path.join(THEMES_DIR, name + '.json');
  if (!fs.existsSync(file)) throw new Error(`Unknown theme "${name}". Available: ${listThemes().join(', ')}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Accent colour for a node kind, with a stable fallback. */
export function kindColor(theme, kind) {
  return theme.palette[kind] || theme.palette.default;
}
