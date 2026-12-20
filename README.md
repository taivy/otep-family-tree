# OTEP family tree

Family tree viewer and editor for the OTEP fan site (Neocities, synced from `taivy/otwip`).

- **Viewer:** one page per world, `/epilogue/bloodlines.html?c=<id>` and `/prologue/bloodlines.html?c=<id>`, optional `&depth=0..5` (default 2). Built to static files and copied into `otwip/site/`.
- **Editor:** a static page for maintainers (GitHub Pages), loads and exports the whole `genealogy.json`.
- **v1 scope:** fixed cards with auto-layout (no dragging), birth parents only. See [docs/specs/v1-decisions.md](docs/specs/v1-decisions.md).

## Specs and plan

- [Technical spec](docs/specs/technical-spec.md) (source of truth) and [v1 decisions](docs/specs/v1-decisions.md)
- [Delivery plan and milestones](docs/PLAN.md), tracked in [GitHub milestones](https://github.com/taivy/otep-family-tree/milestones)
- [Workflow](docs/WORKFLOW.md): spec change, issue, one PR per issue

## Status

- [x] Data core (`src/core/`): format, validation, editing operations, generation-depth view, collapse, JSON import/export, URL resolution
- [x] Auto-layout (`src/layout/`): generations, partners together, parents centred over children, separate families ([how it works](docs/specs/decisions/auto-layout.md))
- [ ] Relationship lines and drawing
- [ ] Viewer page
- [ ] Editor

## Data format (`genealogy.json`)

```json
{
  "schemaVersion": 1,
  "people": [
    { "id": "marigold", "name": "Marigold", "world": "epilogue" },
    { "id": "unknown-3f9a1c2e", "name": "Unknown", "world": "epilogue", "unknown": true },
    { "id": "foxglove", "name": "Foxglove", "world": "epilogue",
      "image": "/epilogue/foxgICON.png", "profile": "/epilogue/foxglove.html" }
  ],
  "unions": [
    { "id": "u-7b21d0aa", "partners": ["marigold", "unknown-3f9a1c2e"], "children": ["foxglove"] }
  ]
}
```

- A character's `id` is its URL key (`?c=foxglove`) and never changes when the name changes.
- Every child belongs to one union of exactly two parents. With only one known parent, the editor adds an `Unknown` partner.
- `image` and `profile` are site-root paths on the OTEP site.

## Rules enforced by validation

Unique ids; unions of two distinct existing people; one union per pair; at most one birth union per person; no ancestry loops; a union and its children stay in one world. Every editing operation validates its result, so a failed operation never changes the data.

## Family view

For focal character F and depth d, a blood relative is shown if some ancestor (or F) at most d generations up has them at most d generations down. Depth 1 shows parents, siblings and children; depth 2 adds grandparents, aunts/uncles, cousins, nieces/nephews and grandchildren. Partners of shown relatives are added so every couple is complete. Collapse is strict: a collapsed person's descendants all hide, even if another line reaches them. The focal character's card always stays visible.

## Development

```sh
npm install
npm test
npm run layout:preview   # PNGs of the layout fixtures in dist/layout-preview (needs Playwright)
```

One runtime dependency, [elkjs](https://github.com/kieler/elkjs) (EPL-2.0), for layering and row order; Node 20+.
