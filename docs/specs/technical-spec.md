# Family Tree Builder — Technical Specification

**Version:** 0.4.1 · v1 baseline (decisions folded in)  
**Date:** 2026-12-20  
**Approach:** Specification-Driven Development (SDD)  
**Target:** Reusable OTEP fan-site family tree viewer and dedicated genealogy editor, compatible with static Neocities hosting

## 0. How to use this document

This specification consolidates the available project conversations and implementation feedback. It is intended to replace the scattered chat instructions as the baseline for a clean implementation, not to patch the last prototype. Review the open decisions before freezing v1.0. Keep requirement IDs stable and reference them in implementation tasks and tests.

Status labels:

- **Confirmed (C):** explicitly requested or accepted by the user in the available conversation history.
- **Proposed (P):** a design decision, acceptance criterion, safety invariant, or implementation recommendation inferred from the requirements; not yet approved.
- **Open (O):** ambiguous, conflicting, or not yet decided. A suggested default may be given, but it is not a confirmed requirement.
- **C/P:** the underlying capability is confirmed, but part of its detailed behavior or implementation is proposed.

Priorities: **P0** = core correctness / first usable release; **P1** = remaining requested MVP capabilities or quality improvements; **Later** = not committed to MVP. Priority assignments, architecture, test thresholds and delivery phases are proposed, not historical commitments. Acceptance criteria translate requirements into observable behavior; they are proposed unless the source explicitly establishes them.

Source coverage is limited to the current conversation and retrieved excerpts/summaries of related project chats. Full transcripts and the latest complete source repository were not available. The earlier story DAG editor is a related technical experiment, not the same product; its story-specific fields and functionality are not imported as requirements. See §12 for traceability. Version 0.2.0 incorporates the newly confirmed OTEP/Neocities integration, URL-driven character selection and editor requirement. Existing requirement IDs are retained; new site-specific requirements use SITE, FOCUS and EDIT prefixes. The exact site routing/template implementation has not been inspected. Version 0.3.0 incorporates the four product decisions in S7: bounded generation depth first (branch expansion later, with ordering reversible if the technical spike demonstrates a simpler approach), a maintainer-oriented editor preferably hosted for free, separate character-specific viewer pages, and manual JSON publication. Hosting provider, access control, precise family-depth semantics and URL syntax remain proposed or open. Existing IDs are retained.

> **v0.4.0 (2026-12-12):** This file now lives in the repository and is the source of truth. Polina's confirmed v1 decisions ([v1-decisions.md](v1-decisions.md), IDs V1-01 to V1-11) are folded in: each affected requirement and every row of the decision register (§11) is annotated with the decision that resolves or defers it. Where an annotation and the original text disagree, the annotation and v1-decisions.md win. The delivery plan in [docs/PLAN.md](../PLAN.md) replaces the proposed phases in §10.

---

## 1. Product overview

### 1.1 Purpose

Build a reusable browser-based family tree component for the OTEP fan site, plus a dedicated editor for site maintainers. The site is a plain static website hosted on Neocities. Visitors must be able to open a dedicated character-specific family tree page directly by URL, without custom family-tree code per character. The tree is separate from the existing profile page. Maintainers must be able to edit the shared genealogy visually and publish updated data. The viewer and editor are two entry points into the same family-tree feature. It must represent actual parent-pair relationships, not merely a conventional expandable tree or a generic node-link diagram. A family may have multiple founders, siblings, multiple partners, unknown parents, shared ancestors and disconnected branches whose relationship to the rest of the family is not yet known.

The user should be able to construct the graph visually, move characters freely, attach images, collapse descendants, automatically arrange the graph and save/load it as JSON. A clean public viewer should display a readable pedigree without editor controls on nodes. The editor retains the earlier graph-editing requirements, including its own view-only preview mode.

### 1.2 Goals

- Static hosting compatibility: deploy HTML, CSS, JavaScript, JSON and image assets; no required application server or database.
- One reusable viewer on a separate family-tree page, initialized from the current URL, with no character-specific JavaScript; configurable generation depth in the first release.
- A dedicated editor and a shared genealogy dataset; changes to one relationship propagate to every affected character view after publication (proposed data architecture).
- Correct family relationships, independent of rendering or layout.
- Conventional, readable top-to-bottom pedigree geometry, as in the supplied illustrated family-tree references.
- Generic behavior for arbitrary valid data, not special cases for the initial demo family.
- Intuitive drag-and-connect interactions, with no accidental nodes or relationships.
- Reliable editing, layout and persistence that do not regress when another feature changes.
- A library-independent specification; plain JavaScript is preferred where practical, and React Flow is not mandatory.

### 1.3 Non-goals for the initial release (P)

Accounts, authentication, multi-user collaboration, a hosted database, GEDCOM support, automatic discovery of real-world relatives, DNA calculations, birth/death dates, relationship timelines, advanced relationship categories, search, undo/redo, PNG/PDF export and custom themes are not established MVP requirements. They can be considered later. Browser editing and a no-install hosted editor are in scope (free hosting preferred). Direct writes to the deployed site and automatic publishing are explicitly outside the MVP; shared cloud drafts and authenticated access are not yet established requirements. Dynamic extended-family expansion is deferred unless the technical spike demonstrates it is easier to deliver first. Do not confuse the previous preview request (two roots, depth three) with a product limit.

## 2. Domain concepts and invariants

### 2.1 Entities

| Concept | Definition |
|---|---|
| Person | An individual or fictional character; has stable identity, name and optional image. May be a founder, parent, child, or several of these. |
| Union | A relationship between exactly two distinct people, through which their children are represented. A union may have zero, one or many children. It is not a person or a generation. |
| Child relationship | A directed link from a union to a person. Represents the two union partners as that person's parents. |
| Unknown parent | A real placeholder record in the graph for a parent whose identity is not yet known. |
| Founder / unlinked person | A person with no recorded parent union. This does not assert that they have no parents in reality. |
| Component | A connected group of people and unions, ignoring direction for the purpose of layout. Multiple components may coexist. |
| Generation | A visual/relative layout rank, not an identity or a relationship. |
| Sibling bus | A shared horizontal connector branching from a union to its children. It is a visual construct, not a separate family relationship. |

### 2.2 Domain rules

| ID | Status | Rule |
|---|---|---|
| DOM-01 | C | Every recorded child relationship has exactly two parents via a union. A standalone person may have no recorded parents. **V1-02:** confirmed, an Unknown second parent is always created. |
| DOM-02 | C | Allow multiple roots, unlinked people and disconnected family components. |
| DOM-03 | C | A person can have multiple partner unions; each union has its own children. |
| DOM-04 | C | An unknown parent can be created automatically when a relationship requires a second parent. **V1-02:** confirmed, mandatory. |
| DOM-05 | P | A person has at most one incoming biological parent union. Other relationship types are outside the initial model. |
| DOM-06 | P | Partners must be distinct existing people; disallow duplicate unordered partner pairs and duplicate child links. |
| DOM-07 | P | The ancestry graph must be acyclic. Reject self-parenting and ancestry cycles, including those involving multiple unions. Partner links themselves are not ancestry edges. |
| DOM-08 | P | IDs are unique, stable and independent of labels, array indexes and the size of the graph. Generate IDs robustly after import/reset. |
| DOM-09 | C/P | Deleting a union removes that relationship and its child links, not the people. Other unions remain unchanged. The precise semantics of deleting a person or an individual partner link are open (DEC-04). **V1-06:** deleting a person deletes the person and their union(s); children survive without that parentage. |
| DOM-10 | P | Rendering edges, sibling buses, handles, selection, collapse visibility and layout ranks must not create, destroy or duplicate domain relationships. |

The family structure is a directed acyclic graph (DAG) when viewed through ancestry relationships. It is not necessarily a tree: a person may be reachable through multiple ancestry paths. Do not implement traversal assuming one unique path to each node. Do not enforce acyclicity on the undirected partnership graph.

### 2.3 Proposed canonical data contract

Use a normalized, renderer-independent model. A union stores its partner IDs and child IDs; do not also persist an independent set of relationship edges that can disagree with those IDs. Positions and collapse state are document presentation state, not genealogy facts. The following example is illustrative, not a commitment to an exact schema or a migration of an existing export.

