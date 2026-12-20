# Specs

| File | Status |
|---|---|
| [technical-spec.md](technical-spec.md) | **Current**, v0.4.1. Full requirements with ids (DOM, UI, REL, COL, VIEW, DATA, SITE, FOCUS, EDIT, GEO, LAY, NFR) and tests (T01–T42). |
| [v1-decisions.md](v1-decisions.md) | **Current.** Polina's confirmed decisions V1-01 to V1-12. Wins over the spec where they differ. |
| [decisions/](decisions/) | Notes behind larger technical choices, e.g. the [renderer trial](decisions/renderer-trial.md) (#4) and the [auto-layout](decisions/auto-layout.md) (#5). |
| [archive/](archive/) | Older v0.2 drafts, kept for history only. |

## Changelog

- **0.4.1 (2026-12-20):** auto-layout (#5): v1 notes on LAY-02, LAY-04 and LAY-08, and the chosen algorithm under §5.2.
- **0.4.0 (2026-12-12):** moved into the repo; v1 decisions folded in as annotations on the affected requirements and on every decision-register row (§11); §10 roadmap replaced by [docs/PLAN.md](../PLAN.md).
- **0.3.0 (2026-12-10):** product decisions S7 (depth first, hosted editor, separate tree page, manual JSON publishing).
- **0.2.0 (2026-12-04):** OTEP/Neocities site integration, URL-driven character, editor requirement.

Change the spec through a PR (see [WORKFLOW.md](../WORKFLOW.md)); git history is the version history, so don't create new versioned copies.
