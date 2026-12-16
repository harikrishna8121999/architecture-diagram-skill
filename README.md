# architecture-diagram-skill

**An open agent skill that draws architecture, system design and HLD diagrams that look designed, not generated.**

Ask your coding agent for a system diagram and you usually get hand-placed HTML boxes: overlapping arrows,
uneven gaps, random colours. This skill fixes the cause. The model writes only the *structure* (a small JSON spec).
A real layout engine places every box and arrow, a theme draws it, and a linter sends problems back to the model
until the picture is clean.

<p align="center"><img src="docs/gallery/how-it-works.png" alt="How the skill works: agent writes spec, ELK lays it out, theme draws it, review loops back, files come out" width="820"></p>

## Six styles, one spec

The same spec in every theme (`--theme all`):

| Clean (Eraser-like) | Sketch (Excalidraw-like) |
|---|---|
| ![clean](docs/gallery/rag-chatbot.clean.png) | ![sketch](docs/gallery/rag-chatbot.sketch.png) |
| **Cloud (AWS reference style)** | **Whiteboard (Miro-like)** |
| ![cloud](docs/gallery/rag-chatbot.cloud.png) | ![whiteboard](docs/gallery/rag-chatbot.whiteboard.png) |
| **Blueprint** | **Mono (print)** |
| ![blueprint](docs/gallery/rag-chatbot.blueprint.png) | ![mono](docs/gallery/rag-chatbot.mono.png) |

With the official cloud icon packs:

![AWS serverless](docs/gallery/aws-serverless.png)

More: [Kubernetes microservices](docs/gallery/k8s-microservices.png) ·
[GCP data pipeline](docs/gallery/gcp-data-pipeline.png) · [Event-driven](docs/gallery/event-driven.png) ·
[Three-tier AWS](docs/gallery/aws-web-app.png). Specs for all of them are in [`examples/`](examples).

## What you get

- **Real layout.** [ELK](https://eclipse.dev/elk/) (Eclipse Layout Kernel) does layered layout, nested groups and
  orthogonal edge routing. The model never writes coordinates.
- **Six themes.** `clean`, `sketch`, `cloud`, `whiteboard`, `blueprint`, `mono`. Themes are JSON, so you can add your own.
- **Icons that resolve.** 169 generic icons (Lucide) and 147 tech logos (Simple Icons) are bundled. One command fetches the
  official **AWS, Google Cloud, Azure and Kubernetes** packs from the vendors. For anything else (Slack, OpenAI, Twilio ...),
  `icons.mjs fetch <name>` downloads an open-licensed icon from [Iconify](https://iconify.design) and records its licence.
- **Vendor group frames.** `aws-region`, `aws-vpc`, `aws-subnet-private`, `gcp-project`, `k8s-namespace` and more,
  in the vendors' colours.
- **A review loop.** After each render the linter reports edges through nodes, crossings, label overlaps, long labels,
  missing icons and bad proportions, each with the fix. The skill makes the agent look at the PNG and fix the problems.
- **Editable output.** SVG and PNG, plus `.excalidraw` (excalidraw.com), `.drawio` (diagrams.net) and Mermaid
  `.mmd` (renders in GitHub, Notion, Obsidian).

## Install

Requires **Node.js 18+**. npm dependencies install on first use.

**Claude Code (plugin marketplace)**

```text
/plugin marketplace add harikrishna8121999/architecture-diagram-skill
/plugin install architecture-diagram@architecture-diagram-skill
```

**Any agent that supports [Agent Skills](https://agentskills.io)** (Claude Code, Codex, Cursor, Gemini CLI, ...):
copy the skill folder into the agent's skills directory, for example:

```bash
git clone https://github.com/harikrishna8121999/architecture-diagram-skill
cp -r architecture-diagram-skill/skills/architecture-diagram ~/.claude/skills/      # Claude Code, all projects
cp -r architecture-diagram-skill/skills/architecture-diagram .claude/skills/        # one project only
```

**Official cloud icons (optional, once per machine)**

```bash
node <skill-folder>/scripts/fetch-cloud-icons.mjs all     # AWS, GCP, Azure, Kubernetes
```

They are downloaded from each vendor and never committed: vendor terms allow use in diagrams, but not clearly
redistribution. Oracle Cloud publishes no SVG pack. Export the icons from its draw.io toolkit and import them with
`--from` (see [icons.md](skills/architecture-diagram/references/icons.md)).

## Use

Just ask:

> Draw the architecture of this repo for the README.

> AWS reference architecture for a serverless image-resize pipeline, official icons.

> Hand-drawn diagram of our RAG chatbot for a blog post. I want to edit it in Excalidraw after.

> Same diagram, whiteboard style, and add a Redis cache in front of the database.

The agent writes a spec such as [`examples/rag-chatbot.json`](examples/rag-chatbot.json), renders it, reviews the PNG,
and keeps the spec so later edits are one-line changes.

## Use it without an agent

The renderer is a normal CLI:

```bash
cd skills/architecture-diagram && npm install
node scripts/render.mjs ../../examples/aws-serverless.json --format all     # svg png excalidraw drawio mmd
node scripts/render.mjs ../../examples/rag-chatbot.json --theme all         # one file per theme
node scripts/validate.mjs my-spec.json                                      # check a spec only
node scripts/icons.mjs search "load balancer"                               # find icon names
node scripts/icons.mjs fetch slack                                          # download a missing logo
```

Spec format: [references/spec.md](skills/architecture-diagram/references/spec.md).

## Repo layout

```text
.claude-plugin/              plugin.json + marketplace.json (Claude Code install)
skills/architecture-diagram/
  SKILL.md                   what the agent reads: workflow, rules, fixes
  references/                spec, themes, icons, patterns, review checklist (read on demand)
  scripts/                   render, validate, icons, fetch-cloud-icons (+ lib/)
  assets/                    themes, fonts (OFL), icons (Lucide ISC, Simple Icons CC0)
examples/                    specs for the gallery
evals/                       scenarios to test the skill with real agents
tests/                       node --test suite (spec rules, layout, every theme, exports)
```

## Development

```bash
npm install          # installs the skill's dependencies too
npm test             # 50+ tests: SKILL.md rules, validation, every example in every theme, exports
npm run gallery      # re-render docs/gallery
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for adding themes, icons and group types.

## Credits

Built on [ELK](https://eclipse.dev/elk/) via [elkjs](https://github.com/kieler/elkjs) (EPL-2.0),
[rough.js](https://roughjs.com) (MIT), [resvg-js](https://github.com/yisibl/resvg-js) (MPL-2.0),
[opentype.js](https://opentype.js.org) (MIT) and [fflate](https://github.com/101arrowz/fflate) (MIT).
Icons: [Lucide](https://lucide.dev) (ISC), [Simple Icons](https://simpleicons.org) (CC0).
Fonts: Inter, Architects Daughter, Patrick Hand, JetBrains Mono (SIL OFL 1.1).

The styles take inspiration from Excalidraw, Eraser, Miro and the AWS, Google Cloud and Azure architecture guidelines.
This project is not affiliated with or endorsed by any of them. All product names, logos and brands belong to their owners.

## License

[MIT](LICENSE). Bundled icons and fonts keep their own licences: see
[assets/icons/LICENSES.md](skills/architecture-diagram/assets/icons/LICENSES.md).