```json
{
  "schemaVersion": 1,
  "people": [
    { "id": "p1", "name": "Grandpa" },
    { "id": "p2", "name": "Grandma" },
    { "id": "p3", "name": "Dad" },
    { "id": "p4", "name": "Unknown", "isPlaceholder": true },
    { "id": "p5", "name": "Me" }
  ],
  "unions": [
    { "id": "u1", "partnerIds": ["p1", "p2"], "childIds": ["p3"] },
    { "id": "u2", "partnerIds": ["p3", "p4"], "childIds": ["p5"] }
  ],
  "presentation": {
    "positions": {
      "p1": { "x": 0, "y": 0 },
      "p2": { "x": 400, "y": 0 },
      "p3": { "x": 200, "y": 260 },
      "p4": { "x": 600, "y": 260 },
      "p5": { "x": 400, "y": 520 },
      "u1": { "x": 340, "y": 75 },
      "u2": { "x": 540, "y": 335 }
    },
    "collapsedPersonIds": []
  }
}
```

Optional person fields: `image` (format TBD, e.g. data URL or asset reference). Union positions are shown as center coordinates; person positions as top-left coordinates, with fixed dimensions in this example. An implementation must document this distinction or use a consistent coordinate convention. The example has no sex/gender field, in accordance with the request to remove it from the editor. Whether to retain old metadata on migration is open.

### 2.4 OTEP character identity and site mapping (proposed)

A canonical person ID identifies a character independently of their display name and URL. A character may have a dedicated family-tree route (or several aliases), a portrait asset URL and a separate existing profile link. The tree route may be derived from the stable ID instead of stored per character. Unknown placeholders may have no public profile route. The URL-to-ID mapping can live in the genealogy JSON or be derived from an existing site-wide character registry, if one exists. Do not create a second independent character catalogue without first checking the site's existing data model.

Illustrative addition to a person record (not the final site schema):

```json
{
  "id": "char1",
  "name": "Character One",
  "pagePath": "/char1",
  "image": "/images/characters/char1.png"
}
```

Use unique normalized paths or an explicit alias index. Do not assume a basename alone is unique across directories. Display-name changes must not change the canonical ID. Route changes must update the mapping; aliases are optional. The earlier sample IDs and positions remain illustrative.

Suggested derived indexes: `personById`, `unionById`, `unionsByPerson`, `parentUnionByPerson`, `childrenByUnion`. Use one canonical graph and derive renderer-specific nodes and edges from it. Avoid maintaining competing copies of the same relationships in state.

## 3. Functional requirements

### 3.1 Canvas, navigation and person editing

| ID | Status / priority | Requirement and acceptance criteria |
|---|---|---|
| UI-01 | C / P0 | Display a top-to-bottom family graph with multiple roots and branches. A valid default graph is visible on startup. A small fixed demo is useful for development, but the app must work with arbitrary valid datasets and an empty graph. |
| UI-02 | C / P0 | Add a person independently of existing relationships. Place the new person in the intended canvas area, not always at the first generation or a fixed overlapping position. |
| UI-03 | C / P0 | Drag people freely in edit mode. Their connected lines follow continuously, including during dragging and after release. **Deferred to Later by V1-01** (no dragging in v1). |
| UI-04 | C / P1 | Edit a person's name and add an image. The portrait occupies a substantial part of the node; names remain legible. No Sex input or redundant question-mark sex indicator. |
| UI-05 | P / P0 | Pan, zoom and fit the graph; translate screen coordinates to graph coordinates correctly at any zoom/pan. Controls must not prevent normal canvas interaction. |
| UI-06 | C/P / P0 | Support selection and an inspector or equivalent editing UI. Multi-select two people for Make union if that workflow is retained; selected state must be reliable. |
| UI-07 | P / P1 | Remove or replace an image, provide a placeholder for absent/broken images, and show clear validation/error messages. |

### 3.2 Relationship creation and editing

| ID | Status / priority | Requirement and acceptance criteria |
|---|---|---|
| REL-01 | C / P0 | Create a union by dragging a connection between two people. Show the connection during the gesture. One action creates exactly one union with two partners and visible connected lines. **V1-01:** v1 creates unions through editor controls; drag gesture deferred to Later. |
| REL-02 | C / P0 | The union has a visible red-dot or equivalent relationship control in edit mode, even if it has no children. |
| REL-03 | C / P0 | Create a child by dragging from the union's child handle onto empty canvas. The new person is attached to that union and placed at the drop location. **V1-01:** v1 adds children through editor controls; drag gesture deferred to Later. |
| REL-04 | C / P0 | Attach an existing person by dragging from the union to the person's child-attachment handle. Do not create a duplicate person. **V1-01:** v1 attaches children through editor controls; drag gesture deferred to Later. |
| REL-05 | C / P0 | When creating a partnership by dragging to empty canvas, support automatically creating an Unknown partner and the union. The placeholder is editable like other people. **V1-01/V1-02:** v1 offers an "Add Unknown partner" control instead of a drop on empty canvas. |
| REL-06 | C / P0 | Union nodes are draggable in edit mode (explicitly accepted earlier). Moving one must keep all its lines connected. Automatic centering is a relayout/default-position behavior, not a reason to silently disable dragging. See DEC-01. **Deferred to Later by V1-01.** |
| REL-07 | C / P0 | Delete a union/relationship without deleting its people. Remove all corresponding visual lines and child links; keep other relationships intact. |
| REL-08 | C/P / P1 | Provide a way to detach a child from its parents without deleting the person. Prior prototype included an inspector action. Exact interaction can be chosen in UI design. |
| REL-09 | P / P0 | Validate all relationship operations atomically. Invalid, duplicate or cyclic connections do not partially change the graph. Dropping on a node/handle must not also trigger the empty-canvas action. |
| REL-10 | C/P / P1 | A Make union action for two selected people and an Add child action were requested in the separate React implementation. Drag-to-connect is the primary later workflow; retaining both is proposed pending DEC-03. |
| REL-11 | O / P0 | The earlier two bottom mate handles were explicitly criticized as weird and unintuitive. The replacement interaction must be settled before UI implementation (DEC-02). Do not treat the old handle arrangement as a confirmed design. **V1-01:** no drag handles in v1; resolved for v1, revisit with dragging. |

**Suggested interaction design (P):** one bidirectional partnership handle per person, one incoming parent handle at the top, and one child-creation handle on the union. In a side-to-side pedigree design the partnership handle could instead appear on hover or use a dedicated connect mode. The key is that either person can initiate a partnership and the target is obvious. The exact placement, appearance and gestures require review. A visible connector during dragging, valid-target highlighting and cancellation on Escape are proposed usability criteria.

### 3.3 Collapse and expand

| ID | Status / priority | Requirement and acceptance criteria |
|---|---|---|
| COL-01 | C / P0 | Any person can collapse and expand their descendants individually. The selected person does not disappear. |
| COL-02 | C / P0 | Collapse hides descendants from ALL of that person's unions, not only a focused partner relationship. |
| COL-03 | C / P0 | Collapse hides descendants only, not the selected person's partner(s) or own union(s) solely because of collapse. The separate React chat explicitly requested retaining spouse/union. |
| COL-04 | C / P1 | Expand all restores all collapsed branches. |
| COL-05 | P / P0 | Traverse descendants recursively to arbitrary depth, with visited sets. Collapsing is a visibility operation, not deletion; graph topology and stored positions are unchanged. |
| COL-06 | P / P0 | Hide child connectors for hidden children; do not show a sibling bus with no visible children. Hide unions with hidden endpoints to avoid orphan lines (unless a different explicit shared-branch policy is chosen). |
| COL-07 | O / P0 | Define behavior for shared descendants, nested collapsed branches and partners of hidden descendants (DEC-05). **V1-07:** strict collapse; the focal card always stays visible. |

Example: if A has unions with B and C, and those unions have children D and E, collapsing A hides D, E and their descendants. A, B, C and A's two unions remain visible, unless another collapse independently hides an endpoint. Expanding A restores its branch, subject to other collapse flags. This example follows the confirmed all-relationships rule; handling of shared paths is proposed in DEC-05.

### 3.4 View-only mode

| ID | Status / priority | Requirement and acceptance criteria |
|---|---|---|
| VIEW-01 | C / P1 | Toggle between editable and non-editable modes. In view mode the red union dots and connection handles are hidden. |
| VIEW-02 | C / P1 | Relationship lines remain visible and connected in view mode, including at the invisible union junction. No gaps where a hidden dot used to be. |
| VIEW-03 | P / P1 | View mode disables mutations: drag, connect, add/delete, edit, import/reset and relayout. Pan, zoom and fit remain available. Collapse/expand in view mode is an open presentation-only decision (DEC-06). **V1-08:** collapse/expand is available in the public viewer. |
| VIEW-04 | P / P1 | Switching modes repeatedly does not alter topology or positions. Do not unmount geometry-critical anchors unless the renderer explicitly supports that safely. |

### 3.5 JSON and default data

