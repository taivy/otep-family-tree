# Workflow

Spec-driven development: the spec says what the product does, issues say what to build next, PRs build it. Nothing is built that the spec doesn't describe.

## Where things live

| What | Where |
|---|---|
| Requirements (source of truth) | [docs/specs/technical-spec.md](specs/technical-spec.md), with [v1-decisions.md](specs/v1-decisions.md) on top |
| Plan and milestones | [docs/PLAN.md](PLAN.md) |
| Tasks and progress | [GitHub issues](https://github.com/taivy/otep-family-tree/issues), grouped by [milestone](https://github.com/taivy/otep-family-tree/milestones) |
| Older drafts | [docs/specs/archive/](specs/archive/) (read-only history) |

## The loop

1. **Spec first.** A new feature or a behavior change starts as a spec change: edit `technical-spec.md` (or add a decision row to `v1-decisions.md`) in a PR, bump the version line, and get Polina's approval. Requirement ids never change or get reused.
2. **Issue.** Each piece of work is one issue in a milestone. The issue names the spec sections and requirement ids it implements, plus acceptance checks taken from the spec's tests (§9).
3. **One thread, one branch, one PR per issue.** The PR says `Closes #N`, lists the requirement ids, and adds or updates tests for them. If building it shows the spec is wrong or vague, the spec fix goes in the same PR so code and spec never disagree.
4. **Review and merge.** Polina reviews and merges. CI must be green. Merging closes the issue and moves the milestone's progress bar.

## Decisions

A decision Polina makes gets a new row in `v1-decisions.md` (next id, e.g. V1-12) that names the spec ids it replaces, and the affected spec rows get a one-line annotation. Larger technical choices (such as the renderer) may get a short note in `docs/specs/decisions/`.

## Definition of done

From spec §10.1: acceptance criteria met, linked tests pass, nothing that worked before breaks, and the spec still matches the code.
