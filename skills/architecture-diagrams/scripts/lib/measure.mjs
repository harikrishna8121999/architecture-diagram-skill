// Decides each node's size and inner layout (icon slot + text lines) from the theme.
import { textWidth, wrap } from './text.mjs';

const LINE = 1.3; // line height as a multiple of font size

export function measureNode(node, theme) {
  const f = theme.font;
  const n = theme.node;
  const size = f.size;
  const sub = Math.max(10, size - 2);
  const hasIcon = true; // every node gets an icon slot; missing icons become a monogram
  const iconBox = n.style === 'card' ? n.iconSize + (n.iconBox === 'badge' ? 16 : 6) : n.iconSize;
  const bold = f.weight >= 600;

  if (n.style === 'card') {
    const textMax = n.maxWidth - n.padding * 2 - (hasIcon ? iconBox + 10 : 0);
    const lines = wrap(node.label, size, f.file, textMax, bold);
    const subLines = node.sublabel ? wrap(node.sublabel, sub, f.file, textMax) : [];
    const tw = Math.max(...lines.map((l) => textWidth(l, size, f.file, bold)), ...subLines.map((l) => textWidth(l, sub, f.file)), 0);
    const w = Math.max(n.minWidth, Math.ceil(n.padding * 2 + (hasIcon ? iconBox + 10 : 0) + tw));
    const textH = lines.length * size * LINE + subLines.length * sub * LINE;
    const h = Math.ceil(Math.max(iconBox, textH) + n.padding * 2);
    return { w, h, lines, subLines, size, sub, iconBox };
  }
  if (n.style === 'icon') {
    const lines = wrap(node.label, size, f.file, n.maxWidth, bold);
    const subLines = node.sublabel ? wrap(node.sublabel, sub, f.file, n.maxWidth) : [];
    const tw = Math.max(...lines.map((l) => textWidth(l, size, f.file, bold)), ...subLines.map((l) => textWidth(l, sub, f.file)), 0);
    const w = Math.max(n.minWidth, Math.ceil(tw + 8));
    const h = Math.ceil(n.iconSize + 10 + lines.length * size * LINE + subLines.length * sub * LINE + 2);
    return { w, h, lines, subLines, size, sub, iconBox: n.iconSize };
  }
  // sticky
  const textMax = n.maxWidth - n.padding * 2;
  const lines = wrap(node.label, size, f.file, textMax, bold);
  const subLines = node.sublabel ? wrap(node.sublabel, sub, f.file, textMax) : [];
  const tw = Math.max(...lines.map((l) => textWidth(l, size, f.file, bold)), ...subLines.map((l) => textWidth(l, sub, f.file)), 0);
  const w = Math.max(n.minWidth, Math.ceil(tw + n.padding * 2));
  const textH = lines.length * size * LINE + subLines.length * sub * LINE;
  const h = Math.ceil(Math.max(w * 0.72, n.iconSize + 8 + textH + n.padding * 2));
  return { w, h, lines, subLines, size, sub, iconBox: n.iconSize };
}

export function measureEdgeLabel(text, theme) {
  if (!text) return null;
  const s = theme.edge.labelSize;
  const lines = wrap(text, s, theme.font.file, 160);
  const w = Math.ceil(Math.max(...lines.map((l) => textWidth(l, s, theme.font.file))) + 12);
  const h = Math.ceil(lines.length * s * LINE + 6);
  return { w, h, lines, size: s };
}

export function groupLabelHeight(theme) {
  return Math.ceil(theme.group.labelSize * LINE + 14);
}

export { LINE };
