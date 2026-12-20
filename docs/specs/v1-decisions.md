# Family tree v1: confirmed decisions (addendum to spec v0.3)

Date: 2026-12-10. Decided by Polina. These override the matching open decisions and proposals in `family-tree-technical-specification-v0.3.md`.

| ID | Topic | Decision | Replaces |
|---|---|---|---|
| V1-01 | Interaction scope | v1 has fixed nodes with auto-layout only. Moving or dragging anything (people, union dots, edges) is out of scope for v1 and will be added later. Relationships are created through editor controls, not drag gestures. | UI-03, REL-01, REL-03, REL-04, REL-06, GEO-05 drag cases, DEC-01, DEC-02 (deferred) |
| V1-02 | Single known parent | Always create an "Unknown" second parent. Every child has a union of exactly two parents. | DEC-15, DOM-01, DOM-04 |
| V1-03 | Generation depth | Default depth 2, range 0 to 5. Collateral relatives (aunts, uncles, cousins, nieces, nephews) appear. | DEC-12, FOCUS-03 |
| V1-04 | Editor hosting | A public editor (e.g. GitHub Pages) is acceptable; no access control needed. | DEC-13, EDIT-06 |
| V1-05 | URL contract | One tree page per world: `/epilogue/bloodlines.html?c=<id>` and `/prologue/bloodlines.html?c=<id>`. The 119 existing links of the form `/<world>/bloodlines/<name>.html` will be rewritten to this form. | DEC-14, SITE-03/04/06 |
| V1-06 | Delete person | Deleting a person deletes the person and their union(s), if any. Children survive without that parentage. | DEC-04 |
| V1-07 | Shared descendants | Strict collapse: a descendant hides whenever any collapsed ancestor covers them, even if another expanded line reaches them. Exception: the focal character's card always stays visible. | DEC-05, COL-07 |
| V1-08 | Viewer collapse | Collapse/expand is available in the public viewer (presentation only). | DEC-06, VIEW-03 |
| V1-09 | Relationship types | v1 shows birth parents only. **Adoptive relationships are a confirmed later requirement** (e.g. Foxglove's adopted child Apple, ex-adoptive father Rhyolite) and must be added in a later version. | DEC-11 (partially) |
| V1-10 | Hosting and publishing | Neocities free plan; `.json` and `.js` uploads are allowed. The site repo (github.com/taivy/otwip) syncs `site/` to Neocities on push to main and every 30 minutes, so committing the data file publishes it. | EDIT-05, DEC-07 |
| V1-11 | Technology | React Flow is acceptable if compiled to a static JS bundle. Choose by a short trial of the §6.2 candidates (family-chart, ELK.js + vanilla SVG, React Flow; BALKAN FamilyTreeJS and GoJS dropped by Polina on 2026-12-12 because they need a license) against the §9 hard cases; candidates screened out early (e.g. license) are recorded with the reason. | DEC-10 |
| V1-12 | Renderer | **ELK.js layout + our own plain SVG drawing** (Polina, 2026-12-20), chosen by the renderer trial ([decisions/renderer-trial.md](decisions/renderer-trial.md), #4). Family rules (partners side by side, couple order, centred parents, straight only children, separate buses) are our layer on top of ELK. Pan and zoom may use d3-zoom. family-chart rejected (one focal tree only: no cousins, duplicate cards, needs a gender field); React Flow not needed for v1 (same pictures, bigger bundle; reconsider for the editor if dragging is added). | DEC-10 |

Site facts found on inspection: prologue and epilogue are separate casts (55 and 64 characters, no shared names). Only Foxglove and Rhinestone have profile pages so far, so tree-to-profile links must handle missing pages.
