// Text measuring with real font metrics so boxes fit their labels.
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';
import { FONTS_DIR } from './paths.mjs';

const fonts = new Map();

// For static font families shipped as Name-400.ttf / Name-600.ttf / Name-700.ttf, measure bold text with the bold file.
function boldFile(file) {
  for (const w of ['600', '700']) {
    const f = file.replace(/-400\.ttf$/, `-${w}.ttf`);
    if (f !== file && fs.existsSync(path.join(FONTS_DIR, f))) return f;
  }
  return null;
}
function font(file) {
  if (!fonts.has(file)) {
    const buf = fs.readFileSync(path.join(FONTS_DIR, file));
    fonts.set(file, opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)));
  }
  return fonts.get(file);
}

// Fallback when a family has no bold file: bold text is ~6% wider than regular.
const BOLD_FACTOR = 1.06;

export function textWidth(str, size, file, bold = false) {
  if (!str) return 0;
  const bf = bold ? boldFile(file) : null;
  if (bf) return font(bf).getAdvanceWidth(String(str), size);
  const w = font(file).getAdvanceWidth(String(str), size);
  return bold ? w * BOLD_FACTOR : w;
}

/** Greedy word wrap. Returns lines no wider than maxWidth (a single long word may overflow). */
export function wrap(str, size, file, maxWidth, bold = false) {
  const lines = [];
  for (const para of String(str ?? '').split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (line && textWidth(next, size, file, bold) > maxWidth) { lines.push(line); line = word; }
      else line = next;
    }
    lines.push(line);
  }
  return lines;
}

export const escapeXml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
