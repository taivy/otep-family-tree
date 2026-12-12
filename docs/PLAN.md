# Delivery plan

Status: v1 plan, 2026-12-12. Source of truth for scope: [technical spec v0.4](specs/technical-spec.md) and [v1 decisions](specs/v1-decisions.md). This plan replaces the proposed phases in spec §10.

Live progress: [milestones](https://github.com/taivy/otep-family-tree/milestones) and [issues](https://github.com/taivy/otep-family-tree/issues). This file says *what and why*; GitHub shows *how far*. How work flows from spec to merged code is in [WORKFLOW.md](WORKFLOW.md).

## Order

```text
M1 Data core ──► M2 Layout and drawing ──► M3 Viewer ──► M4 Site integration (v1 public)
                                                     └──► M5 Editor
```

M4's starter data (#16) can start any time, since it only needs the data core. M5 reuses M2's layout and M3's cards, so it follows M3 and can run alongside M4. Until the editor exists, genealogy.json is edited by hand or by script and checked with the data core's validation.

## Milestones

Spec references use section numbers (§) and requirement ids from the technical spec, and V1-xx ids from the v1 decisions.

### M1 Data core

The shared data layer is done and tested; CI guards every PR.

| Issue | Task | Spec |
|---|---|---|
| [#2](https://github.com/taivy/otep-family-tree/issues/2) | Data core: format, validation, editing operations, depth view | §2.1–2.3 (DOM-01–10), §3.5 DATA-03/04, §3.7 FOCUS-02/03/06/07, §3.3 COL-01–06; V1-02, V1-03, V1-06, V1-07 |
| [#3](https://github.com/taivy/otep-family-tree/issues/3) | Run tests automatically on every pull request | §7 NFR-03, §10.1 definition of done |

### M2 Layout and drawing

A renderer is chosen by trial, and any family view lays out and draws cleanly.

| Issue | Task | Spec |
|---|---|---|
| [#4](https://github.com/taivy/otep-family-tree/issues/4) | Renderer trial: compare the §6.2 candidates on the §9 hard cases | §6.2 Technology direction, DEC-10; V1-11 |
| [#5](https://github.com/taivy/otep-family-tree/issues/5) | Auto-layout: generations, partners together, separate families | §5.1–5.2 LAY-02–07; V1-01 |
| [#6](https://github.com/taivy/otep-family-tree/issues/6) | Relationship lines: partner connector, union dot, sibling bus | §4.1–4.3 GEO-01–04, GEO-06–10 |
| [#7](https://github.com/taivy/otep-family-tree/issues/7) | Layout and geometry test fixtures and visual checks | §9.1 fixtures F01–F15, §9.2 T08/T09/T14–T17 |

### M3 Viewer

The public tree page works locally as a static bundle.

| Issue | Task | Spec |
|---|---|---|
| [#8](https://github.com/taivy/otep-family-tree/issues/8) | Viewer page reads ?c= and draws that character's family | §3.6 SITE-01–07/09/11, §3.7 FOCUS-01/02; V1-05 |
| [#9](https://github.com/taivy/otep-family-tree/issues/9) | Person cards: portrait, name, focal highlight, Unknown style | §3.1 UI-04/07, §3.7 FOCUS-04 |
| [#10](https://github.com/taivy/otep-family-tree/issues/10) | Pan, zoom and fit; works on phones | §3.1 UI-05, §3.6 SITE-08 |
| [#11](https://github.com/taivy/otep-family-tree/issues/11) | Generation depth control (0–5, default 2) | §3.7 FOCUS-03/07; V1-03 |
| [#12](https://github.com/taivy/otep-family-tree/issues/12) | Collapse and expand in the viewer | §3.3 COL-01–06, §3.4 VIEW-03; V1-07, V1-08 |
| [#13](https://github.com/taivy/otep-family-tree/issues/13) | Links from cards to relatives' trees and profiles | §3.7 FOCUS-05, T35 |
| [#14](https://github.com/taivy/otep-family-tree/issues/14) | Error states: unknown character, missing data, fetch failure | §3.6 SITE-07, §7 NFR-10, T29, T33 |
| [#15](https://github.com/taivy/otep-family-tree/issues/15) | Static viewer bundle for Neocities | §3.6 SITE-05/10, §6.1, §7 NFR-09; V1-10, V1-11 |

### M4 Site integration

The tree is live on Neocities with real data and every old link points at it. **v1 is public at the end of this milestone.**

| Issue | Task | Spec |
|---|---|---|
| [#16](https://github.com/taivy/otep-family-tree/issues/16) | Starter genealogy.json from relatives on profile pages | §3.6 SITE-09, §2.4; V1-10 |
| [#17](https://github.com/taivy/otep-family-tree/issues/17) | Add bloodlines.html pages and viewer files to the site (otwip) | §3.6 SITE-05/06/11, §6.1; V1-05 |
| [#18](https://github.com/taivy/otep-family-tree/issues/18) | Rewrite the 119 old /<world>/bloodlines/<name>.html links | V1-05, §3.6 SITE-06 |
| [#19](https://github.com/taivy/otep-family-tree/issues/19) | Release check on the live site | §9.2 T27–T38, §10.1 |

### M5 Editor

Polina can maintain genealogy.json in a browser editor instead of by hand.

| Issue | Task | Spec |
|---|---|---|
| [#20](https://github.com/taivy/otep-family-tree/issues/20) | Editor page on GitHub Pages with import and export of genealogy.json | §3.8 EDIT-02/04/05/08, §3.5 DATA-01–05, T39; V1-04 |
| [#21](https://github.com/taivy/otep-family-tree/issues/21) | Add and edit people: id, name, world, portrait, profile | §3.1 UI-02/04/07, §3.8 EDIT-03 |
| [#22](https://github.com/taivy/otep-family-tree/issues/22) | Relationship controls: union, Unknown partner, children, deletes | §3.2 REL-02/05/07/08/09/10; V1-01, V1-02, V1-06 |
| [#23](https://github.com/taivy/otep-family-tree/issues/23) | Character lookup and focal preview | §3.8 EDIT-04/07, §3.7 FOCUS-06, T36, T41 |
| [#24](https://github.com/taivy/otep-family-tree/issues/24) | Document the maintainer workflow | §3.8 EDIT-09; V1-10 |

### Later

Confirmed requirements deferred past v1. Each needs a spec update before work starts.

| Issue | Task | Spec |
|---|---|---|
| [#25](https://github.com/taivy/otep-family-tree/issues/25) | Drag people and union dots | V1-01 (deferred), UI-03, REL-01/03/04/06, GEO-05, DEC-01/02 |
| [#26](https://github.com/taivy/otep-family-tree/issues/26) | Adoptive relationships | V1-09, DEC-11 |
| [#27](https://github.com/taivy/otep-family-tree/issues/27) | Expandable extended-family branches | §3.7 FOCUS-08, T42 |
| [#28](https://github.com/taivy/otep-family-tree/issues/28) | Local draft recovery in the editor | §3.5 DATA-06, DEC-07 |

## Not yet decided

- DEC-08 image storage and maximum size (affects #9, #21).
- Renderer choice (V1-11) is settled by the trial in #4; record the result in the spec.
- Exact layout rules for complex cases (LAY-08) get settled during #5 and written back into spec §5.
