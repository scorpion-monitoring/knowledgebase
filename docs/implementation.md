# Scorpion KB: Implementation Plan

Status: draft, revised 2026-12-02 to match the Scorpion repository at `v0.19.0` (M0–M13c and M16 released; first revision 2026-10-30 at `v0.13.0`)
Inputs: Scorpion `FEATURES.md`, *Scorpion Rebuild: Overall Architecture*, Scorpion `implementation.md` (M0–M18), Scorpion `CLAUDE.md`, Scorpion ADRs 0001–0058, Scorpion `CHANGELOG.md`

This plan describes how the Scorpion knowledge base (KB) is built and written. It has eight milestones (K0–K7). The KB documents only released Scorpion behaviour, so content milestones wait for a Scorpion release or gate. Scorpion has moved ahead of the first draft of this plan: K2 to K5b are no longer blocked, and K6 is unblocked for the modules released so far (§0, §4). K0 and K1 do not depend on Scorpion and can start at once. Sizes are relative, as in the Scorpion plan: S ≈ 1 week, M ≈ 2–3 weeks, L ≈ 4+ weeks for one writer.

---

## 0. Scorpion baseline

What the Scorpion repository has actually decided and shipped, as of `v0.19.0` (2026-12-02). The rest of this plan is written against it. Update this section whenever `scorpion.json` moves.

**Releases.** Each Scorpion milestone is one release, with two exceptions noted. M0 `v0.1.0`, M1 `v0.2.0`, M2 `v0.3.0`, M3 `v0.4.0`, M4 (with M4a) `v0.5.0`, M4b `v0.6.0`, M5 `v0.7.0`, M6 `v0.8.0`, M7 `v0.9.0`, M8 `v0.10.0`, M9 `v0.11.0`, M10 `v0.12.0`, M11 `v0.13.0`, the KB requests R1 to R5 (no milestone number) `v0.14.0`, M12 and M12a together `v0.15.0`, M13 `v0.16.0` (patches `v0.16.1` to `v0.16.3`), M13b `v0.17.0`, M13c `v0.18.0`, M16 `v0.19.0`. Scorpion took M16 before M14 (decided 2026-11-25: M16 → M14 → M15 → M17 → M18); the versions follow the order, not the milestone numbers. The `since` value of a page is the release in this list that introduced the behaviour, not "the next release".

