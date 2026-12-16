// Exports an editable .drawio file (diagrams.net desktop/web, or the VS Code Draw.io extension).
import { nodeIconSvg, b64 } from './node-art.mjs';
import { kindColor } from './themes.mjs';
import { groupStyle, simplify } from './render-svg.mjs';
import { escapeXml } from './text.mjs';

const style = (o) => Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${v}`).join(';') + ';';
const r = (n) => Math.round(n * 10) / 10;

export function toDrawio(L, spec, theme, offset) {
  const cells = [];
  const abs = new Map();
  const font = theme.font.family;
  // draw.io loads Google Fonts named in fontSource, so text matches the SVG/PNG.
  const fontSource = theme.font.webfont ? encodeURIComponent('https://fonts.googleapis.com/css?family=' + theme.font.webfont.split(':')[0]) : null;
  const parentOf = (gid) => (gid ? 'g_' + gid : '1');
  const posIn = (x, y, gid) => {
    if (!gid) return { x: x + offset.x, y: y + offset.y };
    const p = abs.get(gid);
    return { x: x - p.x, y: y - p.y };
  };

  if (spec.title) {
    cells.push(`<mxCell id="title" value="${escapeXml(spec.title)}" style="${style({ text: null, html: 1, fontSize: 22, fontStyle: 1, align: 'left', verticalAlign: 'top', fontFamily: font, fontSource, strokeColor: 'none', fillColor: 'none' })}" vertex="1" parent="1"><mxGeometry x="40" y="30" width="600" height="34" as="geometry"/></mxCell>`);
  }
  for (const g of [...L.groups].sort((a, b) => a.depth - b.depth)) {
    abs.set(g.id, { x: g.x, y: g.y });
    const st = groupStyle(g, theme);
    const p = posIn(g.x, g.y, g.parent);
    const s = style({
      rounded: theme.group.radius ? 1 : 0, arcSize: 4, whiteSpace: 'wrap', html: 1, container: 1, collapsible: 0,
      fillColor: st.fill === 'none' ? 'none' : st.fill, strokeColor: st.stroke, dashed: st.dash ? 1 : 0,
      verticalAlign: 'top', align: 'left', spacingLeft: Math.round((g.titleX ?? g.x + 12) - g.x), spacingTop: 4, fontStyle: 1, fontSize: theme.group.labelSize,
      fontColor: theme.group.labelColor, fontFamily: font, fontSource,
    });
    cells.push(`<mxCell id="g_${g.id}" value="${escapeXml(g.label)}" style="${s}" vertex="1" parent="${parentOf(g.parent)}"><mxGeometry x="${r(p.x)}" y="${r(p.y)}" width="${r(g.w)}" height="${r(g.h)}" as="geometry"/></mxCell>`);
  }
  for (const n of L.nodes) {
    const N = theme.node;
    const accent = kindColor(theme, n.kind);
    const img = 'data:image/svg+xml,' + b64(nodeIconSvg(n, theme).svg);
    const value = escapeXml(`<b>${escapeXml(n.label)}</b>` + (n.sublabel ? `<br><font color="${theme.font.muted}" style="font-size:${theme.font.size - 2}px">${escapeXml(n.sublabel)}</font>` : ''));
    let s, x = n.x, y = n.y, w = n.w, h = n.h;
    if (N.style === 'icon') {
      s = style({ shape: 'image', image: img, html: 1, verticalLabelPosition: 'bottom', verticalAlign: 'top', labelPosition: 'center', align: 'center', imageAspect: 1, aspect: 'fixed', fontFamily: font, fontSource, fontSize: theme.font.size, fontColor: theme.font.color });
      x = n.x + (n.w - N.iconSize) / 2; w = h = N.iconSize;
    } else {
      const fill = N.fill === 'kind' || N.fill === 'kind-pastel' ? accent : N.fill;
      s = style({
        shape: 'label', image: img, imageWidth: N.iconSize, imageHeight: N.iconSize,
        imageAlign: N.style === 'sticky' ? 'center' : 'left', imageVerticalAlign: N.style === 'sticky' ? 'top' : 'middle',
        spacingLeft: N.style === 'sticky' ? 0 : N.iconSize + 14, spacingTop: N.style === 'sticky' ? N.iconSize : 0,
        align: N.style === 'sticky' ? 'center' : 'left', verticalAlign: 'middle',
        rounded: N.radius > 2 ? 1 : 0, arcSize: 12, whiteSpace: 'wrap', html: 1,
        fillColor: fill, strokeColor: N.stroke === 'none' ? 'none' : N.stroke, shadow: N.shadow ? 1 : 0,
        sketch: theme.rough ? 1 : null, curveFitting: theme.rough ? 1 : null, jiggle: theme.rough ? 2 : null,
        fontFamily: font, fontSource, fontSize: theme.font.size, fontColor: theme.font.color,
      });
    }
    const p = posIn(x, y, n.group);
    cells.push(`<mxCell id="n_${n.id}" value="${value}" style="${s}" vertex="1" parent="${parentOf(n.group)}"><mxGeometry x="${r(p.x)}" y="${r(p.y)}" width="${r(w)}" height="${r(h)}" as="geometry"/></mxCell>`);
  }
  const groupIds = new Set(L.groups.map((g) => g.id));
  const ref = (id) => (groupIds.has(id) ? 'g_' + id : 'n_' + id);
  for (const e of L.edges) {
    const pts = simplify(e.points, 3).slice(1, -1);
    const s = style({
      edgeStyle: L.routing === 'ORTHOGONAL' ? 'orthogonalEdgeStyle' : 'none', rounded: theme.edge.cornerRadius ? 1 : 0, html: 1,
      endArrow: e.arrow === 'end' || e.arrow === 'both' ? 'block' : 'none', endFill: 1,
      startArrow: e.arrow === 'start' || e.arrow === 'both' ? 'block' : 'none', startFill: 1,
      strokeColor: theme.edge.color, strokeWidth: theme.edge.width, dashed: e.style === 'solid' ? 0 : 1,
      dashPattern: e.style === 'dotted' ? '1 4' : null, fontFamily: font, fontSource, fontSize: theme.edge.labelSize,
      fontColor: theme.edge.labelColor, labelBackgroundColor: theme.edge.labelBg,
      sketch: theme.rough ? 1 : null, curved: theme.edge.curve ? 1 : null,
    });
    const label = [e.step != null ? e.step + '.' : '', e.label || ''].filter(Boolean).join(' ');
    const way = pts.length ? `<Array as="points">${pts.map((p) => `<mxPoint x="${r(p.x + offset.x)}" y="${r(p.y + offset.y)}"/>`).join('')}</Array>` : '';
    cells.push(`<mxCell id="${e.id}" value="${escapeXml(label)}" style="${s}" edge="1" parent="1" source="${ref(e.from)}" target="${ref(e.to)}"><mxGeometry relative="1" as="geometry">${way}</mxGeometry></mxCell>`);
  }
  return `<mxfile host="architecture-diagram-skill"><diagram id="arch" name="${escapeXml(spec.title || 'Architecture')}"><mxGraphModel grid="0" page="0" background="${theme.background}" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel></diagram></mxfile>\n`;
}
