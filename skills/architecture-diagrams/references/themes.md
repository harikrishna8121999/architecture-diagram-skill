# Themes

Each theme is a JSON file in `assets/themes/`. All themes share one layout, so switching theme never moves nodes
much. Render every theme at once with `--theme all`.

| Theme | Looks like | Node style | Edges | Font |
|---|---|---|---|---|
| `clean` | Eraser, modern SaaS docs | White cards, soft shadow, tinted icon badge | Grey, right angles, rounded corners | Inter |
| `sketch` | Excalidraw | Rough hand-drawn boxes, pastel hachure fill | Rough straight lines, open arrows | Architects Daughter |
| `cloud` | AWS / GCP / Azure reference architectures | Big icon, label below, no box | Thin grey, right angles | Inter |
| `whiteboard` | Miro board | Coloured sticky notes, icon on top | Thick black, rounded right angles | Patrick Hand |
| `blueprint` | Engineering drawing | White outline boxes on blue grid | Light lines, right angles | JetBrains Mono |
| `mono` | Print / paper | Black outline boxes, grey icons | Black, right angles | Inter |

## Choosing

- Docs, READMEs, design reviews: `clean`.
- Blog posts, talks, informal explainers: `sketch` or `whiteboard`.
- Cloud reference architecture with official icons: `cloud` (fetch the vendor pack first).
- Slides on a dark background or cover images: `blueprint`.
- Papers, printed handouts, interview answers: `mono`.

## Kind colours

`kind` maps to the theme palette, so meaning stays the same across themes:
`frontend`, `backend`, `data`, `messaging`, `infra`, `security`, `ai`, `external`, `user`.
`blueprint` and `mono` ignore kind colours on purpose.

## Adding a theme

Copy `assets/themes/clean.json` to a new name and edit it. Keys:

- `background`, `grid` (`{type: dots|lines, size, color}` or `null`)
- `font`: `file` (a TTF in `assets/fonts/`; add `Name-600.ttf` for real bold), `family`, `fallback`, `webfont`
  (Google Fonts family for the SVG `@import`), `size`, `color`, `muted`, `titleSize`, `weight`
- `rough`: `null` for crisp lines, or rough.js options (`roughness`, `bowing`, `fillStyle`, `hachureGap`)
- `node`: `style` (`card`, `icon`, `sticky`), sizes, `fill` (colour, `kind` or `kind-pastel`), `stroke`, `shadow`,
  `iconBox` (`badge`, `plain`, `tile`), `iconTint` (`kind`, `text`, `white` or a colour), `iconMono`
- `edge`: `color`, `width`, `routing` (`ORTHOGONAL`, `POLYLINE`, `SPLINES`), `cornerRadius`, `arrow`
  (`triangle`, `open`), label colours
- `group`: frame `fill`, `stroke`, `dash`, `radius`, label style, `labelOutside`
- `vendorGroups`: `true` to use AWS/GCP/Azure frame colours
- `palette`: colour per kind plus `default`
