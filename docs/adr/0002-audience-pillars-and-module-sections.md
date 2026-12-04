# 0002. Organise by audience, module and terminology, using Diátaxis page types

Date: 2026-10-30

Status: accepted

## Context

Readers arrive either by role ("I administer an instance") or by module ("our instance has onboarding"). Both entry points need a home. A module-first structure alone hides the core features that every instance has.

## Decision

The KB has six parts: Start here, Terminology, User guide, Administrator guide, Developer guide and Modules. Each optional module has a section whose index routes each audience to its pages; core modules are documented in the audience guides. Every page has one Diátaxis type (tutorial, how-to, reference, explanation) and does not mix types.

## Consequences

Every fact has one home and other pages link to it, so module routers only link. Authors decide the page type and audience in frontmatter, and the layout shows module requirements from `modules:`. Splitting a page by type creates more small pages.

## Amendment 2026-12-04: routers link every page of their module (K4 S1)

Module sections grow with K4, K5 and K6, and K4's acceptance asks that every module router links all its pages and journeys. Checking that by hand at each pull request misses pages. The K4 sprint plan asked whether a content check should enforce it (question Q7). Decided 2026-12-03: **yes.**

- `pnpm check` fails when a published router `modules/<m>/index` does not link a published page under `modules/<m>/` (its `user/`, `admin/` and `developer/` pages and `reference`), or a published journey whose `modules` names `<m>`. A journey's `modules` are those of its page's frontmatter and those of its entry in `src/data/journeys.ts`.
- A link is a Markdown link or an `href` (for example of a `<LinkCard>`) to the page's path; the anchor and the trailing slash do not matter. A link inside an MDX comment does not count.
- Draft pages, draft journeys and draft routers are exempt. A router that leaves draft must link everything that is published by then.
- The router links each page from the section of the page's audience. A section with no published page yet keeps its heading and one line that says so; it is replaced when the first page arrives.
- The rule fixture `unlinked-module-page` fails `pnpm check` for a published module page that its router does not link, and `tests/scripts/check-content.test.ts` tests the cases above.

The routers stay link-only, as decided above: the check adds no content to them, it only makes sure that they are complete.
