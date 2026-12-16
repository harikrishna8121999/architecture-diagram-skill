// Shared helpers for exporters: one self-contained SVG per node icon (tile included).
import { loadIcon } from './icons.mjs';
import { kindColor } from './themes.mjs';

export function nodeIconSvg(n, theme) {
  const accent = kindColor(theme, n.kind);
  const N = theme.node;
  const tile = N.style === 'icon' && N.iconBox === 'tile';
  const tint = tile ? '#ffffff' : N.iconTint === 'kind' ? accent : N.iconTint === 'text' ? theme.font.color : N.iconTint === 'white' ? '#ffffff' : N.iconTint;
  const ic = n.icon ? loadIcon(n.icon, { tint, mono: !!N.iconMono }) : null;
  if (!ic) {
    const letters = String(n.label).split(/[\s_-]+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${accent}"/><text x="32" y="41" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">${letters}</text></svg>`, set: 'monogram' };
  }
  if (tile && ic.monochrome) {
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="${accent}"/><image href="${ic.dataUri}" x="13" y="13" width="38" height="38"/></svg>`, set: ic.set };
  }
  return { svg: ic.svg, set: ic.set };
}

export const b64 = (s) => Buffer.from(s).toString('base64');