| ID | Status / priority | Requirement and acceptance criteria |
|---|---|---|
| DATA-01 | C / P1 | Export current graph state as JSON. It should be usable as input to a future session or as the default graph. |
| DATA-02 | C / P1 | Import JSON and load default nodes/relationships from JSON rather than hardcoding a specific demo in rendering code. |
| DATA-03 | P / P1 | Round-trip preserves people, unions, children, names, images, IDs, positions and any persisted collapse flags. No transient synthetic edges or renderer measurements in canonical JSON. |
| DATA-04 | P / P1 | Validate schema, references, IDs, finite coordinates and domain invariants before committing import. Invalid import leaves the current graph intact and explains the problem. |
| DATA-05 | P / P1 | Provide reset to default with confirmation if it would discard changes. Clipboard export and a JSON textarea were previous prototype features; downloadable file import/export is a proposed usability improvement. |
| DATA-06 | O / Later | Automatic local persistence, shared persistence/backend and legacy snapshot compatibility are not fully established for the family builder. Decide separately (DEC-07, DEC-08). |

### 3.6 Static site integration and URL resolution

| ID | Status / priority | Requirement and acceptance criteria |
|---|---|---|
| SITE-01 | C / P0 | Run on the existing plain Neocities site. The deployed viewer must work using static assets; no required server-side rendering, API server or database. |
| SITE-02 | C / P0 | One reusable viewer component works for every dedicated character family-tree page. Adding a character requires data and a valid page/route, not custom viewer JavaScript, per-character rendering logic or hand-authored graph markup. |
| SITE-03 | C / P0 | Derive the focal character automatically from the dedicated family-tree URL. Opening or refreshing the URL for char1 renders char1's family; the URL for char2 renders char2's family. Exact URL syntax is open (DEC-14). **V1-05:** `/<world>/bloodlines.html?c=<id>`. |
| SITE-04 | P / P0 | Resolve the focal ID from the agreed URL contract (path segment or explicit query parameter), using a shared route-to-ID mapping or existing character registry as needed. Handle actual site URL conventions and aliases where applicable; reject missing, unknown or ambiguous IDs. Ignore unrelated query/hash values. **V1-05:** query parameter `c`. |
| SITE-05 | P / P0 | A dedicated family-tree page or generated shared template mounts the viewer in its designated container. Use a configurable base path or site-root-relative asset paths so all routes load the same script, stylesheet and JSON. Existing character profiles may link to the tree using a shared URL builder; do not inject the full viewer into profiles for MVP. |
| SITE-06 | P / P0 | Direct navigation requires a real static page served by Neocities, or a real shared viewer page with an ID in its URL. Do not assume arbitrary SPA paths are rewritten to `index.html`. If new character routes must be generated, generate static HTML from one template; no manual per-character code. **V1-05:** one real static page per world; 119 old links rewritten. |
| SITE-07 | P / P0 | Provide local loading, missing-data, unknown-character and fetch-error states. An existing character with no recorded relatives renders their own card or an explicit empty-family state, not an unrelated tree. Failure must not break the surrounding character page. |
| SITE-08 | P / P1 | Integrate the dedicated tree page without conflicting with existing site styles, navigation or page layout. Use scoped CSS, a correctly sized responsive container and a mobile-friendly pan/zoom interaction. |
| SITE-09 | P / P0 | All affected character views consume one published genealogy dataset or deterministic projections generated from it. No duplicated hand-maintained per-character family JSON. |
| SITE-10 | P / P1 | Published assets must be usable from Neocities directly, including hard refresh and nested paths. Use compatible dependency packaging; a local build step is allowed but the deployed site must remain static. |
| SITE-11 | C / P0 | Public family trees open on a separate character-specific family-tree page, not embedded in the existing profile. A shared viewer page with a character ID in the URL satisfies this requirement if direct links and refresh work. |

Example integration (illustrative markup for the shared dedicated viewer page, not a required API):

```html
<div id="family-tree"></div>
<link rel="stylesheet" href="/family-tree/viewer.css">
<script type="module" src="/family-tree/viewer.js"></script>
```

The same script reads the current URL, resolves the character ID, loads and validates shared data, derives a family view, and mounts it. No `char1`/`char2` constant is embedded in the page script.

**Proposed MVP URL contract:** `/family-tree/index.html?character=char1` and `/family-tree/index.html?character=char2`. These use one actual static HTML file, with `URLSearchParams` resolving the focal ID. A new character can receive a working tree link after a data-only update, without deploying another HTML file. Cleaner URLs such as `/family-tree/char1/` are an alternative if generated static pages are preferred; a build step must then create the corresponding files. Do not assume Neocities provides arbitrary SPA rewrites. The actual site templates and routes must be checked before finalizing the contract.

### 3.7 Character-focused family projection

| ID | Status / priority | Requirement and acceptance criteria |
|---|---|---|
| FOCUS-01 | C / P0 | Every character with a valid route can open their own family tree by navigating to that route. The viewer selects the family automatically. |
| FOCUS-02 | P / P0 | Resolve the focal character by stable ID, then derive the visible family from the canonical graph. Do not mutate the shared data or create duplicate character records. Exclude unrelated disconnected components. |
| FOCUS-03 | C/P / P0 | Support configurable generation depth in the first release. The focal person remains visible and unrelated components are excluded. The exact depth defaults, bounds, controls and collateral-relative policy are proposed below and remain open (DEC-12). **V1-03:** default depth 2, range 0 to 5, collateral relatives appear. |
| FOCUS-04 | P / P1 | Clearly identify the focal character, preserve valid relationship junctions and fit the resulting view. A focal change does not rewrite canonical positions or topology. |
| FOCUS-05 | P / P1 | Where a displayed relative has a valid public profile route, allow navigation to that character's page. Unknown placeholders without routes remain non-links. Exact gesture is open. |
| FOCUS-06 | P / P0 | Keep projection, layout and collapse separate. A viewer's temporary collapse state must not change the editor's master graph or hide the focal character on initial load. |
| FOCUS-07 | P / P0 | Changing the generation-depth setting recomputes the focal projection and its layout/geometry without changing the canonical graph or editor positions. The same character appears at most once; omit incomplete junctions and dangling paths. |
| FOCUS-08 | C/P / Later | Initially show close relatives with individually expandable extended-family branches in a later release. The user permits reversing the delivery order if the technical spike demonstrates branch expansion is easier; record that decision explicitly before changing MVP scope. This is distinct from the existing descendant collapse/expand feature (COL-01–07). |

**Proposed first-release depth semantics (not approved):** use a single viewer control, initially 2 generations, adjustable from 0 to 5 as a starting UI range. Depth is measured in parent-child steps, not rendered union nodes or generic graph-edge count. At depth 0 show the focal person and their known partners; depth 1 includes parents, children and siblings (including half-siblings where supported); depth 2 adds grandparents and grandchildren; deeper values continue ancestor/descendant traversal. Include partners of selected relatives in a non-recursive pass so visible parent-pair junctions are complete, but do not recursively traverse every partner's extended family. Keep sibling/partner context distinct from the depth counter. Exact treatment of aunts, uncles, cousins, nieces/nephews and other collateral relatives is still open; the simple first-release policy excludes them unless independently included by another selected relationship. Confirm this policy with representative OTEP families. A shared ancestor must be deduplicated, and every drawn connector must correspond to an actual recorded relationship. Changing depth is presentation-only; editor export always includes the full master graph. Proposed API: `projectFamily(graph, focalId, { ancestorDepth, descendantDepth })`; the initial UI may set both depths to the same value. Later branch expansion can reuse this traversal/projection layer.

### 3.8 Dedicated editor and publication workflow

| ID | Status / priority | Requirement and acceptance criteria |
|---|---|---|
| EDIT-01 | C / P0 | Provide an editor for maintaining the family tree, not just a public read-only viewer. Preserve the editing capabilities in §§3.1–3.5 and the layout/geometry requirements in §§4–5. |
| EDIT-02 | C/P / P0 | Use a standalone maintainer editor that can run locally and preferably be opened via a hosted browser URL without installing development tools. Load the complete master dataset, including unrelated families and standalone characters; editing a focal preview must not discard other records. GitHub Pages is the preferred candidate, not a finalized provider. |
| EDIT-03 | P / P0 | Support stable character IDs and profile-route mapping, names and portraits, as well as the established relationship creation, detach, deletion and relayout actions. Validate uniqueness and references before export. |
| EDIT-04 | P / P0 | Export a complete, validated JSON dataset compatible with the public viewer. Import it into a fresh editor session without loss of relationships or presentation state. Preview a selected character using the same projection/rendering rules as the public viewer. |
| EDIT-05 | C/P / P0 | Export the complete updated genealogy JSON and manually upload/replace the published file on Neocities. Keep edits in browser memory (optional local draft storage). The viewer reflects the new data after publication and cache refresh. No direct save to Neocities or automatic publication in MVP. |
| EDIT-06 | P / P0 | The public viewer exposes no data-mutation or publication controls. A hidden/unlinked editor URL is not authentication; do not embed Neocities credentials or API tokens in client code. If editor access must be private, select an access-controlled host; a public static editor is acceptable only with explicit approval. Do not publish private drafts or unpublished genealogy as bundled assets (DEC-13). **V1-04:** public editor acceptable, no access control. |
| EDIT-07 | P / P1 | Provide a character lookup/select control for editing and focal preview, plus clear unsaved-change/export status. Search here is an editor-specific convenience, not a requirement for general site search. |
| EDIT-08 | P / P0 | Hosted editor works from a static project subpath, supports local file import and download without a backend or cross-origin fetch, and does not transmit imported drafts. If optional loading from Neocities is added, verify CORS and error handling. Resolve published portrait references against the OTEP asset origin rather than the editor host; any new external image assets must be published separately or represented portably in JSON. |
| EDIT-09 | P / P1 | Document the maintainer workflow: obtain latest published JSON, import, edit, preview, export, back up previous published file, manually upload, verify affected pages. Coordinate concurrent maintainers manually; stale exports must not silently be treated as merged changes. |

