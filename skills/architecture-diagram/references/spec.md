# Diagram spec reference

Contents: [Top level](#top-level) · [Nodes](#nodes) · [Groups](#groups) · [Edges](#edges) · [Validation](#validation)

The spec is one JSON object. Only `nodes` is required. Unknown fields are ignored.
Validate without rendering: `node scripts/validate.mjs <spec.json>`.

## Top level

| Field | Type | Default | Meaning |
|---|---|---|---|
| `title` | string | none | Large heading at top left |
| `subtitle` | string | none | Muted line under the title |
| `theme` | string | `clean` | `clean sketch cloud whiteboard blueprint mono` (`--theme` overrides it) |
| `direction` | string | `right` | Main flow: `right down left up` |
| `spacing` | string | `normal` | `compact normal roomy` |
| `routing` | string | theme | Edge shape: `orthogonal` (right angles), `polyline` (straight), `splines` (curved) |
| `legend` | boolean | `false` | Shows a colour key for the node kinds used |
| `nodes` | array | required | See below |
| `groups` | array | `[]` | See below |
| `edges` | array | `[]` | See below |

## Nodes

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique. Letters, digits, `-`, `_`; starts with a letter |
| `label` | yes | 1-3 words. Shown bold |
| `sublabel` | no | Technology or detail, shown muted under the label |
| `icon` | no | Icon name from `scripts/icons.mjs search`. Missing icons become a 2-letter monogram |
| `kind` | no | Colour role: `frontend backend data messaging infra security ai external user` |
| `group` | no | Id of the group that contains the node |

Order matters: the layout keeps the order of `nodes` inside each column (or row), also inside groups. Put nodes in reading order. When the given order would add edge crossings, the layout picks its own order instead.

## Groups

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique, shares the id space with nodes |
| `label` | no | Title at the top left of the frame |
| `type` | no | Frame style, see list below. Default `zone` |
| `parent` | no | Id of the enclosing group (nesting) |
| `color` | no | `blue green purple orange red teal gray pink yellow`, a kind name, or `#hex` |
| `icon` | no | Small icon before the label |

Types:

- Generic: `zone` (theme frame), `boundary` (dashed frame, e.g. trust boundary).
- AWS: `aws-cloud aws-account aws-region aws-az aws-vpc aws-subnet-public aws-subnet-private aws-security-group aws-autoscaling`.
- GCP: `gcp-project gcp-region gcp-zone`. Azure: `azure-subscription azure-resource-group azure-vnet`.
- Kubernetes: `k8s-cluster k8s-namespace`. Other: `onprem`.

Vendor colours and corner icons show in the `clean` and `cloud` themes. Other themes draw them in their own style.
A group with no nodes inside is not drawn.

## Edges

| Field | Required | Meaning |
|---|---|---|
| `from`, `to` | yes | Node or group ids. An edge to a group points at its frame |
| `label` | no | 1-3 words: protocol, verb or payload |
| `style` | no | `solid` (default), `dashed` (async/optional), `dotted` |
| `arrow` | no | `end` (default), `start`, `both`, `none` |
| `step` | no | Integer. Draws a numbered badge, for request sequences |

Self-loops are not supported. Merge repeated edges between the same pair into one edge with a combined label.

## Validation

Errors stop the render (exit 1). Each error names the field and lists valid values, for example:

```
- edges[3] to "dbb" does not exist. Ids: web, api, db.
- nodes[2] ("q") kind "queue" is not valid. Use one of: frontend, backend, data, ...
```

Warnings do not stop the render, but fix them before you deliver: unknown icons, empty groups, unconnected nodes,
more than 30 nodes, and layout problems found after rendering (see the SKILL.md table).
