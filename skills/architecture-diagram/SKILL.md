---
name: architecture-diagram
description: Draws professional software architecture diagrams (system design and HLD / high-level design, cloud on AWS/GCP/Azure, Kubernetes, microservices, event-driven, data pipelines, RAG and AI systems) as SVG and PNG, plus editable Excalidraw, draw.io and Mermaid files. Six styles - clean (Eraser-like), sketch (Excalidraw-like), cloud (AWS reference style), whiteboard (Miro-like), blueprint, mono. Use when the user asks for an architecture, system design, HLD, infrastructure, cloud, deployment, component or data-flow diagram, or wants to visualize how services connect. The agent writes a small JSON spec and a layout engine places every box and arrow.
license: MIT
compatibility: Requires Node.js 18+ and npm. Dependencies install on first run. Cloud vendor icon packs need internet once.
metadata:
  author: Harikrishna V Shetty
  version: "0.1.0"
---

# Architecture diagrams

Hand-written SVG or HTML diagrams look bad: boxes overlap, arrows cross, spacing is uneven.
This skill splits the work. **You decide the structure. The scripts decide the geometry.**

- You write a JSON spec: nodes, groups, edges. Never write coordinates, SVG or HTML.
- `scripts/render.mjs` lays it out with ELK (Eclipse Layout Kernel), draws it in a theme, and checks the result.
- You look at the PNG, fix the spec, and render again.

All paths below are relative to this skill's folder. Run scripts with the folder's absolute path, e.g.
`node /path/to/architecture-diagram/scripts/render.mjs`. The first run installs npm dependencies by itself.

## Workflow

Copy this checklist and tick it off:

```
- [ ] 1. List components, connections and boundaries
- [ ] 2. Pick a theme
- [ ] 3. Find icon names
- [ ] 4. Write the spec JSON
- [ ] 5. Render
- [ ] 6. Look at the PNG and fix every warning; repeat 5-6 until clean
- [ ] 7. Deliver the files
```

**1. Understand the system.** From the user's words, or from the code: read docker-compose, Terraform, Kubernetes
manifests, serverless configs, package manifests and entry points. Decide what the diagram must show. One diagram = one
idea. Over ~15 nodes, make an overview diagram plus detail diagrams.

**2. Pick a theme.** Default: `clean`. Use the user's words to choose:

| User says | Theme |
|---|---|
| modern, clean, Eraser, docs, README (default) | `clean` |
| hand-drawn, sketch, Excalidraw, informal, blog | `sketch` |
| AWS/GCP/Azure reference architecture, official icons | `cloud` |
| whiteboard, Miro, sticky notes, workshop, brainstorm | `whiteboard` |
| blueprint, dark, engineering drawing, cover image | `blueprint` |
| black and white, print, paper, interview, slide | `mono` |

Render more than one with `--theme all` when the user is unsure. Details: [references/themes.md](references/themes.md).

**3. Find icons.** Never invent icon names. Search:

```bash
node scripts/icons.mjs search postgres      # -> brands:postgresql
node scripts/icons.mjs search queue         # -> generic:list-ordered (alias "queue")
node scripts/icons.mjs sets                 # installed sets, incl. cloud packs
```

Bundled: 169 generic icons (Lucide) and 147 brand logos (Simple Icons). Common short names work: `db`, `cache`,
`queue`, `lb`, `api`, `user`, `mobile`, `llm`, `k8s`, `kafka`, `postgres`, `redis`, `react`.

Official AWS, GCP, Azure and Kubernetes icons are NOT bundled (vendor terms). For a cloud diagram, check
`icons.mjs sets`. If the pack is missing, run `node scripts/fetch-cloud-icons.mjs aws` (or `gcp`, `azure`, `k8s`,
`all`). Then use names like `aws:lambda`, `aws:s3`, `gcp:bigquery`, `azure:aks`, `k8s:pod`.

No local match for a named product (Slack, OpenAI, Twilio ...)? Download an open-licensed icon from Iconify:

```bash
node scripts/icons.mjs fetch slack          # saves custom:slack (licence checked, attribution written)
node scripts/icons.mjs fetch pinecone --list   # see candidates first; then --pick logos:pinecone-icon
```

Use the printed name and check the icon in the PNG. If it is wrong, re-run with `--pick`. Offline or no result:
use a generic icon, or leave the 2-letter monogram. Never draw icons by hand or take them from random websites.
Details: [references/icons.md](references/icons.md).

**4. Write the spec.** Save it next to where the user wants the image (default `docs/diagrams/<name>.json`).

