# Contributing

Thanks for helping. Keep changes small and show a rendered PNG in the pull request for anything visual.

## Setup

```bash
npm install        # also installs skills/architecture-diagrams dependencies
npm test
npm run gallery    # re-renders docs/gallery; commit the PNGs only when visuals change on purpose
```

## Where things live

| Change | Files |
|---|---|
| Spec fields and validation messages | `scripts/lib/spec.mjs`, `references/spec.md` |
| Layout (ELK options, spacing) | `scripts/lib/layout.mjs` |
| Drawing | `scripts/lib/render-svg.mjs`, `scripts/lib/shapes.mjs` |
| Lint rules | `scripts/lib/lint.mjs` and the fix table in `SKILL.md` |
| Themes | `assets/themes/*.json`, `references/themes.md` |
| Exporters | `scripts/lib/export-*.mjs` |
| Icons | `assets/icons/`, `scripts/build-icon-manifest.mjs`, `scripts/fetch-cloud-icons.mjs` |

All paths are under `skills/architecture-diagrams/`.

## Rules

- **The model never places things.** New features go into the spec as structure, never as coordinates.
- **Every error says how to fix it.** Validation and lint messages name the field and list valid options.
- **SKILL.md stays short** (under 500 lines; currently ~150). Put detail in `references/`, one level deep.
- **No vendor icons in git.** AWS/GCP/Azure/Kubernetes packs stay download-only. Bundled icons must be MIT, ISC, CC0 or similar.
- **Add a test** for each bug fix, and an eval scenario in `evals/evals.json` for each agent-behaviour bug.

## Adding a theme

1. Copy `assets/themes/clean.json` to `assets/themes/<name>.json` and change it (keys: `references/themes.md`).
2. Fonts: add the TTF (OFL or similar) and its licence to `assets/fonts/`. Add `Name-600.ttf` for real bold.
3. Run `node scripts/render.mjs ../../examples/rag-chatbot.json --theme <name>` and check the PNG.
4. Add the theme to the tables in `SKILL.md`, `references/themes.md` and the README.

## Adding brand icons

Copy the SVG from the `simple-icons` npm package into `assets/icons/brands/`, add `{ "title", "hex" }` to
`brands/brands.json`, then run `node scripts/build-icon-manifest.mjs`. Add short aliases in that script when useful.