**Gates.** Gate 1 is *conditionally passed* (ADR-0031; Scorpion's plan still says so at `v0.19.0`). Gate 2 is **passed** (2026-11-18; the open dry run with real data was cleared by the M13 rehearsal). Gate 3 is **passed** (2026-11-18), and the migration tool was used for the production cut-over of the de.NBI instance on 2026-11-23. M14, M15, M17 and M18 are not started; Gate 4 is not reached.

**Profiles that exist.** Five: `full`, `denbi`, `nfdi`, `registry` and `core-only` (ADR-0030, ADR-0032, ADR-0058). `denbi` and `nfdi` have every module of `full` except `bibliometrics`, the same list for now. Scorpion's CI publishes the images of `full`, `denbi`, `nfdi` and `core-only` as `scorpion:<version>-<profile>`; the `registry` profile file stays (tests and the docs export use it) but its image is **no longer published** since `v0.19.0`. The two example profiles `nfdi-onboarding` and `kpi-tracker` are still planned only ("returned when their milestones need them"); the KB shows them as planned and never as deployable. The architecture's matrix keeps unreleased modules in the `full` column as the plan; the profile files list only released modules, and the KB follows the profile files.

**Modules that exist.** Seven core modules: `core.authz`, `core.settings`, `core.blob`, `core.notifications`, `core.identity`, `core.audit`, `core.ui-shell`. Nine optional modules are released: `registry.organisations` (`v0.8.0`), `registry.services` (`v0.9.0`), `public-api` (`v0.10.0`), `kpi.framework` (`v0.11.0`), `kpi.ingestion` (`v0.12.0`), `kpi.analytics` (`v0.13.0`), `kpi.impact` (`v0.15.0`), `matomo` (`v0.17.0`, not in the first draft of this plan) and `bibliometrics` (`v0.19.0`, `full` only). Not yet built: `maturity`, `onboarding`, `network-graph`, `announcements`, `backup`. `kpi.impact` computes its figures live and has no tables and no job: the stored read model of the architecture was dropped (ADR-0048). Since `v0.14.0` each manifest may carry a `displayName`, which the About page shows; the KB uses it as the module's name. The dashboard grid is part of `core.ui-shell`, its KPI widgets belong to `kpi.analytics`.

**CLI.** `scorpion` has `start`, `worker`, `migrate`, `profile:generate`, `docs:export` (build time, in a checkout), `seed --demo`, and the commands modules contribute: `create-admin`, `set-secret`, `rotate-secrets` and `seed-dev-mail`. The legacy migration is a separate tool in a checkout, `pnpm migrate-legacy` (`fetch`, `discover`, `plan`, `run`, `compare`, `users`), not part of any image. The authoritative list is `cli.json` in the docs export.

**Scorpion process the KB links to, not copies.** Branches `main`, `dev`, `feature/*`, `release/*`; a changeset on every code pull request; ADRs in `docs/adr/`; per-module `README.md` (since `v0.14.0` the manifest is the source of permissions, settings, events, registries, jobs, env variables and commands, and the README says only what the manifest cannot, ADR-0047); `docs/security/` (authorization, authentication, sessions) and the ASVS assessments; sprint plans `docs/mN-sprint-plan.md`.

**The KB requests R1 to R5 shipped in `v0.14.0`** (§7): the docs export (`scorpion docs:export`, `docs-export.zip` on every GitHub release), journey specs `apps/web/e2e/journeys/jNN-<slug>.spec.ts` with `test.step` (j01 to j10 and j12 at `v0.19.0`), the `docShot()` helper with light and dark screenshots in the export, `scorpion seed --demo`, and the About page (`/about`) that names the profile and modules.

**What does not exist in Scorpion yet:** journey specs for J11 and J13 to J18, the modules of M14, M15, M17 and M18 (`maturity`, `onboarding`, `network-graph`, `announcements`, `backup`), `scorpion restore`, and a public v1 route for publications or citations.

**Existing public surfaces the KB relies on.**

- `GET /api/v1/openapi.json` is served by every instance with `public-api`; the interactive reference is **Scalar** at `/docs/reference` and a landing page at `/docs` (ADR-0038), not Swagger UI. `pnpm openapi:diff` guards the contract against the last tag. The docs export carries the spec of each profile (`openapi/<profile>.json`).
- The public API is read-mostly: providers, services, categories, indicators, measurements (GET and POST), and RDF reads of the KPI framework. Token scopes intersect with the owner's permissions; a write of measurements needs `kpi.ingestion.v1.write`, which since `v0.15.0` implies the permission to submit (`impliedBy`), and the owner still has to be allowed. Since `v0.15.0` a token can also change a service (`registry.services.service.write`). The public pages moved from `/public/…` to `/catalog/…` in `v0.15.0`, with no redirect.
- Indicators follow the Research Infrastructure Metrics Ontology, RIMO 0.2.0 (ADR-0040). The KB's terminology section must cite RIMO next to the other authorities.

---

## 1. Goals and non-goals

**Goals**

1. Three audience guides (user, administrator, developer) that each stand on their own.
2. One section per optional module, so a reader of any deployment can see what applies to their instance and is routed to the right pages.
3. A user guide built from the same end-to-end journeys that Scorpion's Playwright suite tests, so the guide describes behaviour that is proven to work.
4. A tool-agnostic terminology section that defines monitoring and KPI vocabulary independently of Scorpion, and a single mapping page from Scorpion's names to those terms.
5. Reference material (permissions, settings, env variables, CLI, events, API) generated from Scorpion, never typed by hand.

**Non-goals**

- Documenting the legacy SvelteKit app or any FEATURES §5 defect.
- Documenting unreleased features as available.
- A marketing site, a blog, or user forums.
- Translation before K7. Versioned documentation (one site per Scorpion release) before Scorpion v1.0.0.

---

## 2. Decisions

Each decision gets an ADR in `docs/adr/` during K0.

| # | Decision | Reason | Alternative considered |
|---|---|---|---|
| D1 | **Separate repository** `scorpion-monitoring/knowledgebase` | Keeps Astro and documentation tooling out of the product monorepo; writers can contribute without the Scorpion toolchain; the KB can track releases rather than every commit | `apps/kb` inside the Scorpion monorepo. Simpler access to code, but couples doc fixes to the product's changeset and release process |
| D2 | **Audience pillars + module sections + terminology**, organised by Diátaxis page types | Readers arrive either by role ("I administer an instance") or by module ("our instance has onboarding"). Both entry points need a home | Module-first only: hides the core features that every instance has |
| D3 | **Reference generated from a Scorpion docs export** (`pnpm sync`) | Permissions, settings and env variables change with each module; hand-copied tables drift | Hand-maintained tables: acceptable only until the export exists (see §7) |
| D4 | **Journeys mirror Scorpion's Playwright journey specs**; screenshots come from those runs. Today Scorpion's specs are named by feature (`register.spec.ts`, `services.spec.ts`, …), so each journey records the spec it mirrors in `journeys.ts` until Scorpion adopts the `jNN-` names (R2) | "Build on e2e journeys" made literal: the documented steps are the tested steps | KB-owned Playwright scripts only: works, but duplicates Scorpion's journeys and can drift |
| D5 | **Track the latest Scorpion release** (one pull request per release bump, as in `CLAUDE.md`); unreleased content is `draft: true`; versioned docs after v1.0.0 | Scorpion is pre-1.0 and releases once per milestone (`0.19.0` now); one current version is cheaper to keep correct | Versioned from the start: high cost for no users yet |
| D6 | **Static hosting on GitHub Pages**, published from `main`; `site` and `base` configurable | No server to operate; a custom domain can be added later without content changes | Container image behind the Scorpion proxy |

---

## 3. Definition of done

A pull request is **done** when:

1. CI is green: `pnpm check`, `pnpm build` (including link validation) and `pnpm test`.
2. Every new page has complete frontmatter, including `pageType`, `audience`, `modules`, `since` and `verifiedAgainst`.
3. Every statement about Scorpion behaviour was checked against the release in `scorpion.json`, on a running instance or in the code at that tag. Anything later is `draft: true`.
4. No permission id, setting key, env variable, event, CLI flag or API field is typed by hand where generated data exists.
5. New sidebar entries are in `src/data/navigation.ts`; affected module router pages link to the new content.
6. Journey pages match their e2e spec step for step, and screenshots are refreshed for changed steps (light and dark).
7. Terms used for the first time on a page are linked with `<Term>`; any new term is in `src/data/terms.ts`.
8. Images have meaningful alt text; headings are in order; no information is carried by colour alone.

A milestone is **done** when all its pull requests are done, its acceptance criteria hold, and the published site at `main` shows its content.

---

## 4. Milestone overview

| # | Milestone | Size | Depends on (KB) | Waits for (Scorpion) |
|---|---|---|---|---|
| K0 | Site bootstrap, tooling, information architecture skeleton | S | none | none |
| K1 | Terminology section | M | K0 | none |
| K2 | Start here + developer guide: kernel and module authoring | M | K0 | v0.2.0 (M1): **released**, written against `v0.19.0`; **done** with the last K2 pull request (2026-12-02) |
| K3 | Core guides: identity, access, settings, operations | L | K1, K2 | Gate 1 (M2–M5): **conditionally passed**, released in `v0.3.0`–`v0.7.0`; R1–R5 released in `v0.14.0`; written against `v0.19.0`; **done** with pull requests #20 to #28 (2026-12-03) |
| K4 | Registry: organisations, services, public API | M | K3 | Gate 2 (M6–M8): **passed**, released in `v0.8.0`–`v0.10.0` |
| K5a | KPIs, part 1: framework, ingestion, analytics | L | K4 | M9–M11: **released** in `v0.11.0`–`v0.13.0` |
| K5b | KPIs, part 2: impact, legacy migration | M | K5a | M12 (`v0.15.0`), M13 (`v0.16.0`), Gate 3: **released and passed** |
| K6 | Parity modules: maturity, onboarding, bibliometrics, network graph, announcements, backup, matomo | L | K5b for the order only | M16 `bibliometrics` (`v0.19.0`) and M13b `matomo` (`v0.17.0`): **released**; M14, M15, M17, M18: **not started** |
| K7 | v1.0 documentation release: profile builds, versioning, German, audits | M | K6 | Gate 4, v1.0.0 |

K6 can be split by module and written as soon as each Scorpion module is released, in any order; `bibliometrics` and `matomo` can be written now. K5 is split because Scorpion released three of its five KPI milestones before Gate 3; the KB does not wait for the gate to document `kpi.framework`, `kpi.ingestion` and `kpi.analytics`. Since `v0.16.0` K5b is no longer blocked either.

---

## 5. Milestones

### K0: Site bootstrap (S)

**Goal:** an empty but fully wired KB in which every later milestone only adds pages.

- Repository `scorpion-monitoring/knowledgebase` with Node 24, pnpm 10, `.nvmrc`, `engines`, `.editorconfig`, `.gitignore`, `LICENSE` (same licence as Scorpion, ISC).
- Astro + Starlight, with Pagefind search, Mermaid rendering, `starlight-links-validator`, light and dark theme, Scorpion logo and favicon.
- Extended frontmatter schema in `src/content.config.ts` (see `CLAUDE.md`, "Frontmatter").
- Data files: `modules.ts` and `profiles.ts` filled by hand from the architecture's profile matrix and `profiles/*.ts` in the Scorpion repository (marked as hand-maintained; profiles `core-only`, `registry`, `full`, plus `nfdi-onboarding` and `kpi-tracker` flagged as planned), `journeys.ts` with the catalogue from §6.2, `terms.ts` with the term list from §6.1, `navigation.ts`.
- Components: `Term`, `ModuleBadge`, `RequiresModule`, `ProfileMatrix`, `Permission`, `Screenshot`, `JourneyMeta`, `Since`, `GeneratedTable`. The page layout override shows module badges and the "Requires" note from frontmatter.
- `pnpm new` scaffolding for journey, term, module, admin-task and developer pages, from the templates in `CLAUDE.md`.
- Skeleton: landing page with role cards; an index page for every section; a router page for every optional module (§6.3), all `draft: true` except the landing page and section indexes. Router pages of released modules lose `draft` when K4 and K5a fill them.
- Tooling: Prettier, markdownlint-cli2, Vale with a `Scorpion` style (preferred terms, banned words) and a `Terminology` style (no "Scorpion", no module ids under `terminology/`); content-check script (see `CLAUDE.md`, "Checks"); Vitest for scripts and components; Playwright smoke test on the build.
- CI (GitHub Actions): check, build, test on every pull request; deploy to GitHub Pages on merge to `main`. Branch protection on `main` (pull request required, required checks, no force push).
- Repository docs: `CLAUDE.md`, this plan as `docs/implementation.md`, `docs/backlog.md`, ADRs 0001–0006 for D1–D6, `README.md`, `CONTRIBUTING.md`.
- Open the Scorpion requests from §7 as issues in the Scorpion repository.

**Acceptance:** a clean clone passes `pnpm i && pnpm check && pnpm build && pnpm test`. The site is live on GitHub Pages and works under a non-root `base`. A page with an unknown module id, a broken link, a missing `<Term>` target or the word "Scorpion" under `terminology/` each fails CI (one fixture per rule).

### K1: Terminology (M)

**Goal:** a tool-agnostic vocabulary that the three guides can link to.

- All term pages from §6.1, written to the term template, with authoritative references.
- An overview page, "Indicator, KPI, metric, measurement: how they relate", with a Mermaid diagram: an indicator is defined by a metric, observed through measurements over reporting periods, and some indicators are chosen as KPIs.
- A results-chain page (input → activity → output → outcome → impact) that places indicator types on it.
- Disambiguation where usage is contested, stating the KB's choice. In particular: "MAPE" usually means mean absolute percentage *error* of a forecast; a dispersion measure around a series mean is a different thing and gets its own term. Scorpion keeps the legacy meaning under the name MAPE and shows it as "volatility" with a band (ADR-0043: `mean(abs(v - mean)) / abs(mean)`), so the term map must say exactly this.
- RIMO (the Research Infrastructure Metrics Ontology, 0.2.0) is an authoritative reference for indicator, measurement means, automation tool, unit and service category, and the Units Ontology for units (ADR-0040). Cite them on the matching term pages.
- `start/scorpion-terms`: one table mapping Scorpion names to terms (KPI set → indicator framework, Category → indicator framework, headline indicator (the `evaluation` of a KPI set), Stage → lifecycle stage, Provider and Consortium → the two organisation types, Measurement → measurement, necessity levels Mandatory, Recommended and Optional (RIMO's `mandatoryFor`, `recommendedFor`, `appliedTo`), volatility score → mean absolute percentage deviation, and so on). This page is not tool-agnostic and lives in `start/`.
- `<Term>` tooltips use each page's `short` definition.

**Acceptance:** every term in `terms.ts` has a page, every page passes the `Terminology` Vale style, and every reference link resolves. A reviewer with monitoring and evaluation background has read the section and has no open objections.

### K2: Start here and developer foundations (M)

**Goal:** the kernel shipped in Scorpion M1 (`v0.2.0`) is documented for module authors, against the current release. Nothing blocks this milestone.

- **Start here:** what Scorpion is; modular monolith and profiles explained for non-developers; the profile matrix (`<ProfileMatrix>`), which shows the three profiles that exist and marks `nfdi-onboarding` and `kpi-tracker` as planned; "Which modules does my instance have?"; "How to use this KB" (roles, module badges, draft and `since` markers).
- **Developer guide:**
  - Get started: dev environment (`pnpm dev`, Docker, profiles), repository tour.
  - Architecture explained: layers inside a module, build-time composition, deny by default, outbox, jobs, the seven core modules and their dependency order (ADR-0014, ADR-0019), the `public.ts` rule for cross-module calls and the `…AsSystem` trusted reads. Explains and links to the Scorpion architecture and ADRs; it does not restate their decisions.
  - Module authoring tutorial: build a minimal module end to end (manifest, `package.json` dependencies, a table with the right prefix, a migration, a service, a route with a permission, an event, a job, a registry contribution), ending in a test run under a fixture profile.
  - How-tos: declare dependencies; use `ctx`; emit and subscribe to events; declare jobs; declare and contribute to a registry; write migrations; define routes with `createRoute()`; generate a profile.
  - Process: links to Scorpion's `CONTRIBUTING.md` and `CLAUDE.md` (branches, changesets, definition of done) with a one-paragraph summary each.
- **Before the K2 pages: `pnpm sync`** (moved forward from K3; decided 2026-12-02, after R1 shipped in `v0.14.0`). It downloads the docs export of the release in `scorpion.json` into `src/data/generated/`, and `modules.ts` and `profiles.ts` read from it from then on.
- **Tested code samples** before the developer pages (ADR-0007): code blocks on developer pages carry `sample="<group>"`, and CI's `samples` job runs them against a checkout of the pinned release.
- Mark each page with the release that introduced the behaviour (§0), and `verifiedAgainst` with the release in `scorpion.json`.
- The module-authoring tutorial ends with a test run under a fixture profile (`packages/testing`). `scorpion seed --demo` exists since `v0.14.0`, but the tutorial does not need it.

**Acceptance:** a developer who has not seen the code completes the module-authoring tutorial against the Scorpion release in `scorpion.json` without help, and every code sample in the developer guide runs. (Code samples are extracted and run by a CI job against the pinned Scorpion release.)

### K3: Core guides (L)

**Goal:** everything an instance has regardless of profile is documented, with the first journeys and the screenshot pipeline. Gate 1 is conditionally passed (ADR-0031); documented behaviour is what the release in `scorpion.json` ships (`v0.19.0` at the last revision), and the K3 pull requests re-check pages that later releases changed (the dashboard of `0.13.0` and `0.18.0`, the sessions and credentials rules of `0.6.0`, the About page of `0.14.0`, the theme colours and the per-session rate limit of `0.15.0`).

- **Reference:** the docs export (§7, R1) exists since `v0.14.0`, and `pnpm sync` writes it to `src/data/generated/` (K2). Reference tables use `<GeneratedTable>` over it. The fallback below applies only to data the export does not carry: reference tables are hand-maintained with an MDX source comment each, taken from the per-module `README.md` files at the release tag (permissions, settings keys, events, registries, jobs), `docs/security/authorization.md` (generated route matrix), the env schema and the CLI help. When the export lands, `pnpm sync` replaces them and `modules.ts` and `profiles.ts` become generated.
- **Screenshot pipeline:** pull screenshots from the export (§7, R3; it carries the `docShot()` screenshots of j01 to j10 and j12 since `v0.14.0`). For any other screen, `pnpm screenshots` would start the released `full` image with Postgres and Mailpit, create the first administrator with `scorpion create-admin` and fill data with `scorpion seed --demo` (§7, R4). Decided 2026-12-02 (K3 sprint plan, Q2): J01 to J04 need no such screen, so the fallback moves to `backlog.md` until a journey lacks a picture.
- **User guide:** journeys J01–J04 (§6.2); how-tos for profile and avatar, linked identities, own sessions ("log out everywhere"), notifications inbox and preferences, theme and language, and the **dashboard** (arranging widgets, edit mode, reset; it is a `core.ui-shell` feature, so it lives here, and the KPI widgets are linked from `kpi.analytics`).
- **Administrator guide, operate:** deployment overview by profile (`core-only`, `registry`, `full`; images `scorpion:<version>-<profile>`); install with Docker Compose; configuration reference; reverse proxy, the SvelteKit server as public origin that proxies `/api` (ADR-0027), `ORIGIN` and `BASE_PATH`; first administrator (`scorpion create-admin`, first-run token); worker mode; `/healthz`, `/readyz` and `/metrics`; logs; secrets and `SECRETS_KEY` rotation (`scorpion set-secret`, `scorpion rotate-secrets`); migrations at start; upgrading between releases using the changelog's operator notes (for example the `0.12.0` migration and the `0.13.0` rate-limit note).
- **Administrator guide, administer:** approving and rejecting registrations (the role is chosen on approval); roles and permissions; ending sessions; sign-in methods (local accounts, OIDC providers and their secrets); instance settings, including rate limits (`default` bucket); branding and legal texts; vocabularies; email transport (SMTP settings, webhook mirror) and notification status; audit log and its retention; job runs and the system routes hosted in `core.audit`.
- **Developer guide:** permissions, scoped permissions and resource policies (ADR-0014, ADR-0034); settings schemas and vocabularies; UI contributions (`ui.routes`, `ui.nav`, `ui.widget`); the `ui-kit` components; testing (Testcontainers, factories, defect regression tests).

**Acceptance:** J01–J04 match their e2e specs (checked by `pnpm check`). Following the install page from scratch produces a running `full` instance with an admin account. The profile pages name the published images (`full`, `denbi`, `nfdi`, `core-only`) and say that `registry` has none. No page under `admin/` contains a hand-typed env variable or setting key.

**Done 2026-12-03** (pull requests #20 to #28, [K3 sprint plan](k3-sprint-plan.md)). Acceptance checked at the last pull request: `pnpm check` compares J01 to J04 with the exported step lists and passes; the install page is a sample group that CI runs from an empty directory to a running `full` instance with an administrator (Q4); `start/profiles` names the published images and says that `registry` has none since `v0.19.0`; no page under `admin/` writes an env variable or setting key in code outside `<EnvVar>` and `<Setting>` (the two `smtp` hits are the value of `emailTransport`). Open after K3: the `pnpm screenshots` fallback, the small Scorpion documentation issues and the limits of `v0.19.0` that the pages leave out, all in `backlog.md`.

### K4: Registry and public API (M)

Gate 2 is passed (2026-11-18) and the three modules are released in `0.8.0`–`0.10.0`, so this milestone can start once K3's install and identity pages exist. Migration of legacy data is documented in K5b, not here.

Sprint plan: [K4 sprint plan](k4-sprint-plan.md) (draft, 2026-12-03), written against `v0.19.0`. Its §0 lists where the release differs from the text below.

- Module sections for `registry.organisations`, `registry.services` and `public-api` (§6.3).
- Journeys J05–J08.
- Administrator: organisations and their types (seeded provider and consortium; types are code that modules contribute to `org.type`, not something an administrator configures, so adding one is developer content); membership as a state machine (requested, approved, rejected, left) with roles `member` and `manager`; what the service form asks (the fields and wizard steps are code, `config/fields.ts` and `config/steps.ts`, validated at start: an administrator explanation of the steps in the published images, plus the developer how-to of S4 for changing them); publication of services (flag `public`, permission `registry.services.service.publish`, setting `allowPublic` of `registry.services`); licence data (SPDX) with its 24 h cache and bundled fallback; API rate limits and the `corsOrigins` allow-list. Amended in K4 S2 as the K4 sprint plan decided (Q5; §0 facts 1, 3 and 4).
- Developer: contributing `service.fieldType`, `service.wizardStep`, `service.facet`, `service.orgRole` and `service.profileContributor` entries; `org.type` and `org.usage`; resource policies `organisation.member` and `service.member`; the Schema.org JSON-LD profiles of organisations and services.
- **Public API guide** (developer guide, `api/`): authentication with a personal access token (`Authorization: Bearer`, `X-API-Key`; format `scp_<prefix>_<secret>`), scopes intersected with the owner's permissions, the list envelope (`metadata` and `result`) and 0-based pagination (`pageSize` at most 100), problem-details errors, rate limits, the additive-only stability promise and `pnpm openapi:diff`, worked examples in `curl` and Python. The instance serves its own reference (Scalar at `/docs/reference`, ADR-0038); the KB renders the same spec with `starlight-openapi` and links to that page, not the other way round.

**Acceptance:** every module router links to all its pages and journeys. The API reference matches the spec of the documented release. The `curl` examples run in CI against an instance started from the released `full` image (the `registry` image is no longer published) and filled with `scorpion seed --demo` or through its own API.

### K5a: KPIs, part 1 (L)

Starts after K4. Scorpion released these modules in `0.11.0` (`kpi.framework`), `0.12.0` (`kpi.ingestion`) and `0.13.0` (`kpi.analytics`); none needs Gate 3.

Sprint plan: [K5a sprint plan](k5a-sprint-plan.md) (draft, 2026-12-04), written against `v0.19.0` (`v0.20.0` changes nothing in the KPI modules). Its §0 lists where the release differs from the text below.

- Module sections for `kpi.framework`, `kpi.ingestion`, `kpi.analytics`.
- Journeys J09, J10, J11 and J12 (J12 uses the core dashboard and the `kpi.analytics` widgets).
- Administrator: indicators (name, description, example, value type, unit, bounds, thematic category, `qualitative`, means of measurement, automation tools) and the vocabularies `kpi.unit`, `kpi.measured-by`, `kpi.automation-tool` and `kpi.service-category` (the last two start empty, ADR-0040); KPI sets, necessity and the optional RIMO service-category mapping; the evaluation (headline indicator and aggregate); the `iriBase` setting, which must be set before any identifier is shared; the RDF reads (Turtle and JSON-LD, token and public); reporting reminder (`reminders.enabled`, `reminders.dayOfMonth`, default the 6th, UTC; job `kpi.ingestion.reporting-reminder`); import templates; the volatility thresholds (`volatility.thresholds.low` 0.4 and `.high` 0.8); exporters.
- Developer: `kpi.valueType`, `ingestion.adapter`, `kpi.indicatorUsage`, `analytics.aggregate`, `analytics.score`, `analytics.exporter` contributions; `upsertBatch()` as the single write path (up to 25 000 values per batch; the public API takes 500); the `ui` export `wizardExtensions` and `showIf`; the dashboard widget contribution (`ui.widget` with `grid`, configuration schema and icon).
- User explanations in module sections: how change %, averages, cumulative series and the volatility score are calculated, with worked numbers taken from the table-driven tests in `modules/kpi-analytics/service/calc/`. State the rules of ADR-0043: a gap is never a zero, a text value is never read as a number, a range is always applied (default `1y`), a constant series has volatility exactly 0.
- Public API write path (J11): the two scopes, who may write (Admin or an approved member of the service's provider), the all-or-nothing batch and the 422 item paths. A client of the old application must read `result`, not `data`, and cannot rely on a default page size of 1 000.
- State what is *not* available: PDF export (moved to Scorpion's backlog), and any KPI-set-level analytics beyond a single service.

**Acceptance:** worked calculation examples equal the expected values in Scorpion's unit tests (checked by a script). A provider member completes J09 and J10 using only the KB.

### K5b: KPIs, part 2: impact and legacy migration (M)

Scorpion released M12 in `0.15.0` and M13 in `0.16.0`, and Gate 3 passed on 2026-11-18, so this milestone is no longer blocked; it starts after K5a.

- Module section for `kpi.impact`; journey J13.
- Administrator: evaluation prerequisites. There is no read-model refresh: `kpi.impact` computes its figures live and has no tables and no job (ADR-0048).
- Administrator, operate: **migration from the legacy Scorpion app** (`pnpm migrate-legacy` in a checkout: `fetch`, `discover`, `plan`, `run`, `compare`, `users`): dry run, reading the report, what is changed or dropped, accounts claimed at the first sign-in, re-issuing personal access tokens. Written against the released tool and its runbook (`tools/migrate-legacy/README.md`), not against the plan in Scorpion's M13. J13 has no journey spec at `v0.19.0`.

**Acceptance:** An administrator can run the legacy migration dry run using only the KB.

### K6: Parity modules (L)

Written module by module as each ships (Scorpion M14–M18). `bibliometrics` (M16, `v0.19.0`) and `matomo` (M13b, `v0.17.0`, added to this milestone at the `v0.19.0` bump) are released and can be written now; J16 has no journey spec at `v0.19.0`.

- Module sections for `maturity`, `onboarding`, `bibliometrics`, `network-graph`, `announcements`, `backup`, `matomo`.
- Journeys J14–J18.
- Administrator: maturity model editor, versions and publishing; onboarding form fields, CAPTCHA, post-processors; citation source and refresh schedule, the provider's opt-in, optional KPI write-back; Matomo address, site id, pseudonymous user id and the privacy checklist; announcement audiences and expiry; backup targets, keys, schedule, retention; **restore runbook** (`scorpion restore`), rehearsed on a test instance.
- Developer: `maturity.visualisation`, `onboarding.postProcessor`, `biblio.citationSource`, `graph.nodeProvider`, `graph.renderer`, `backup.target`.
- Upgrade guide for the Node 24 → 26 move in Scorpion M18, if it changes anything for operators. (Scorpion's `engines` is `>=24.0.0 <25` today.)
- Scorpion's M18 produces its own operations docs (deployment per profile, generated configuration reference, backup and restore runbook, upgrade guide) and a Grafana dashboard JSON. The KB links to the dashboard JSON and does not copy it; the runbook stays in the KB under the one-home rule.

**Acceptance:** all 18 journeys are published and match their specs. The restore runbook has been followed successfully by someone other than its author.

### K7: v1.0 documentation release (M)

Starts with Scorpion v1.0.0.

- **Profile-specific builds:** `KB_PROFILE=<name> pnpm build` produces a KB that hides module sections and module-dependent content not in that profile and marks ○ modules as optional. CI builds one artifact per profile Scorpion ships at `v1.0.0` (Scorpion's M18 says "all four profiles" without naming them; the architecture's matrix has `full`, `registry`, `nfdi-onboarding` and `kpi-tracker`, and `core-only` also exists in the repository today); `full` stays the published default.
- **Versioning:** one documentation version per Scorpion major (or minor, decided in an ADR), using a Starlight versioning plugin; the current version stays the default.
- **German translation** through Starlight i18n, starting with Start here, the user guide and terminology, matching Scorpion's "English first, German second" i18n workstream.
- Audits: accessibility (axe in Playwright on every page), search quality (top 30 expected queries return the right page first), a full `verifiedAgainst: v1.0.0` sweep.
- Feedback: an "Edit this page" link and a "Report a problem" link to KB issues on every page.

**Acceptance:** every profile build passes the checks; no page has `verifiedAgainst` older than v1.0.0; axe reports no serious or critical issues.

---

## 6. Catalogues

### 6.1 Terminology

All pages are tool-agnostic. Grouped as they appear in the sidebar:

| Group | Terms |
|---|---|
| Monitoring and evaluation | monitoring, evaluation, impact assessment, reporting, reporting period, results chain (input, activity, output, outcome, impact) |
| Indicators | indicator, key performance indicator (KPI), metric, measure, headline indicator, leading and lagging indicators, quantitative and qualitative indicators |
| Indicator frameworks | indicator framework (indicator set), necessity level (mandatory, recommended, optional), thematic category (bibliographic, usage, technical, satisfaction) |
| Data | measurement, observation (data point), value type, unit of measurement, time series, period normalisation, data provenance |
| Targets | baseline, target, threshold |
| Analysis | aggregation (sum, mean, minimum, maximum), cumulative value, percentage change, trend, volatility, mean absolute percentage deviation, mean absolute percentage error (MAPE), sparkline |
| Services and organisations | research infrastructure, service, service provider, consortium (network), service catalogue, service registry, lifecycle stage |
| Maturity | maturity model, dimension (domain), criterion (topic), maturity level, self-assessment |
| Bibliometrics | publication, persistent identifier, DOI, citation, citation count, bibliometric indicator |
| Openness | open-source licence, SPDX licence identifier, OSI approval |
| Access | authentication, authorisation, role, permission, single sign-on (OIDC), personal access token |

### 6.2 Journeys

Each journey mirrors one Scorpion Playwright spec, `apps/web/e2e/journeys/jNN-<slug>.spec.ts` (§7, R2, released in `v0.14.0`). The column "Spec" is the spec at `v0.19.0`; "none" means Scorpion has no journey spec for it yet. The step lists come from the docs export (`journey-steps.json`).

| ID | Journey | Actors | Modules (optional) | Spec | KB milestone |
|---|---|---|---|---|---|
| J01 | Register an account and get approved | New user, Admin | none | `j01-register-and-get-approved.spec.ts` | K3 |
| J02 | Sign in with your institution (OIDC) | New user, Admin | none | `j02-sign-in-with-oidc.spec.ts` | K3 |
| J03 | Set up your profile | User | none | `j03-set-up-profile.spec.ts` | K3 |
| J04 | Create, use and rotate a personal access token | User | none | `j04-personal-access-token.spec.ts` | K3 |
| J05 | Request membership in a provider | User, Admin | registry.organisations | `j05-request-membership.spec.ts` | K4 |
| J06 | Create a service with the wizard | Provider member | registry.services (kpi.framework adds the KPIs step) | `j06-create-service.spec.ts` | K4 |
| J07 | Edit a service and rename its slug | Provider member | registry.services | `j07-edit-service.spec.ts` | K4 |
| J08 | Find services in the catalogue | User | registry.services | `j08-find-services.spec.ts` | K4 |
| J09 | Submit a month of KPI values with the form | Provider member | kpi.ingestion | `j09-submit-kpi-values-form.spec.ts` | K5a |
| J10 | Import KPI values from a CSV or XLSX file | Provider member | kpi.ingestion | `j10-import-kpi-values-file.spec.ts` | K5a |
| J11 | Submit KPI values through the API | Provider member (script) | kpi.ingestion, public-api | none (API tests only) | K5a |
| J12 | Read the dashboard and export the numbers (CSV or XLSX) | User | kpi.analytics | `j12-read-dashboard-and-export.spec.ts` | K5a |
| J13 | Evaluate a consortium's impact | Reviewer | kpi.impact | none | K5b |
| J14 | Apply to onboard a service | Applicant (anonymous) | onboarding, maturity | none | K6 |
| J15 | Review and decide an application | Reviewer, Applicant | onboarding, maturity | none | K6 |
| J16 | Add publications and check citations | Provider member | bibliometrics | none | K6 |
| J17 | Explore the service network | User | network-graph | none | K6 |
| J18 | Read and dismiss announcements | User, Admin | announcements | none | K6 |

### 6.3 Module sections

| Module | Profiles (full / denbi / nfdi / registry / nfdi-onboarding / kpi-tracker) | User pages | Admin pages | Developer pages | Released in | KB milestone |
|---|---|---|---|---|---|---|
| registry.organisations | ● / ● / ● / ● / ● / ● | J05; organisation pages | organisation types and organisations; memberships | `org.type`, `org.usage`; policy `organisation.member` | 0.8.0 | K4 |
| registry.services | ● / ● / ● / ● / ● / ● | J06–J08 | metadata schema, wizard steps, publication, licence data | `service.*` registries, policy `service.member` | 0.9.0 | K4 |
| public-api | ● / ● / ● / ● / ○ / ● | J11 | rate limits, CORS | API guide and reference (under developer/api) | 0.10.0 | K4 |
| kpi.framework | ● / ● / ● / – / ○ / ● | understanding a KPI set | indicators, KPI sets, evaluation, vocabularies, `iriBase`, RDF reads | `kpi.valueType`, `wizardExtensions` | 0.11.0 | K5a |
| kpi.ingestion | ● / ● / ● / – / ○ / ● | J09–J11 | reminders, import templates | `ingestion.adapter`, `upsertBatch()` | 0.12.0 | K5a |
| kpi.analytics | ● / ● / ● / – / ○ / ● | J12; how scores are calculated | volatility thresholds, exporters | `analytics.*` registries, `ui.widget` | 0.13.0 | K5a |
| kpi.impact | ● / ● / ● / – / – / ○ | J13; reading the impact evaluation page | evaluation prerequisites (no refresh: figures are live) | trusted reads; `kpi.valueType` `display` | 0.15.0 | K5b |
| maturity | planned / – / – / – / ● / – | reading a radar | model editor, versions | `maturity.visualisation` | not released (M14) | K6 |
| onboarding | planned / – / – / – / ● / – | J14, J15 | form, CAPTCHA, post-processors | `onboarding.postProcessor` | not released (M15) | K6 |
| bibliometrics | ● / – / – / – / – / ○ | J16 | citation source, schedule, provider opt-in, KPI write-back | `biblio.citationSource`, `kpi.indicatorLock` | 0.19.0 | K6 |
| network-graph | planned / – / – / – / – / – | J17 | none expected | `graph.nodeProvider`, `graph.renderer` | not released (M17) | K6 |
| announcements | planned / – / – / planned ○ / ○ / ○ | J18 | publishing, audiences, expiry | events | not released (M17) | K6 |
| matomo | ● / ● / ● / – / – / – | none | address, site id, pseudonymous user id, privacy checklist | none expected | 0.17.0 | K6 |
| backup | planned / – / – / planned / ● / ● | none | targets, keys, schedule, restore runbook | `backup.target` | not released (M18) | K6 |

The seven core modules are in every profile, including `core-only`, and have no module section. `core-only` has no optional module. The columns `nfdi-onboarding` and `kpi-tracker` are planned profiles (§0): the KB shows them in the matrix as planned and does not claim an image for them. "planned" in an existing profile's column is the architecture's plan for a module that does not exist yet; the profile file does not list it, and the KB matrix leaves it out. `registry` has no published image since `v0.19.0`.

Module ids and the profile matrix come from Scorpion's `profiles/*.ts` and `docs/architecture.md`; from the `pnpm sync` pull request on, the KB data is generated from the docs export.

### 6.4 Sidebar

```text
Start here          What is Scorpion · Profiles · Which modules do I have? · Scorpion term map · What's new
Terminology         (groups from §6.1)
User guide          Overview · Journeys (J01–J18) · How-to
Administrator guide Operate · Administer · Reference
Developer guide     Get started · Architecture · Module authoring · Public API · Reference
Modules             one collapsed group per module in §6.3
```

---

## 7. Requests to the Scorpion project

The KB depends on these Scorpion changes. They were filed as issues #132 to #136 on 2026-10-30 (`docs/backlog.md`), and all five shipped in `v0.14.0`. The fallbacks are kept for reference; they apply only where the released feature does not cover a case (for example a screen with no `docShot()`).

| # | Request | Needed by | Status in Scorpion at `v0.19.0` | Fallback (no longer needed) |
|---|---|---|---|---|
| R1 | `scorpion docs:export` and a release asset `docs-export.zip`: module manifests (permissions, settings JSON Schemas, events, registries, jobs, dependencies), the env Zod schema as JSON Schema, CLI help, the public OpenAPI spec, the profile matrix | K3 | **Released in `v0.14.0`**: `scorpion docs:export` and `docs-export.zip` on each GitHub release, with modules, permissions, settings, events, jobs, registries, env, CLI, profiles, OpenAPI per profile, journeys and screenshots (ADR-0047) | Hand-maintained data from those, with source comments |
| R2 | Journey specs named `jNN-<slug>.spec.ts` with one `test.step` per user-visible step, and the step list included in the export | K3 | **Released in `v0.14.0`**: `apps/web/e2e/journeys/jNN-*.spec.ts` for j01 to j10 and j12, step lists in `journeys.json` and `journey-steps.json` of the export | Steps written from the closest existing spec or a manual walkthrough; check disabled |
| R3 | A `docShot()` helper in Scorpion's e2e journeys that captures light and dark screenshots at a fixed viewport, collected as a release artifact | K3 | **Released in `v0.14.0`**: `docShot()`, light and dark screenshots in the export (`screenshots/<jNN>/`) | `pnpm screenshots` in the KB |
| R4 | `scorpion seed --demo` per profile with realistic, non-personal demo data | K3 | **Released in `v0.14.0`**: `scorpion seed --demo` (ADR-0046), modules contribute through `demoSeed` | KB seed script through the public API and the UI |
| R5 | A way for users to see the instance's profile and modules in the UI (for example an "About" page) | K3 | **Released in `v0.14.0`**: the About page `/about` for every signed-in person with `core.ui-shell.about.read` (role `user` by default), ADR-0045 | "Ask your administrator" on the "Which modules do I have?" page |

---

## 8. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Scorpion changes faster than the KB is updated | Pages describe old behaviour | Every release bump in `scorpion.json` comes with the generated-data diff; `verifiedAgainst` makes stale pages visible |
| The Scorpion requests in §7 are not prioritised | Hand-maintained reference drifts | Fallbacks keep the KB usable; the content checks flag every source comment so the debt stays visible |
| Terminology is contested across communities | Readers reject definitions | State the community and source for each definition; record the KB's choice; external reviewer in K1 |
| Duplicate content between guides and module sections | Contradictions | "One home per fact" rule; router pages only link |
| Single writer | K3–K6 run in sequence | K6 is split by module; K1 and K2 are not blocked and K5a can start after K4 |
| Scorpion is ahead of the KB (19 minor releases at the `v0.19.0` bump) | Pages written late describe several releases at once, and `since` values need archaeology | Take `since` from the release list in §0 and the changelog; write K2–K5a against the latest release, not release by release |
| Conditional gate: Gate 1 has an open line (second-pass review) | Behaviour documented as stable may still change | Keep `verifiedAgainst` current; re-check core pages at the release that clears Gate 1 |
| Plans in Scorpion's `implementation.md` for unbuilt modules (M12–M18) change before release | Draft pages describe the wrong behaviour | Write nothing for M12–M18 beyond router skeletons until the module is released; never copy from the plan |

---

## 9. After K7 (backlog, not planned)

Interactive API explorer with a sandbox instance, video walkthroughs of the main journeys, a printable PDF of the administrator guide, deployment-specific KB builds with each instance's own branding, and translated terminology for further languages.