```json
{
  "title": "Orders platform",
  "subtitle": "Request path and async fulfilment",
  "theme": "clean",
  "direction": "right",
  "groups": [
    { "id": "vpc", "label": "Private VPC", "type": "aws-vpc" }
  ],
  "nodes": [
    { "id": "web", "label": "Web app", "sublabel": "React", "icon": "react", "kind": "frontend" },
    { "id": "api", "label": "Orders API", "sublabel": "Node.js", "icon": "nodejs", "kind": "backend", "group": "vpc" },
    { "id": "db", "label": "Orders DB", "sublabel": "PostgreSQL", "icon": "postgres", "kind": "data", "group": "vpc" },
    { "id": "q", "label": "Events", "sublabel": "Kafka", "icon": "kafka", "kind": "messaging", "group": "vpc" }
  ],
  "edges": [
    { "from": "web", "to": "api", "label": "HTTPS" },
    { "from": "api", "to": "db", "label": "SQL" },
    { "from": "api", "to": "q", "label": "order.created", "style": "dashed" }
  ]
}
```

Field summary (full schema with every option: [references/spec.md](references/spec.md)):

- **nodes**: `id`, `label` (1-3 words), `sublabel` (tech or detail), `icon`, `kind`, `group`.
  `kind` sets the colour: `frontend backend data messaging infra security ai external user`.
- **groups**: `id`, `label`, `type`, `parent` (to nest), `color`. Types: `zone` (default), `boundary`,
  `aws-cloud aws-account aws-region aws-az aws-vpc aws-subnet-public aws-subnet-private aws-security-group aws-autoscaling`,
  `gcp-project gcp-region gcp-zone azure-subscription azure-resource-group azure-vnet k8s-cluster k8s-namespace onprem`.
- **edges**: `from`, `to` (node or group ids), `label`, `style` (`solid dashed dotted`), `arrow` (`end start both none`),
  `step` (number badge for a sequence).
- **top level**: `title`, `subtitle`, `theme`, `direction` (`right down left up`), `spacing` (`compact normal roomy`),
  `routing` (`orthogonal polyline splines`), `legend` (true shows the kind colours).

**5. Render.**

```bash
node scripts/render.mjs docs/diagrams/orders.json                       # SVG + PNG next to the spec
node scripts/render.mjs docs/diagrams/orders.json --format all          # + .excalidraw .drawio .mmd
node scripts/render.mjs docs/diagrams/orders.json --theme all           # one file per theme
```

Exit code 1 means spec errors. Each error names the field and lists valid values. Fix and run again.

**6. Review. This step is required.** Open the PNG with your image-reading tool and look at it. Then go through
[references/review-checklist.md](references/review-checklist.md). Fix every warning the renderer printed:

| Warning | Fix in the spec |
|---|---|
| very wide / very tall | change `direction`; or group nodes so layers get shorter |
| edge passes through node | reorder `nodes` (the layout keeps their order); change `direction`; group related nodes |
| N edge crossings | reorder nodes so connected ones are adjacent; split the diagram |
| label overlaps | shorten edge labels to 1-3 words; `"spacing": "roomy"` |
| label wraps to N lines | shorten `label`; move detail to `sublabel` |
| icon not found | use a name from `icons.mjs search`; fetch the cloud pack; or `icons.mjs fetch <name>` |
| node with no edges | connect it or delete it |
| edges run on the same line | reorder nodes; change `direction`; split the diagram |
| edge crosses a group title | shorten the group `label` (put detail in the subtitle); reorder nodes; change `direction` |

Stop when there are no warnings and the picture reads clearly from left to right (or top to bottom).
Do not deliver a diagram that still has warnings. If one cannot be fixed, tell the user which one and why.

**7. Deliver.** Give the paths of the SVG and PNG. Mention the editable exports
(`.excalidraw` for excalidraw.com, `.drawio` for diagrams.net, `.mmd` for Mermaid in GitHub/Notion) and create
them with `--format all` when the user wants to edit the diagram. Keep the spec JSON: it is the source of truth for
later changes.

## Design rules

- Flow goes one way: requests left to right (`right`), layers top to bottom (`down`).
- Order `nodes` in reading order. The layout keeps that order inside each column, also inside groups. It only
  drops the order when keeping it would add edge crossings.
- Labels: nouns, 1-3 words ("Orders API"). Put technology in `sublabel` ("Node.js").
- Edge labels: protocols or verbs, 1-3 words ("HTTPS", "publishes", "SQL"). Not every edge needs one.
- Use `dashed` for async or optional flows, `step` numbers for a request sequence.
- Use groups for real boundaries: network, account, cluster, team, trust zone. Do not nest more than 3 levels.
- Use `kind` consistently: same kind = same colour = same meaning. Add `"legend": true` when kinds carry meaning.
- Put checks and filters (guards, validators, rate limiters) inside the path they check: `A -> guard -> B`.
  Only real sources (users, clients, schedulers) have no incoming edge.
- Keep side concerns (evals, monitoring, logging, admin tools) out of the main-flow groups. Put them at the edge
  of the diagram or in their own group, so they do not stretch the main flow.
- One icon per meaning: two different nodes never share an icon.
- Patterns for common systems (3-tier, microservices, event-driven, RAG, data pipeline, Kubernetes):
  [references/patterns.md](references/patterns.md).