The previous story DAG editor used localStorage and a default JSON seed. That is relevant implementation experience, but it is not proof that localStorage, cloud sharing or the story editor's schema are requirements for this product. Explicit JSON portability is confirmed here.

## 4. Relationship geometry and visual specification

The supplied reference diagrams show conventional pedigrees: a horizontal partner connector, a junction centered between partners, a downward child connector and, for multiple children, a shared horizontal sibling bus. Some examples route non-adjacent partners below the nodes. The earlier prototypes instead produced duplicated top-entry lines into the union, shifted vertical drops and ambiguous partner groups. These are failures, not acceptable alternative styles.

### 4.1 Desired appearance (schematic)

```text
        [ Parent A ]──────●──────[ Parent B ]
                          │
                          │
                       [ Child ]

        [ Parent A ]──────●──────[ Parent B ]
                          │
                ┌─────────┼─────────┐
                │         │         │
            [ Child 1 ] [ Child 2 ] [ Child 3 ]

   [ Partner A ]────●────[ Person ]────●────[ Partner B ]
                    │                  │
                 [ Child A ]        [ Child B ]
```

The dot is a union junction, not a person. In view mode it becomes an invisible junction with continuous lines. The diagram is illustrative; exact dimensions, colors and connector handle positions are not specified by the source.

### 4.2 Geometry requirements

| ID | Status / priority | Requirement and acceptance criteria |
|---|---|---|
| GEO-01 | C / P0 | Use clean, orthogonal, proportional and symmetric pedigree connectors. Prefer one visually continuous partnership connector rather than two independent routes into the top of the union. |
| GEO-02 | C / P0 | For a normally arranged pair, the child drop originates at the exact midpoint of the partner connection. The union junction sits on that connector. Manual overrides are governed by DEC-01. |
| GEO-03 | C / P0 | One child should have a straight vertical connection from its union in a feasible auto-layout. Avoid unnecessary bends caused by inconsistent x coordinates. |
| GEO-04 | C / P0 | Multiple children of one union share a sibling bus with individual drops to the children. Distinct unions have distinct buses. |
| GEO-05 | C / P0 | Lines stay connected to their intended endpoints while moving any person, child or union. No floating segments, offsets, ghost paths, or gaps. **V1-01:** v1 has no dragging; lines must stay connected after layout, collapse and depth changes. |
| GEO-06 | C/P / P0 | A partnership connector should be visually unambiguous; avoid running through unrelated cards or making them look like partners. Route around intervening cards where possible. |
| GEO-07 | P / P0 | Use a single geometry calculation per union for its partner connector and child bus; all segments use the same current anchor coordinates. Deduplicate shared segments. |
| GEO-08 | P / P0 | For off-center children or manually displaced unions, extend the shared bus to include the union x coordinate and every visible child's x coordinate, including the single-child case. If the union lies outside the partner span, route a connected extension or an orthogonal detour. |
| GEO-09 | P / P0 | Use consistent graph coordinates, actual rendered dimensions or documented fixed sizes, and consistent node/handle anchors. View-only mode retains junction geometry. |
| GEO-10 | P / P1 | For overlapping nodes, unusually close generations or complex relationships, route safely where possible and avoid claiming a globally crossing-free layout for all valid graphs. Define fallback behavior. |

### 4.3 Proposed routing strategy

1. Resolve the current boxes and anchors of both partners, the union junction and all visible children from one geometry snapshot.
2. For adjacent, aligned partners, connect their facing side anchors through the midpoint junction. For displaced/non-adjacent partners, use an orthogonal route below or around the cards; keep the junction on the route.
3. For children, draw one trunk from the junction to the bus. The horizontal bus spans `min(unionX, ...childXs)` to `max(unionX, ...childXs)`; draw one drop per child. A zero-width bus is a straight vertical path. Choose the bus y in the available gap, with a fallback when there is no vertical clearance.
4. Render the common geometry once. If individual child relationships need to be selectable, provide separate hit areas for their drops or an inspector action; shared visual paths must not become duplicate domain relationships.
5. Recompute from live positions when any involved node moves, when layout is applied, and when visibility or node dimensions change. Use the same coordinate system for lines and nodes.

This strategy addresses two concrete bugs visible in the earlier code: the partner bus was bounded only by partner x coordinates, so a moved union could be outside the line; the child bus was bounded only by children and omitted entirely for a single child, so a moved union and child could become disconnected. Merely changing the edge type to `step` is not sufficient to meet the pedigree geometry requirements.

## 5. Automatic layout

### 5.1 Requirements

| ID | Status / priority | Requirement and acceptance criteria |
|---|---|---|
| LAY-01 | C / P0 | Provide an explicit Relayout action that arranges the graph top-to-bottom by generations. Manual movement remains possible. **V1-01:** v1 lays out automatically after every change; manual positions deferred. |
| LAY-02 | C / P0 | Relayout must not automatically move newly added or disconnected families to the first generation of the main family. Preserve their approximate vertical placement / independent generation context. **v1 (#5):** no stored positions, so each connected component is ranked on its own (its oldest generation is its own first row) and gets its own region; components are packed side by side in document order, so a newly added family goes after the existing ones. |
| LAY-03 | C / P0 | Place partners together when possible, including Unknown partners, so the relationship is clear. Do not insert an unrelated person between a couple just because all are root nodes. |
| LAY-04 | C / P0 | Center union junctions between partners in auto-layout and align a single child vertically beneath the junction when feasible. For siblings, aim for a centered group and balanced bus. **#5:** partners may sit further apart than the normal gap (a longer partner line) when that is what lets their union sit over its children. |
| LAY-05 | P / P0 | Avoid card overlap, reserve space for relationship lines and maintain adequate generation/column gaps. Support arbitrary valid graphs, including multiple unions per person and shared ancestors. |
| LAY-06 | P / P0 | Compute ancestry ranks from parent people through their union, not from the union as a separate root or generation. A child is below both parents in an automatically arranged graph. |
| LAY-07 | P / P1 | Layout should be deterministic for the same graph, positions and settings; repeated relayout should not cause unnecessary rearrangement. Layout never modifies relationships. |
| LAY-08 | O / P1 | Decide whether relayout operates on all components or only selected/visible ones, and how to handle collapsed branches and manual generation overrides (DEC-09). **v1 (#5):** layout runs on exactly the document it is given: the viewer's depth-projected, collapsed view, or the editor's whole world. Hidden people take no space. No manual overrides (V1-01). |

### 5.2 Proposed algorithm and constraints

- Identify connected components using partner and child links. Lay out each component independently, retaining an anchor based on its existing position (e.g. top-left bounds or a stored origin). Pack only as necessary to prevent overlap, preserving the relative vertical ordering of disconnected components where feasible.
- Determine generation ranks from ancestry constraints. Treat partners as preferred same-row peers, not as hard equality constraints in every graph: some valid ancestry graphs make all such constraints impossible simultaneously.
- Use a family-aware ordering step to keep partners and sibling groups together, minimize crossings and reserve space for multi-partner groups. A chain of partners can be laid out as `A — B — C` with a separate union on each link; more complex partnership graphs require a fallback.
- Assign x/y positions with known card sizes and gaps; center union junctions on their partner connectors. Center single-child and sibling groups where constraints allow.
- Resolve collisions and route edges. In conflicts, prioritize valid relationships and no overlaps over exact symmetry. Record any compromise in the layout result or diagnostics.

This is a design direction, not a chosen layout algorithm. A layered graph engine such as ELK may be useful, but a generic engine alone may not understand partner adjacency, union centering or independent component anchors. Do not reuse a recursive tree-width algorithm as a universal solution without demonstrating support for shared nodes and multiple partners. Test candidate engines against the same fixtures before committing.

> **Chosen for v1 (#5, `src/layout/`):** partner blocks; ranks by ELK network-simplex layering on the blocks; row order by ELK crossing minimisation, with one waypoint per row for lines that skip a generation; then **one** weighted least-squares placement for the whole component (union over the middle of its children ≫ children lean towards their union > couples close up > rows close up), with no-overlap gaps as hard constraints, solved exactly. Couple orientation is chosen on the placed result: fewest sibling buses over non-children (GEO-06), then lowest objective. Compromises (e.g. a partner ring whose union cannot sit side by side) are reported in the layout's `notes`. Details: [decisions/auto-layout.md](decisions/auto-layout.md).

## 6. High-level architecture (proposed)

```text
                   Editor / viewer UI
                          │ commands
                          ▼
                Graph state + validation
                   │                 │
                   │                 └── JSON import / export
                   ▼
            Visibility projection
                   │
                   ▼
          Layout + routing geometry  ◄── live positions
                   │
                   ▼
             Renderer adapter
                   │
                   ▼
             Nodes, paths, handles
```

The arrows describe responsibilities, not a mandatory runtime pipeline: manual dragging updates presentation positions and routing without running full automatic layout; relayout is an explicit command that computes and commits positions. Export reads canonical state, not a visibility-filtered rendering projection.

| Module | Responsibility |
|---|---|
| Domain/model | Person, union, child relationship contracts; IDs, validation, traversal, commands. No renderer imports. |
| State/controller | Atomic operations, selection, edit/view mode, graph and presentation state; derived indexes. |
| Visibility | Pure function producing visible people/unions/children from collapse flags and graph. |
| Layout | Pure or isolated computation of positions, ranks and component placement. |
| Geometry/routing | Pure computation of anchors, partner paths, child buses and drops from current positions and dimensions. |
| Renderer adapter | Translate graph and geometry into a chosen library's nodes, edges, SVG/canvas paths, event callbacks and hit areas. |
| UI | Toolbar, inspector, portrait controls, interaction feedback, editing and navigation. |
| Serialization | Versioned JSON, validation, optional migrations, default data and export. |
| Tests/fixtures | Shared deterministic graphs, domain tests, geometry/layout tests, browser interaction tests and visual regressions. |

### 6.1 Static deployment architecture (proposed)

```text
Maintainer editor (local or separately hosted static app)
    | load / edit / validate / preview
    v
Master genealogy JSON + character route mapping
    | export and upload through site-maintenance workflow
    v
Neocities static files
    |
    +-- shared viewer.js + viewer.css
    +-- genealogy.json + portrait assets
    +-- dedicated shared family-tree page / generated routes
            |
            v
       URL -> character ID -> bounded family projection
            -> layout / geometry -> read-only renderer
```

Both entry points share the model, validation, traversal, projection, layout and rendering modules. The editor additionally includes commands, selection, inspector and export; the public viewer does not need to ship editing UI. A local npm build is compatible with a plain static site if it outputs browser-ready assets. No backend runtime is needed. If a single published dataset is large, a build-time index or generated shards may be considered without changing the canonical source of truth.

Illustrative deployment paths (not a verified inventory of the existing site):

```text
/family-tree/
  viewer.js
  viewer.css
  genealogy.json
  index.html        # shared dedicated viewer page
/images/characters/...
/char1.html         # example existing profile, links to tree
/char2.html

# Separate editor host (e.g. GitHub Pages project subpath):
/family-tree-editor/
  index.html
  editor.js
  editor.css
```

**Hosting and publication (proposed):** GitHub Pages can host the editor code for free from a public repository. Ordinary free Pages deployments are public, not maintainer-authenticated; even a private source repository does not normally make its Pages deployment private. A public editor can still be safe for the published site if it has no write credentials, no backend, and processes imported files locally; it cannot guarantee that only maintainers can open the editor. If restricted access is required, evaluate an access-controlled static host before publishing. Keep drafts out of deployed files, use a blank/sample graph by default, and let maintainers import the latest JSON manually. The public viewer remains on Neocities. Use separate build entry points and base paths for the two deployments. See [GitHub Pages publishing documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) (checked 2026-12-10). No host has been selected or deployed.

### 6.2 Technology direction

Confirmed preference from the later discussion: generic solution, library use acceptable, preferably plain JavaScript rather than necessarily React Flow. React Flow was the basis of earlier experiments, not a permanent requirement. TypeScript is an optional recommendation for explicit contracts; no language/framework decision is finalized.

Candidates discussed previously or suggested for evaluation (not verified for current APIs, licensing or suitability):

| Candidate | What to evaluate |
|---|---|
| BALKAN FamilyTreeJS / OrgChartJS | Whether the actual family-specific product supports two-parent unions, multiple partners, independent components, arbitrary editing and required layout. Org-chart semantics alone may be insufficient. |
| family-chart / D3-based genealogy tools | Whether they support whole-graph editing and arbitrary disconnected branches rather than only a focal-person view. |
| GoJS genogram-style approach | Family relationship modeling, custom layout/routing, editing behavior and license constraints. |
| ELK.js + vanilla JS/SVG | Layered layout with full control of rendering; cost of custom family-aware constraints and interaction layer. |
| React Flow | Existing interaction primitives and controlled state; custom family-aware layout and routing still required. |

> **V1-11:** three candidates go into the trial (issue #4): family-chart (ISC), ELK.js + vanilla SVG (EPL-2.0) and React Flow (MIT), all open source. **BALKAN FamilyTreeJS and GoJS are dropped** (Polina, 2026-12-12): they need a license. React Flow is acceptable only as a static bundle. Since v1 has no dragging (V1-01), drag support is not a v1 criterion.

> **V1-12:** chosen after the trial (Polina, 2026-12-20): **ELK.js for layout, drawn with our own plain SVG**, with family-aware steps of our own on top of ELK and optionally d3-zoom for pan/zoom. See [decisions/renderer-trial.md](decisions/renderer-trial.md).

Run a small proof of concept with the hard cases in §9 before selecting a library. Evaluate support for editing, topology, exact junctions, collapse, view mode, JSON, drag updates, licensing and maintainability. No external research or library benchmarking was performed for this consolidation.

### 6.3 Suggested repository structure

```text
/specs/
  family-tree-technical-specification.md
  decisions/                    # ADRs for resolved design choices
/src/
  domain/                       # model, commands, validation, traversal
  state/                        # graph/presentation state
  visibility/
  layout/
  geometry/
  renderer/                     # chosen library adapter
  ui/
  site/                         # route resolver, mount, viewer entry point
  editor/                       # editor entry point, preview, export
  projection/                   # character-focused family selection
  persistence/
  fixtures/
/tests/
  unit/
  integration/
  e2e/
  visual/
```

## 7. Non-functional requirements and engineering guardrails

All items in this section are proposed quality requirements motivated by previous failures.

| ID | Priority | Requirement |
|---|---|---|
| NFR-01 | P0 | Correctness: no invalid topology, orphan relationships, duplicate IDs or unexpected node creation after any accepted command. |
| NFR-02 | P0 | Reliability: edit, drag, collapse, relayout and view mode can be combined in any supported order without corrupting the graph. |
| NFR-03 | P0 | Build/runtime quality: a clean install and production build succeed; no syntax errors or application-origin React Flow errors/warnings in normal use. |
| NFR-04 | P0 | Responsiveness: paths track nodes during drag; avoid stale snapshots and unbounded creation of paths or edges. Establish performance targets after choosing representative graph sizes. |
| NFR-05 | P0 | Maintainability: domain and geometry logic are testable independently of the renderer. Avoid hardcoded demo-specific IDs, arbitrary counters and duplicated connection handlers. |
| NFR-06 | P1 | Usability: visible interaction feedback, legible labels, discoverable controls, clear error messages and accessible labels for controls. |
| NFR-07 | P1 | Portability: exported JSON is versioned, self-consistent and usable without the original runtime session. |
| NFR-08 | P1 | Data safety: validate imports and image inputs; never execute imported text; define reasonable file-size limits and image handling. |
| NFR-09 | P0 | Static deployment: no runtime dependency on a development server or secrets; direct character URLs and nested asset paths work in the published build. |
| NFR-10 | P0 | Integration isolation: loading or failing to load the tree must not break other character-page content or leak global CSS/event handlers. |
| NFR-11 | P0 | Publication safety: exported master data is validated; a focused preview never overwrites the full dataset with a partial graph. No client-side hosting credentials. |
| NFR-12 | P0 | Separate-host portability: editor loads from its configured static base path, handles imported files locally, and exports portable data for Neocities. Do not bundle private drafts or imply that an unlisted URL is access control. |

If React Flow is selected: keep node/edge type registries stable, use a correctly sized container and provider, use controlled change handlers, use the library's coordinate conversion API, keep geometry-critical handles mounted/measurable when hiding them, and subscribe to actual live position/measurement changes rather than assuming a mutable map reference changes. These are implementation guardrails, not product features.

## 8. Historical issues and regression risks

The following issues were reported or are visible in pasted code. Causes marked as hypotheses require reproduction; this document does not claim to have run the previous app or proven every root cause.

| ID | Observed issue | Evidence / likely cause | Prevention / requirement |
|---|---|---|---|
| BUG-01 | Empty canvas; no nodes; Add person unavailable | User report; container size warnings also appeared. Exact cause unverified. | UI-01/02, NFR-03; startup smoke test. |
| BUG-02 | Nodes or union dots cannot be moved/deleted | User reports; controlled state and explicit draggable flags varied across attempts. | UI-03, REL-06/07; controlled-state and deletion tests. |
| BUG-03 | Creating a couple yields a disconnected union | User screenshots/reports; possible mismatched endpoints, incomplete relationship state or stale geometry. | REL-01/02/09, GEO-05. |
| BUG-04 | Floating, shifted or disconnected union-to-child lines while dragging | User screenshots; pasted bus code omits union x from bus range and omits bus for one child. Separate path calculations and stale geometry are additional risks. | GEO-05/07/08/09; geometry and drag regressions. |
| BUG-05 | Many duplicate/ghost line segments accumulate | User screenshot with repeated orthogonal paths; exact cause unverified. | DOM-10, GEO-07, NFR-04; stable edge counts. |
| BUG-06 | Partner lines enter union from two offset points; asymmetric layout | Screenshots show independent step paths and off-center union drops. | GEO-01/02/04; one shared connector. |
| BUG-07 | Relayout moves unrelated people to first generation | Explicit user report; previous algorithm ranked all roots together. | LAY-02; component-anchor fixture. |
| BUG-08 | Unknown/unrelated person placed between partners; unclear relationships | Screenshots and user feedback. | LAY-03, GEO-06. |
| BUG-09 | Auto-layout produces bent single-child lines | User report and screenshots. | GEO-03, LAY-04. |
| BUG-10 | Handles missing or unintuitive; two bottom dots disliked | Explicit user feedback; earlier code conditionally unmounted handles and used clipping. | REL-11, VIEW-04; interaction design and visibility tests. |
| BUG-11 | Adding a child stops working after other changes | Explicit user report; possible handle IDs, event routing or state issues. | REL-03/04/09; end-to-end tests. |
| BUG-12 | React Flow warns nodeTypes/edgeTypes recreated; parent lacks width/height | Exact console messages `#002` and `#004` in chat. | NFR-03; stable registries and container sizing if React Flow used. |
| BUG-13 | Syntax errors and failed editor updates | `Unexpected token (155:10)` and `(1381:12)`; malformed `$1draggable: false,` shown in error hints; repeated failed-to-edit reports. | NFR-03; build/lint/tests before delivery, complete files rather than fragile textual patches. |
| BUG-14 | Two-person selection / Make union does not work | Separate React implementation chat; user also reported drag problems. | UI-06, REL-10; selection workflow test. |
| BUG-15 | Hardcoded person counter brittle | Explicit objection to `personCounter.current = 3`. | DOM-08; ID uniqueness after import. |
| BUG-16 | Potential incomplete collapse recursion | Last pasted implementation marks a child visited before recursing into it, causing the recursive function to return early. It also hides the selected person's unions. Code inspection, not a confirmed runtime report. | COL-02/03/05; deep and multi-union collapse tests. |
| BUG-17 | Potential invalid seed graph and wrong drop coordinates | Last pasted code makes Dad and Me partners while Me is a child of their union; drop logic subtracts pane bounds without applying zoom/pan. Code inspection, not a confirmed runtime report. | DOM-07, UI-05, DATA-02; validate seed and coordinate transforms. |
| BUG-18 | Potential lost edges in view mode | Last pasted code unmounts handles while retaining edges. Renderer-dependent failure risk, not proven for every version. | VIEW-02/04, GEO-09. |
| BUG-19 | JSON embedded in JS template literal failed to parse | Related story DAG chat; newline escaping was identified in prior discussion. Not a family-builder runtime report. | DATA-02/04; load actual JSON files and test multiline strings. |

Important: a previous assistant claimed switching to built-in `step` edges would guarantee connected lines. This was not demonstrated and does not solve sibling buses, union midpoint placement, valid seed data, or collapse correctness. Do not treat that implementation as a tested baseline.

## 9. Acceptance and regression test plan

Use stable fixture IDs and deterministic coordinates. Run pure model/geometry tests, renderer integration tests, and browser tests. The cases below are proposed minimum coverage; they should be implemented before declaring the corresponding feature complete. Existing valid tests must be retained; change an expectation only when the specification changes or the old test is demonstrably wrong.

### 9.1 Required fixtures

| Fixture | Graph |
|---|---|
| F01 | Empty graph; standalone person. |
| F02 | Two founders, one union, no children. |
| F03 | Two founders, one union, one child; then a second generation of parents and a grandchild. |
| F04 | One union with three siblings. |
| F05 | One person with two partner unions and separate children, plus a grandchild. |
| F06 | A main family and a disconnected family added below it, plus a standalone Unknown. |
| F07 | A child with an Unknown parent placeholder and another unrelated person between the partners in initial positions. |
| F08 | Shared ancestry: two descendants of an earlier family form a later union; no duplicate person records. |
| F09 | Invalid input: duplicate IDs, missing references, self-union, duplicate child, cycle, non-finite coordinates, more than two partners. |
| F10 | Manually displaced union outside partner span; child outside union span; child above union; partners at different heights. |
| F11 | Complex multi-partner component with competing layout constraints. |
| F12 | OTEP-style site fixture: two characters in one family, a disconnected family, an isolated character, an Unknown placeholder without a page, and nested/aliased profile paths. |
| F13 | Static site failure fixture: unknown path, missing JSON, invalid JSON, broken portrait, and duplicate normalized route. |
| F14 | Depth fixture: focal character with parents, grandparents, great-grandparents, siblings, children, grandchildren, multiple partners, collateral relatives and an unrelated component. Include shared ancestry and boundary unions. |
| F15 | Separate-host fixture: viewer on a static site root; editor under a different origin/project subpath; imported JSON with relative and absolute portrait references, unpublished draft records and disconnected families. |

### 9.2 Test cases

| Test | Action / expected result | Traceability |
|---|---|---|
| T01 | Load default and empty JSON; graph renders, Add person works, no console errors. | UI-01/02, DATA-02, BUG-01/12/13 |
| T02 | Connect A to B, then B to A again; one union only, two partners, continuous connector, no extra person. | REL-01/02/09, DOM-06 |
| T03 | Drop partnership connection on empty canvas; one Unknown and one union are created atomically. | REL-05, DOM-04 |
| T04 | Drag union to empty canvas; one new child and one link, placed correctly under zoom/pan. | REL-03, UI-05 |
| T05 | Drag union to existing person; attach once; no duplicate person or link. | REL-04/09 |
| T06 | Attempt self-union, cycle or conflicting parent union; reject without partial mutation. | DOM-05/06/07, REL-09 |
| T07 | Drag either partner, union and child through F10; all visible endpoints remain connected throughout. | UI-03, REL-06, GEO-05/08/09, BUG-04 |
| T08 | Single child off-center; trunk, horizontal segment and drop meet. Aligned auto-layout produces a straight line. | GEO-03/08, BUG-09 |
| T09 | Three siblings; one shared bus; each drop meets it; moving one sibling updates the whole bus; no duplicate segments. | GEO-04/07/08, BUG-05 |
| T10 | Delete a union in F05; people and the other union remain; removed union's child links and paths disappear. | REL-07, DOM-09 |
| T11 | Detach one child from a multi-child union; other children and partners remain. | REL-08 |
| T12 | Collapse a person in F05; descendants across both unions, including grandchildren, hide; selected person and own visible partner unions remain. | COL-01/02/03/05, BUG-16 |
| T13 | Collapse nested branches, expand one and Expand all; no topology or position loss; shared-path result matches chosen policy. | COL-04/07 |
| T14 | Relayout F06; disconnected lower component stays in its independent vertical region; no overlap. | LAY-02/05, BUG-07 |
| T15 | Relayout F07; partner group is unambiguous and Unknown adjacent where feasible. | LAY-03, GEO-06, BUG-08 |
| T16 | Relayout F03/F04; generations ordered, union centered, single child aligned and siblings balanced where feasible. | LAY-01/04/06 |
| T17 | Relayout F08/F11; no duplicate people, no infinite recursion, no overlaps in supported fixtures, graceful routing fallback. | LAY-05/07, GEO-10 |
| T18 | Toggle view mode repeatedly; dots/handles disappear, paths remain continuous, edits blocked; returning to edit restores handles and child creation. | VIEW-01/02/03/04, BUG-10/11/18 |
| T19 | Rename person and upload image; name/image survive export/import; no Sex field. | UI-04/07, DATA-03 |
| T20 | Export/import round-trip and add new people; all IDs unique and topology/positions preserved. | DATA-01/03, DOM-08, BUG-15 |
| T21 | Import F09; meaningful error and previous state remains unchanged. | DATA-04, NFR-01/08 |
| T22 | If multi-select workflow retained: select two people, Make union; select wrong count, action disabled/rejected. | UI-06, REL-10, BUG-14 |
| T23 | Drop on invalid target, cancel connection or release on a handle; no accidental empty-canvas creation. | REL-09, BUG-11 |
| T24 | Repeat drag/relayout/collapse/expand/view-mode cycle; canonical relationship count unchanged, no accumulating paths. | DOM-10, NFR-02/04, BUG-05 |
| T25 | Build and launch clean checkout; automated tests pass, no syntax errors or application-origin console warnings. | NFR-03, BUG-12/13 |
| T26 | Load JSON with escaped multiline labels or metadata; no template-literal parsing corruption. | DATA-02/04, BUG-19 |
| T27 | Directly open and refresh two valid character URLs using identical viewer code; correct focal IDs and family views resolve. | SITE-01/02/03/06, FOCUS-01 |
| T28 | Open nested paths and agreed aliases; root-relative assets load and normalized routes resolve unambiguously. | SITE-04/05/10, NFR-09 |
| T29 | Open unrelated and isolated characters; unrelated components excluded, isolated character handled, no master graph mutation. | SITE-07/09, FOCUS-02/03/06 |
| T30 | Add a character and route mapping using the shared template/data only; no custom viewer JavaScript required. | SITE-02/03, EDIT-03 |
| T31 | In the editor, edit a relationship, preview each affected character, export, reload in a fresh editor and replace the static test dataset; all views reflect the same published change. | SITE-09, EDIT-01/04/05 |
| T32 | Export while previewing a single character; disconnected families and hidden nodes remain in the exported master dataset. | EDIT-02/04, NFR-11 |
| T33 | Open F13; clear scoped error or placeholder, no page crash, no accidental fallback to another character. | SITE-07/08, NFR-10 |
| T34 | Serve built assets from a plain static HTTP server with no SPA fallback or backend; direct routes, mobile layout and viewer work; no mutation controls or embedded credentials in public viewer. | SITE-01/06/08/10, EDIT-06, NFR-09/11 |
| T35 | Navigate to a relative with a valid profile link, if adopted; correct focal character loads. Placeholder without a route has no broken link. | FOCUS-05 |
| T36 | Switch focal previews and collapse/expand; correct focal card initially visible, master topology and positions unchanged. | FOCUS-04/06, EDIT-04 |
| T37 | On F14, change depth from 0 to 1 to 2 and back; expected relative sets follow the approved depth policy, focal remains visible, unions are complete and no duplicate person or dangling line appears. | FOCUS-03/07 |
| T38 | Open two distinct dedicated family-tree URLs directly and refresh; correct character is resolved without profile embedding or custom JS. If query-based contract is selected, a new ID in JSON works without a new HTML page. | SITE-02/03/06/11 |
| T39 | Serve F15 editor at a separate static project subpath; import local JSON, preview portraits, edit and download full JSON without a cross-origin data fetch or hosting credentials. | EDIT-02/04/08, NFR-12 |
| T40 | Import a draft and change relationships in the hosted editor; the published viewer remains unchanged until manual replacement of the JSON. No draft is bundled or sent to a server; after replacement and cache refresh the affected views reflect the change. | EDIT-05/06/09, NFR-11/12 |
| T41 | Change viewer depth, collapse a branch, and export from editor preview; all hidden people and disconnected components remain in master export; canonical positions unchanged by projection. | FOCUS-06/07, EDIT-04 |
| T42 (Later) | Expand one extended-family branch without duplicating shared relatives, changing canonical data or losing existing visible branches. Exact expansion rules to be approved before implementation. | FOCUS-08 |

Geometry unit tests should assert endpoint equality within a documented numeric tolerance, not just inspect screenshots. Browser tests should exercise actual pointer gestures at multiple zoom levels. Visual regression snapshots should include a normal family, multiple partners, siblings, manual displacement, and view mode. Add a combined workflow test: create family → move child → relayout → collapse/expand → export/import → view mode → edit again. This specifically guards against the historical pattern of one fix breaking another feature.

## 10. Implementation roadmap and scope of work (proposed)

> **Superseded for delivery by [docs/PLAN.md](../PLAN.md)** (milestones and issues). The table below is kept as background; its drag-related exit criteria are deferred by V1-01.

| Phase | Deliverables | Exit criteria |
|---|---|---|
| 0. Specification and technical spike | Review DEC-01–15; inspect existing site templates and URL conventions; freeze core requirements; compare library candidates using F03/F05/F06/F10/F12; document chosen architecture. | Core semantics agreed; candidate demonstrates necessary interaction/geometry or a viable adapter strategy. |
| 1. Domain foundation | Canonical model, IDs, validation, commands, traversal, default JSON and fixtures. | Model tests for create/delete/attach/cycle/duplicate rules pass without UI. |
| 2. Renderer and editing | Visible default graph, pan/zoom, Add person, selection, drag, partnership and child gestures, union deletion. | T01–T07, T10 and T23 pass for implemented workflows; no disconnected lines in basic drag cases. |
| 3. Pedigree geometry | Shared partner connector, union junction, sibling bus, live routing and hit areas. | T07–T09 and visual fixtures pass; no ghost paths. |
| 4. Automatic layout | Component anchors, ranks, partner ordering, collision handling, union/child centering. | T14–T17 pass; disconnected groups stay independent. |
| 5. Visibility and modes | Per-person collapse, all-union traversal, Expand all, clean view-only mode. | T12/T13/T18 pass, including deep descendants and edit-mode restoration. |
| 6. Editing and portability | Names, portraits, JSON export/import, default JSON and reset behavior. | T19–T21/T26 pass; data round-trip verified. |
| 7. Static viewer and site integration | Dedicated viewer entry point, route resolution, bounded generation-depth projection, template mount, responsive styling and error states. | T27–T30, T33/T34/T36–T38/T41 pass; real static routes verified. |
| 8. Dedicated editor and publishing | Master dataset editor, route mapping, focal preview, validated export, local and hosted static build, documented manual Neocities upload workflow. | T31/T32/T36/T39–T41 pass; viewer and editor use the same data contract; hosting/access decision approved. |
| 9. Integration and release | Combined workflows, visual regression, documentation, static production build, error handling. | T24/T25 and all applicable site/editor tests pass; verify on the target site or an approved staging copy before release. |

Later phase: extended-family branch expansion (FOCUS-08, T42), unless the technical spike justifies delivering it before depth configuration.

Do not implement all features in one large component. Geometry, domain and layout tests should be introduced before their respective UI changes. Phases 2 and 3 may overlap: use the same routing contract from the first interactive prototype rather than shipping temporary step edges as the final design. No calendar estimates are provided because the library and several interaction decisions remain open.

### 10.1 Definition of done

A requirement is done only when its acceptance criteria are implemented, linked tests pass, and it does not regress existing behavior. A change to a confirmed requirement requires a spec update; a new feature should not silently alter existing semantics. For each implementation task, record requirement IDs, affected modules, test cases and any newly discovered constraints. Use small reviewable changes and a runnable baseline at each phase.

## 11. Decision register and conflicts to resolve

These are not blockers to documenting the project. Open details should be resolved before implementing the affected features. Suggested defaults are explicitly proposals; confirmed decisions are identified in the table.

| ID | Decision | Suggested default / rationale |
|---|---|---|
| DEC-01 | Manual union dragging vs exact midpoint | Preserve the explicit request that unions are draggable. Center by default and on Relayout; manual dragging overrides position and routing follows it. Decide whether subsequent partner movement preserves offset or re-centers. Earlier assistant suggestions to disable dragging conflict with the explicit user decision and are not adopted. **v1 status: Deferred to Later by V1-01.** |
| DEC-02 | Handle design | Replace two bottom mate dots with one intuitive bidirectional partnership control; retain a top child-attachment handle and union child handle. Decide side/bottom/hover placement and visual treatment using a small UI prototype. **v1 status: Deferred to Later by V1-01.** |
| DEC-03 | Toolbar vs drag workflow | Support drag-to-connect as primary; optionally retain two-person selection → Make union and Add child buttons from the separate React chat as accessible alternatives. **v1 status: Resolved by V1-01: editor controls in v1, drag later.** |
| DEC-04 | Deletion and parent reassignment | Deleting a union keeps people and removes its links (confirmed). For deleting a person, propose removing incident unions/links but never recursively deleting relatives; confirm whether to substitute Unknown instead. Reject a second parent union unless the user explicitly detaches/reassigns. Decide whether individual partner links can be deleted independently. **v1 status: Resolved by V1-06.** |
| DEC-05 | Shared/nested collapse | Proposed strict descendant hiding: any collapsed ancestor hides all its descendants even if another visible path exists. Preserve nested flags; do not hide unrelated spouses merely because their partner is hidden. Hide incomplete unions to prevent orphan lines. Alternative is reachability-based visibility; user has not decided shared-path cases. **v1 status: Resolved by V1-07.** |
| DEC-06 | View-mode interaction | Keep navigation and optionally allow collapse/expand as presentation-only actions, but no graph mutations. Confirm whether collapse is available and whether toolbar/inspector are hidden entirely. **v1 status: Resolved by V1-08.** |
| DEC-07 | Persistence and sharing | JSON import/export, default seed, static Neocities hosting and manual publication are confirmed. Local draft recovery and any shared draft storage remain optional/open. Direct publication is out of MVP scope. **v1 status: Resolved by V1-10 (manual publish = commit genealogy.json to otwip).** |
| DEC-08 | Schema/migration and image storage | Decide whether to support old React Flow `{nodes, edges}` snapshots, embedded data URLs vs asset references, and maximum image size. Propose a versioned canonical schema and explicit migration if old data must be retained. **v1 status: Open.** |
| DEC-09 | Layout control | Decide relayout scope (whole graph, selected component, visible branches), whether users can pin generation/position, and what to do with hidden nodes. Propose layout of all canonical nodes while preserving component anchors, with visibility applied afterward. **v1 status: Resolved for v1 by V1-01: whole projection is laid out automatically.** |
| DEC-10 | Technology and scale | Choose renderer/layout engine after spike; agree representative graph sizes, target browsers and performance goals. Plain JS preferred, React Flow not mandatory; all deployed code must run as static browser assets. **v1 status: Resolved by V1-11: choose by a short trial of the §6.2 candidates against the §9 hard cases (issue #4). Chosen by V1-12: ELK.js + plain SVG.** |
| DEC-11 | Relationship semantics beyond biological parent pairs | Decide whether adoption, former partners, non-parent partners, multiple unions for the same pair, or relationship colors/types are needed. Reference images show different line colors, but no explicit request establishes their semantics. Keep these outside initial scope until confirmed. **v1 status: Partly resolved by V1-09: birth parents only in v1; adoption is a confirmed Later requirement.** |
| DEC-12 | Family projection scope | **Confirmed direction:** configurable generation depth first, close relatives with expandable branches later; order may reverse if easier. **Open:** exact depth semantics, defaults, controls and collateral/partner inclusion. See §3.7. **v1 status: Resolved by V1-03.** |
| DEC-13 | Editor access and publication | **Confirmed:** maintainer-oriented editor, preferably free browser hosting to avoid local setup; manual JSON upload to Neocities. **Proposed:** GitHub Pages with client-only file import/export and local fallback. **Open:** whether editor URL must be access-controlled, provider and approval for public hosting. No direct publishing. **v1 status: Resolved by V1-04.** |
| DEC-14 | URL contract and template integration | **Confirmed:** separate character-specific family-tree page. **Proposed:** one static `/family-tree/index.html?character=char1` page; generated clean paths are an alternative. **Open:** exact URL syntax, profile link integration and character registry mapping; inspect existing site before freezing. **v1 status: Resolved by V1-05.** |
| DEC-15 | Single-parent relationships | The earlier v0.1 baseline states exactly two parents via a union. Related project history also describes direct single-parent child links. This conflict is not resolved by the site-integration update; confirm whether both models must be supported or whether Unknown placeholders are mandatory before freezing DOM-01 and the schema. **v1 status: Resolved by V1-02.** |

## 12. Source traceability and limitations

The following source labels identify the conversation evidence used for this draft. Dates are approximate conversation dates from the available history. Exact quotations below are from the visible current conversation; other entries are paraphrases of retrieved context, not verbatim transcripts.

| Source | Available evidence | Main requirements |
|---|---|---|
| S1 — React Flow collapsible tree (Dec 1, 2025; later continuation) | Top-down expandable graph; multiple roots; family/genetic tree rather than conventional tree; exactly two parents for a child. Two roots/depth three was a preview constraint only. | DOM-01/02, UI-01, COL-01, LAY-01 |
| S2 — Current family-builder implementation conversation (Dec 2025) | Visible user messages, screenshots, code excerpts, console errors and repeated failed implementation attempts; drag unions, relationship-only deletion, all-union collapse, images, JSON, view mode, layout and connection complaints. Retrieved earlier excerpts add Unknown placeholder, exact midpoint, sibling bus and a request for better ELK layout. | REL-01–09/11, COL-02/04, VIEW-01/02, GEO-01–06, LAY-02–04, DATA-01/02, BUG-01–13/16–18 |
| S3 — Family Tree Builder React (Dec 25, 2025) | Retrieved excerpts: child only from two parents; collapsible person; auto-layout; select two → Make union; Add child; spouse/union remain on collapse; sibling bus; drag and selection problems; brittle counter objection. | DOM-01/08, UI-03/06, REL-10, COL-03, GEO-04, BUG-14/15 |
| S4 — Best DAG layout tools / related story DAG editor (Dec 1, 2025) | Related graph editor persistence/default JSON experience and JSON newline escaping problem. Story-specific node fields excluded. | DATA-02/06 context, BUG-19 |
| S5 — Later generic family-tree library discussion (Nov 27, 2026) | Retrieved excerpts: generic solution, preferably plain JS; library acceptable; asked about BALKAN OrgChartJS. Assistant suggested library-independent graph and several candidates. | §1.2, §6.1, DEC-10 |
| S6 — OTEP site integration clarification (Dec 4, 2026) | User identifies this as a feature of a plain Neocities fan site; every character's family must be accessible by URL, with automatic ID resolution, no per-character code, and an editor. | SITE-01/02/03, FOCUS-01, EDIT-01; motivates the proposed static data/publication architecture |
| S7 — Product decisions (Dec 10, 2026) | Configurable generation depth first, expandable branches later (order reversible if easier); editor for maintainers, preferably hosted for free (GitHub Pages suggested); separate character-specific tree page; manual JSON export and upload to Neocities. | FOCUS-03/08, SITE-11, EDIT-02/05, DEC-12–14 |

Selected explicit statements from S2 that should not be lost in future implementation:

- “Toggle collapse - Hide descendants from ALL relationships”
- “1 - be draggable” / “2 - only remove the relationship edges” (answers about union dragging and deletion)
- “we should have ability to add ppl not in first generation, e.g. if we don't know how they relate to other existing people”
- “i also don't like these non-straight lines from union node to child in auto-layout”
- “can you remove "Sex" field and make image larger on node?”
- “and add JSON state export and functionality to load default nodes from it”
- “and add the "non-editable mode" where union red-dot nodes are hidden?”
- “also about 2 bottom dots: imho it looks weird an unintuitive”

Limitations: the full original transcripts, latest source tree, existing tests and complete saved graph format were not available for verification. Some requirements from older messages were recovered only as summaries. Historical bug causes are distinguished from observed symptoms; no old implementation was executed. Architecture, canonical schema, exact routing algorithm, test cases, scope priorities and release phases are proposals. The current document should be reviewed and amended before becoming the approved baseline. The actual OTEP site files, template structure, URL conventions, existing character registry and Neocities publishing setup have not been inspected in this revision. Static deployment and route examples are design proposals, not verified integration results. GitHub Pages free/public hosting was checked against its documentation, but no deployment, cross-origin asset test or access-control evaluation was performed. The earlier two-parent-only baseline has a conflict with related single-parent requirements; DEC-15 records it rather than silently changing existing semantics.

---

**Next step:** review the open decisions, particularly DEC-01, DEC-02, DEC-04, DEC-05, DEC-09 and the new DEC-12–15. Confirm the precise depth/kinship policy, whether the hosted editor needs restricted access, and the URL/template contract before the site integration spike. The separate page and manual publication decisions are already confirmed. Freeze the requirements and run the library/layout spike before implementing the full editor. Use this document as the source of truth for all subsequent coding sessions.
