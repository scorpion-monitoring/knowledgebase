# K5a sprint plan: KPI framework, ingestion and analytics

Status: draft, 2026-12-04; open questions Q1, Q2, Q3 and Q7 (needed by S1) decided the same day; Q4 to Q10 are decided before the sprint that needs them. Written against Scorpion `v0.19.0` (`scorpion.json`). Scorpion released `v0.20.0` on 2026-12-03; it changes only OpenID Connect sign-in (`core.identity`) and nothing in the three KPI modules (`git diff v0.19.0 v0.20.0 -- modules/kpi-*` is empty), so this plan holds for both (Q2). K4 is planned ([K4 sprint plan](k4-sprint-plan.md), pull requests #29 and #30) but not started. Update 2026-12-04: K4 is done (pull requests #31 to #38), `scorpion.json` documents `v0.20.0` since #34, and S1 checks §0 against what K4 delivered.

K5a is size L in [implementation.md](implementation.md) §5: the module sections of `kpi.framework`, `kpi.ingestion` and `kpi.analytics`, journeys J09 to J12, the administrator and developer topics of the three modules, the calculation explanations with worked numbers, and the public API write path. It is split into five sprints of one or two pull requests each. A sprint starts when the previous one is merged. Each sprint gets its own prompt after this plan is merged.

Sources for the facts below: the Scorpion tree at the tag `v0.19.0` (module READMEs, code, ADR-0040, ADR-0041, ADR-0042, ADR-0043, ADR-0046, `CHANGELOG.md`, `docs/FEATURES.md`, journey specs and API tests), the docs export in `src/data/generated/`, and this repository. No running instance was used for this plan. Facts that only a running instance can settle are named in the sprints and checked there.

## 0. Where K5a starts

What K4 will leave that K5a builds on (from the K4 sprint plan; check each at the start of S1, because K4 has not run yet):

- **The router-link check** (K4 Q7, S1): every published page under `modules/<m>/` and every published journey whose `modules` names `<m>` is linked from `modules/<m>/index`.
- **The hand-typed key check covers `modules/*/admin/`** (K4 S1).
- **Module developer pages are tested samples** (K4 Q4, ADR-0007 amendment), and K4 S4 has shown how a fixture module depends on a released optional module in a sample group.
- **Instance sample groups** (K4 Q1, S5): blocks that run against a shared instance of the released `full` image, filled with `seed --demo`, with `SCORPION_URL` and `TOKEN`. The K4 fixture creates a token with the v1 **read** scopes only.
- **The public API guide** under `developer/api/` (K4 S5), the home of the list envelope, paging, problem details and rate limits. It says that writing measurements is documented with the KPI modules.
- **`wizardExtensions` and `showIf`** are documented on the wizard-step page of `registry.services` (K4 Q6). K5a links to it.
- **The generated API reference** (`starlight-openapi` or the fallback, K4 Q2) already renders the KPI routes.

What exists in the KB today:

- **The three routers** `modules/kpi-framework/index`, `modules/kpi-ingestion/index` and `modules/kpi-analytics/index` are `draft: true` skeletons ("This page is filled in KB milestone K5a"). None of the modules has a `reference.mdx` (backlog, "Optional modules' reference pages").
- **J09 to J12 are `draft: true` scaffolds** with a placeholder step each. `src/data/journeys.ts` has the specs of J09, J10 and J12, milestone K5a, and no roles.
- **Generated data:**

  | Module | Permissions | Settings | Events | Jobs | Registries owned |
  | --- | --- | --- | --- | --- | --- |
  | `kpi.framework` | 6 | 1 (`iriBase`) | 3 | 0 | 2 (`kpi.valueType`, `kpi.indicatorUsage`) |
  | `kpi.ingestion` | 6 | 1 (`reminders`) | 2 | 1 (`kpi.ingestion.reporting-reminder`) | 2 (`ingestion.adapter`, `kpi.indicatorLock`) |
  | `kpi.analytics` | 2 | 1 (`volatility`) | 0 | 0 | 3 (`analytics.aggregate`, `analytics.score`, `analytics.exporter`) |

- **Journeys in the export:** J09 has 13 steps in two tests, J10 has 12 in two tests, and J12 has 15 in three tests (`journey-steps.json`), with 3, 1 and 3 screenshots, light and dark (`screenshots.json`). The step titles equal the specs' `test.step` titles. J11 has no spec and is not in `journeys.json`.
- **Backlog items that touch K5a:** "Optional modules' reference pages", "Journey role data", and "Scorpion observations" (the README of `kpi.analytics` says that a constant series scores exactly 0, but a constant series of zeros gives no score; still true at `v0.19.0`).

Facts checked for this plan that change the K5a text of implementation.md (§5 "K5a", §6.3):

1. **The KPI screens are at `/kpi/…`, not `/admin/…`.** `kpi.framework` adds **Indicators** (`/kpi/indicators`, `/kpi/indicators/new`, `/kpi/indicators/:id`) and **KPI sets** (`/kpi/sets`, `/kpi/sets/new`, `/kpi/sets/:id`) to the administration section of the navigation (`ui/routes.ts`, `ui/messages.ts`). Every one of them needs `kpi.framework.indicator.manage` or `kpi.framework.set.manage`. The vocabularies are edited on the core screen `/admin/settings/vocabularies`. `iriBase` is on the generic settings form of the module.
2. **Two different vocabularies start empty.** `kpi.measured-by` and `kpi.automation-tool` start empty (README "Vocabularies", ADR-0040). `kpi.unit` has 8 terms and `kpi.service-category` the 16 categories of RIMO 0.2.0. Implementation.md says that `kpi.automation-tool` and `kpi.service-category` start empty. The module also contributes `usage` checks to the core vocabularies `thematic-category`, `necessity` and `aggregate`.
3. **The evaluation's aggregate is limited by the value type.** The aggregate must be one of the headline indicator's value type's `aggregates` and an active term. Removing the headline indicator from the set clears the evaluation (README).
4. **`iriBase` falls back to the configured origin, not the request.** The setting (title "Base of the indicator IRIs", default empty, at most 200 characters) is used when set. Otherwise the IRIs are built from `ORIGIN` and `BASE_PATH` (`service/shared.ts`, `service/iri.ts`). The README and ADR-0040 say "the origin and base path of the request", and ADR-0040 still calls the setting `kpi.iriBase`. IRIs are `<base>/kpi/<kind>/<slug>`, do not resolve to a page, change when the setting changes, and an IRI of a deleted indicator can come back for a new indicator of the same name (ADR-0040 addendum, decision 7). An instance that never sets `ORIGIN` would make `http://localhost:<PORT>` IRIs: check in S2.
5. **The RDF reads have two surfaces.** `GET /api/v1/kpi/rimo.ttl` and `rimo.jsonld` need a token with `kpi.framework.v1.read`, are audited, and send `Cache-Control: private, no-cache`. `GET /catalog/kpi/rimo.ttl` and `rimo.jsonld` need nothing, send `public, max-age=300` and a strong ETag (`If-None-Match` gives 304), refuse any query string with 422, cannot be switched off, and are not in the OpenAPI document (`routes-rdf.ts`). They moved from `/public/kpi/…` in `0.15.0`, with no redirect.
6. **A user has no KPI set page.** Implementation.md plans "understanding a KPI set" as a user page. A user meets a KPI set only in the service's **KPIs** section (with **Change KPIs** for those who may change it) and in the wizard's **KPIs** step. Changing a service's KPIs needs `kpi.framework.service.kpis.edit`, which the module's resource policy (`isProviderManagerAsSystem`) gives the approved **managers** of the service's provider. A plain member can read, not change (Q5).
7. **`kpi.framework` does not use `showIf`.** Its wizard step (`kpi-set`, order 40, title **KPIs**) uses `wizardExtensions` (`ui/index.ts`) and needs no `applies`. `showIf` is a `registry.services` feature (K4).
8. **The value types that ship** are `integer` (**Whole number**), `float` (**Decimal number**), `text` (**Text**), `duration` (**Duration (HH-MM-SS)**) and `percentage` (**Percentage**) (`service/value-types.ts`). `kpi.indicatorUsage` has one contributor, `kpi.ingestion`: an indicator with measurements cannot be deleted (409, since `0.12.0`).
9. **The public API write needs one scope, not two.** `0.12.0` asked for `kpi.ingestion.v1.write` and `kpi.ingestion.measurement.submit`; since `0.15.0` `submit` is implied by `v1.write` (`impliedBy`), and the token form does not offer `submit`. Reading is `kpi.ingestion.v1.read`. Who may write is checked at every call: Admin, or an approved member (or manager) of the service's provider. A batch has 1 to 500 items `{kpi, value, date}`, at most 3 MiB (413), and is all or nothing: a 422 names item paths (`[i].kpi`, `[i].value`, `[i].date`, `service`), at most 100 problems. 409 when an indicator is deleted during the write. A 200 answer is `{inserted, updated, unchanged}`. `GET /api/v1/measurements` has `pageSize` 100 by default and at most 100 (the old application defaulted to 1 000) and puts the rows in `result`, not `data` (FEATURES.md §3.16, defect 15).
10. **`upsertBatch()` is not the only write path.** It is the one checked write path (up to 25 000 values and 120 months per batch). The trusted `upsertBatchAsSystem` has no permission check and is used by `bibliometrics`, and since `0.19.0` `deleteMonth` deletes one month of one service (README; ADR-0041 amendment "Deleting a month").
11. **Deleting a month is new in `0.19.0` and not in implementation.md.** **Delete this month** on the Data Submission page is shown to Admin and the approved managers of the service's provider, when the month has values. A dialog names the service, the month and the number of values. Access tokens are refused, and there is no v1 route. Every deleted value is kept in the audit entries `kpi.ingestion.measurement.month-deleted`, the event `measurement.deleted@1` is emitted, and the reporting reminder does not send for that month again. No journey step and no screenshot cover it (`apps/web/e2e/data-submission-delete.spec.ts` is not a journey spec).
12. **Indicator locks (`kpi.indicatorLock`, `0.19.0`) belong to `kpi.ingestion`.** A locked indicator is shown read-only on the form, has no template column, is refused with 422 in a file or through the API, and keeps its values when a month is deleted. Its only contributor is `bibliometrics` (`full` only). Implementation.md §6.3 lists `kpi.indicatorLock` under `bibliometrics`; the registry's home is `kpi.ingestion`'s developer section, and K6 links to it.
13. **The reporting reminder** runs daily at 06:00 UTC (`0 6 * * *`, 3 retries 600 s apart, timeout 900 s) and sends on `reminders.dayOfMonth` (1 to 28, default 6; outside that range a 422) **or any later day of the month** if it did not run on the day (README). There is no "send now" button. The mail template is `kpi.reporting-reminder` (English and German).
14. **File import details** (README "Imports", `service/table.ts`): CSV, TSV or TXT in UTF-8 (separator detected from the first line) and XLSX (first sheet, formulas never evaluated); the content decides the format, not the extension. At most 2 MiB, 5 000 rows, 200 columns and 4 000 characters per cell; an XLSX at most 20 MiB inflated and 1 000 zip entries. The template has a **Period** column, then one column per indicator, `Name (unit)`, followed by a space and an asterisk for a mandatory one, and one empty example row for the previous month, as `<slug>-import-template.csv` or `.xlsx`. Any member who may submit can download it; it is not an administrator's task (implementation.md lists "import templates" under administrator). A file with any rejected value is refused as a whole and recorded as a refused run.
15. **The exporters are code, not configuration.** CSV (with a byte-order mark) and XLSX are the two `analytics.exporter` entries; an administrator controls exporting only through the permission `kpi.analytics.export`. The **Trends** widget can also save its chart as PNG or SVG in the browser (`ExportMenu.svelte`, `0.16.2`); the README does not mention it. PDF export does not exist (`format=pdf` is a 422; ADR-0043). Every read and export is for one service.
16. **The volatility setting is one object, `volatility`**, with `thresholds.low` (0.4) and `thresholds.high` (0.8); `0 < low < high ≤ 5`, refused with 422, never clamped. The form title is **Volatility bands** with **Low volatility below** and **High volatility from**. The setting has no description in the export (backlog, "Settings without a description").
17. **The calculations as the code has them** (`modules/kpi-analytics/service/calc/`, pure functions with no clock, database or registry, ADR-0043 §5): change % is `(newest − oldest) / |oldest| × 100` over the first and last present values, none with fewer than two values or an oldest of 0; the average is held between the minimum and the maximum; the cumulative series carries the total across a gap and shows the gap; volatility is the mean absolute deviation divided by the absolute mean, none with fewer than two values or a mean of 0, so a constant series scores 0 and a series of zeros has no score; the band is low below `low`, medium below `high`, otherwise high. A missing range is `1y`, an invalid one is a 422. The widgets leave out KPIs with no values in the range (since `0.16.2`).
18. **The calculation tests are inline tables.** `service/calc/calc.test.ts` holds typed arrays inside `describe` blocks run with `it.each` (aggregates, change %, cumulative, volatility, band), with `GAP = null`, and compares `avg` and volatility with `toBeCloseTo`. The package is `private` and `public.ts` pulls in routes and the kernel, but `aggregate.ts`, `change.ts`, `cumulative.ts`, `mape.ts`, `numbers.ts` and `duration.ts` import only each other and can be loaded by path with Node 24's type stripping. `months.ts` imports `@scorpion/kpi-ingestion/public` (Q3).
19. **The widgets** are `cards` (**KPI cards**), `trends` (**Trends**), `averages` (**Averages**, not on the default dashboard), `volatility` (**Volatility**, on the default dashboard since `0.18.0`) and `actions` (**Quick actions**). Only **KPI cards** and **Trends** have **Export**. Their configuration is `service`, `range` (`3m`, `6m`, `1y`, `2y`, `all`; default `1y`) and `category`, and Trends adds running total, second axis and hidden series.
20. **Every module's README says "the `full` profile only"**, but the docs export (`modules.json`, `profiles.json`) puts all three in `full`, `denbi` and `nfdi`. The KB follows the export (Q7).
21. **Demo data:** five indicators and one KPI set (`demo-core-kpis`) for every demo service, no evaluation and no RIMO category; values for 2026-01 to 2026-06 for every indicator (ADR-0046). `demo-user` is an approved member of the first demo provider, so a token of `demo-user` with `kpi.ingestion.v1.write` can write measurements for that provider's services (`modules/registry-organisations/service/demo-seed.ts`).

## 1. Sprints

| Sprint | Branches | Content | Size |
| --- | --- | --- | --- |
| S1 | `feature/k5a-reference` | The three module reference pages, the routers taken out of draft, journey data for J09 to J12, and two spikes: the write token for J11 and loading the calculation functions | S |
| S2 | `feature/k5a-admin-framework`, `feature/k5a-admin-ingestion-analytics` | Administrator pages of the three modules | M |
| S3 | `feature/k5a-user-journeys`, `feature/k5a-user-how-to` | Journeys J09, J10 and J12, and the user pages of the module sections | M |
| S4 | `feature/k5a-calculations` | How the numbers are calculated, with worked examples that a check compares with Scorpion's tests | S |
| S5 | `feature/k5a-developer`, `feature/k5a-api-write` | Module developer pages, then J11 and the API write path | M |

The order follows dependencies, as in K3 and K4:

- S1 gives every later page its reference rows, and the two spikes settle Q1 and Q3 before any page depends on them.
- S2 comes before S3 because J09 and J10 need an indicator, a KPI set and a service with that set, which the administrator pages explain, and J12 links to the volatility bands.
- S4 comes after S3 because the journeys and the widget page link to the calculations, and the page is written once the widgets are described. It could run in parallel with S3 if a second writer joins.
- S5 comes last because it needs K4's instance sample groups and API guide, and its pages are the most code-heavy. Its developer pull request comes first; J11 links to it.

### S1: reference and spikes

**Goal:** every page K5a writes has reference rows to link to, and the two technical risks are settled.

- **Reference pages** (`pageType: reference`, through `<GeneratedTable>` with the module filter): `modules/kpi-framework/reference`, `modules/kpi-ingestion/reference` and `modules/kpi-analytics/reference`, each with permissions, settings, events, jobs and registries where the module has them. `reference.test.ts` then checks their rows.
- **Routers out of draft:** "What it does" in two sentences, the profile matrix, dependencies and the reference link. Audience cards fill as pages arrive; each later pull request updates the router.
- **Journey data in `journeys.ts`** (backlog, "Journey role data"): actors and roles from the specs. J09 and J10: Provider member (the specs' actor is an approved member, `newPerson('dsmem')`). J12: User. J11: Provider member (script), no spec.
- **Spike: a write token for J11** (Q1). Extend K4's instance fixture to make a second token with `kpi.ingestion.v1.write` for `demo-user`, and check that `POST /api/v1/measurements` for a service of the first demo provider answers 200. Time-boxed to half a day; on failure, ask before choosing another way.
- **Spike: loading the calculation functions** (Q3). In a sample group of the pinned checkout, import `aggregate.ts`, `change.ts`, `cumulative.ts` and `mape.ts` by path and compare one case with `calc.test.ts`. Record the result in the pull request.

**Acceptance:** the three reference pages build from generated data, `reference.test.ts` checks their rows, and the router-link check passes for the three routers. Both spikes are reported in the pull request. `pnpm check`, `pnpm build` and `pnpm test` pass.

### S2: administrator pages

**Goal:** an administrator can set up the KPIs of an instance using only the KB. Two pull requests, every setting through `<Setting>`, every permission through `<Permission>`:

1. **KPI framework** (`modules/kpi-framework/admin/`):
   - indicators and their fields (how-to: `/kpi/indicators`, the value types, unit, bounds, thematic category, qualitative, means of measurement and tools, and why an indicator with values cannot be deleted);
   - the four KPI vocabularies (how-to, linking to the core page `admin/administer/vocabularies` for the mechanism: which start empty, the RIMO categories);
   - KPI sets, necessity and the RIMO category (how-to: `/kpi/sets`);
   - the evaluation of a KPI set (how-to: headline indicator and aggregate, limited by the value type);
   - indicator identifiers and the RDF reads (explanation plus how-to: set `iriBase` before anyone shares an IRI, the fallback to `ORIGIN`, the token and public addresses, caching).
2. **Ingestion and analytics** (`modules/kpi-ingestion/admin/`, `modules/kpi-analytics/admin/`):
   - the reporting reminder (how-to: `reminders`, the day and the catch-up rule, the job on the Jobs screen, no "send now");
   - the volatility bands (how-to: `volatility`, the rule `0 < low < high ≤ 5`, what the bands change on the dashboard);
   - who may export (a short section or page: `kpi.analytics.export`; the formats are code).

Every page is checked against a running `0.19.0-full` (or the pinned release) in its own Compose project (`kb-k5a-admin`), seeded with `seed --demo`. Labels come from the screens and the modules' `messages.ts`. The user's `scorpion-dev` stack is never touched. Checked live: the settings form of `iriBase` and the IRIs with `ORIGIN` unset and set; the vocabularies screen for the two empty vocabularies; whether a non-administrator with `set.read` sees any KPI navigation; the 304 of the public RDF read.

**Acceptance:** each administrator item of implementation.md's K5a list has a page, or §0 or §2 says where it went (import templates go to the user pages, fact 14; exporters are code, fact 15). No hand-typed setting key under `modules/*/admin/`. The routers link every new page.

### S3: user journeys and pages

**Goal:** a provider member can submit and import a month of KPI values, and a user can read and export the dashboard, using only the KB.

1. **Journeys J09, J10 and J12** (`user/journeys/`):
   - `<Steps>` identical to the exported step lists (13, 12 and 15 steps), with the exported screenshots through `<JourneyShot>`;
   - actors, preconditions (a service with a KPI set, membership of its provider), result, and what can go wrong (rejected values, a refused file, a locked indicator with `<RequiresModule id="bibliometrics">`);
   - the second test of each spec starts a new part of the page with its own heading if the step list allows it (decided in the sprint, no new structure);
   - `since` from the changelog: `v0.12.0` for J09 and J10, `v0.13.0` for J12, with `<Since>` where later releases changed a step (for example the cards layout in `v0.15.0`, KPIs without values hidden in `v0.16.2`, the default dashboard in `v0.18.0`).
2. **User pages in the module sections:**
   - the KPIs of a service (explanation, `modules/kpi-framework/user/`, per Q5);
   - the import file and its template (reference or how-to, `modules/kpi-ingestion/user/`: formats, columns, limits, the problems a file can have), if J10 does not cover it;
   - delete a month of values, as a manager (how-to, `modules/kpi-ingestion/user/`, `since: v0.19.0`, Q6);
   - the KPI widgets (explanation, `modules/kpi-analytics/user/`: the five widgets, their configuration, which can export, PNG and SVG of the Trends chart). The core dashboard how-to of K3 stays the home of arranging widgets and links here.

Checked live in `kb-k5a-user` with the demo data. Seen there: the delete dialog as a manager and its absence as a member, a duration KPI on the cards and averages, the rounding of change %, the PNG and SVG files.

**Acceptance:** J09, J10 and J12 match their specs (`pnpm check`). A provider member completes J09 and J10 using only the KB (implementation.md acceptance), checked by following the pages on `kb-k5a-user` as a demo member and recorded in the pull request. Screenshots are in light and dark, with alt text that says what to notice. The routers link every journey whose `modules` names them.

### S4: how the numbers are calculated

**Goal:** a user understands every number on the KPI widgets, and the worked numbers are proven equal to Scorpion's tests.

- **One explanation page** in `modules/kpi-analytics/user/` (`pageType: explanation`): change %, sum, average, minimum and maximum, the running total, volatility and its bands, and the rules of ADR-0043 (a gap is never a zero, a text value is never read as a number, a range is always applied with `1y` by default, a constant series scores 0 and a series of zeros has none). Each rule has a worked example in a table: the series and the result.
- **The worked examples are data**, in one file (`src/data/calculation-examples.ts`, hand-maintained, header comment with the source), rendered on the page by a small component, so the page has no number that the check does not see.
- **The check** (per Q3): every example equals the result of Scorpion's calculation function at the pinned release, with the tolerance the test uses, and each example is a case of `calc.test.ts`. The terminology pages (`percentage-change`, `volatility`, `cumulative-value`) stay tool-agnostic; this page links to them.

**Acceptance:** worked calculation examples equal the expected values in Scorpion's unit tests, checked by a script in CI (implementation.md acceptance). The page states what is not available (PDF, analytics across services).

### S5: developer pages and the API write path

**Goal:** a module author can extend the KPI modules, and a script author can write measurements through the API. Two pull requests:

1. **Module developer pages** (`modules/<m>/developer/`, tested samples per K4 Q4):
   - `kpi.framework`: contribute a value type (`kpi.valueType`), keep an indicator from being deleted (`kpi.indicatorUsage`), the policy behind `kpi.framework.service.kpis.edit` (explanation), the KPIs wizard step as an example of `wizardExtensions` (linking to K4's wizard-step page, the home of the mechanism);
   - `kpi.ingestion`: contribute an import adapter (`ingestion.adapter`), lock an indicator (`kpi.indicatorLock`), write values from a module (`upsertBatch`, `upsertBatchAsSystem` and `deleteMonth`: who may call which, the limits, all or nothing);
   - `kpi.analytics`: contribute an aggregate, a score or an exporter (`analytics.*`), and the KPI widgets as an example of `ui.widget` (linking to `developer/module-authoring/ui`, the home of the mechanism).
   A sprint-start spike checks that a fixture module can depend on `@scorpion/kpi-framework`, `@scorpion/kpi-ingestion` and `@scorpion/kpi-analytics` in a sample group, as K4 S4 did for the registry.
2. **The API write path** (`feature/k5a-api-write`):
   - J11 (`user/journeys/j11-submit-kpi-values-api`): create a token with `kpi.ingestion.v1.write` (linking to J04), write a month, read it back with `GET /api/v1/measurements`, change a value, and handle a 422. Steps written by the KB, because Scorpion has no spec (Q4). Every `curl` and Python block is an instance sample with the write token of S1;
   - write measurements (how-to, `developer/api/`, listed in `developerPages.api`): the one scope, who may write, the batch limits, all or nothing, the item paths of a 422, 409 and 413, and the notes for clients of the old application (`result`, not `data`; `pageSize` at most 100). The general rules (envelope, paging, errors, rate limits) stay on K4's pages and are linked.

**Acceptance:** every developer item of implementation.md's K5a list has a page. Every code block runs in CI. J11's examples run against the released `full` image filled with `seed --demo`. The routers and `developerPages.api` link the pages.

## 2. Open questions

| # | Question | Needed by | Recommendation |
| --- | --- | --- | --- |
| Q1 | **How do J11's write examples get a token that may write?** K4's instance fixture makes a token with the v1 read scopes. | S1, S5 | **Decided 2026-12-04: as recommended.** **A second token from the same fixture**, for `demo-user`, with `kpi.ingestion.v1.write` and `kpi.ingestion.v1.read`, exposed as `WRITE_TOKEN` to instance groups that ask for it. `demo-user` is an approved member of the first demo provider (fact 21), so no extra seeding is needed. The examples write to one demo service and a month the seed does not fill (for example 2025-12), so they do not change the numbers other examples read. The S1 spike proves it before S5. |
| Q2 | **Bump to `v0.20.0` before K5a?** `v0.20.0` changes only OIDC sign-in. | Before S1 | **Decided 2026-12-04: done.** `scorpion.json` moved to `v0.20.0` in K4 (#34), so K5a pages use `verifiedAgainst: v0.20.0`. Recommended was: **Yes, as its own pull request between K4 and K5a** (`pnpm sync --ref v0.20.0`, a "What's new" entry, the OIDC pages of K3: `admin/administer/sign-in-methods`, J02, `connect-a-sign-in-provider`, and the registrations page for what approvers see). K5a pages are then written with `verifiedAgainst: v0.20.0`. The KPI facts of this plan do not change. |
| Q3 | **How does the calculation check work?** The cases are inline tables in `calc.test.ts`, and the package is private (fact 18). | S1, S4 | **Decided 2026-12-04: as recommended** (S1 spikes the loading; the group kind, the examples file and the check are S4). **Run the functions, and find the case in the test file.** A sample group kind "calc" in `pnpm samples` (it already has the pinned checkout) imports `aggregate.ts`, `change.ts`, `cumulative.ts` and `mape.ts` by path and compares every example of `calculation-examples.ts` with the function's result, using the test's tolerance. A Vitest test in the KB parses `calc.test.ts` of the checkout far enough to find each example's series and expected value in a table, so an example the tests do not have fails. Alternatives: only the first half (proves equality with the code, not with the tests, which the acceptance names), or copying the cases by hand with a source comment (no check, against CLAUDE.md "Accuracy"). ADR-0007 gets a short amendment for the new group kind. |
| Q4 | **J11 has no Scorpion spec. How is it written and checked?** | S5 | **As a journey whose steps the KB writes**, with every block an instance sample, so CI proves the steps instead of a spec. `journeys.ts` keeps "none" as the spec, which the step check already skips. Ask Scorpion for a `j11` API journey spec in the docs-export issue (not filed). Alternative: a how-to only, and J11 removed from the catalogue (changes implementation.md §6.2 and the journey count of K6's acceptance). |
| Q5 | **"Understanding a KPI set" for users: what page?** Users have no KPI set screen (fact 6). | S3 | **One explanation, "The KPIs of a service"**, in `modules/kpi-framework/user/`: what a KPI set and necessity are (linking to `start/scorpion-terms` and the terminology pages), where a user sees them (the service's **KPIs** section and the wizard's **KPIs** step), and that the provider's managers change them (**Change KPIs**). Implementation.md §6.3 is amended to match. |
| Q6 | **Deleting a month (`0.19.0`) is not in implementation.md.** Document it in K5a? | S3 | **Yes, a manager how-to** in `modules/kpi-ingestion/user/`, `since: v0.19.0`, with the audit entries named for administrators (linking to `admin/administer/audit-trail`). No screenshot (the journey specs do not capture it, and the `pnpm screenshots` fallback is not built). Implementation.md's K5a list gets the item. |
| Q7 | **The three READMEs say "the `full` profile only".** | S1 | **Decided 2026-12-04: as recommended; no Scorpion issue is filed.** **Follow the docs export** (`full`, `denbi`, `nfdi`) and add the three README lines, with the `iriBase` fallback, ADR-0040's `kpi.iriBase` and `/public/kpi/…`, and the missing PNG and SVG export of the `kpi.analytics` README, to the documentation issue collected since K2 (not filed). |
| Q8 | **Where does `kpi.indicatorLock` live?** Implementation.md §6.3 lists it under `bibliometrics` (K6). | S5 | **In `kpi.ingestion`'s developer section**, which owns the registry (fact 12). User pages mention the effect with `<RequiresModule id="bibliometrics">`, the only contributor. K6's `bibliometrics` pages link to it. Implementation.md §6.3 is amended. |
| Q9 | **Can S3's acceptance "a provider member completes J09 and J10 using only the KB" be checked without a test reader?** | S3 | **Yes, by the writer, on `kb-k5a-user` as a demo member, following only the published pages,** recorded step by step in the pull request. An outside reader is better, but K6's restore runbook is the only acceptance in the plan that asks for one. |
| Q10 | **The constant-zeros score** (backlog, "Scorpion observations"): the README says a constant series scores exactly 0; the code gives no score for a series of zeros. | S4 | **Follow the code** (CLAUDE.md: released behaviour wins). The calculation page says that a series of zeros has no score, with a worked example from `calc.test.ts`. Add the README line to the documentation issue of Q7. |

## 3. Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| K4 does not deliver what §0 assumes (router-link check, module samples, instance groups, API guide) | S1 or S5 cannot start as planned | S1 starts by checking §0 against `main`. If something is missing or different, the S1 prompt asks before changing the plan |
| Scorpion releases during K5a (M14 is next) | Pages go stale | A release bump is its own pull request between sprints. The samples job, the calc check and `pnpm sync --check` show what changed |
| The calculation check depends on the internal file layout of `kpi-analytics/service/calc/` | A release that moves the files fails the check | It fails in the bump pull request, which is the place to fix it. The check names the file it could not load |
| Writing examples change the demo data other samples read | Flaky samples | J11 writes one month the seed does not fill, for one service (Q1). Groups that read values do not read that month |
| Labels differ between screens and `messages.ts`, or between releases | Wrong bold labels | Labels are taken from the running instance in `kb-k5a-*` and checked against `messages.ts` at the tag |
| K5a is L, and five sprints may still be too large for one writer at once | Long-open pull requests | Each sprint has one or two pull requests of at most about ten pages. S4 is small and can move in parallel with S3 |

## 4. Acceptance of K5a and how it is checked

From implementation.md §5 "K5a", with the definition of done in §3:

| Acceptance | How it is checked |
| --- | --- |
| Worked calculation examples equal the expected values in Scorpion's unit tests | The calc group of `pnpm samples` and the KB test that finds each example in `calc.test.ts` (Q3, S4) |
| A provider member completes J09 and J10 using only the KB | The walkthrough recorded in the S3 pull request (Q9) |
| J09, J10 and J12 match their specs (definition of done 6) | `pnpm check` compares the `<Steps>` with `journey-steps.json` |
| Every module router links to all its pages and journeys | K4's router-link check in `pnpm check` |
| No hand-typed permission id, setting key or env variable (definition of done 4) | `<Permission>` and `<Setting>` fail the build for an unknown id; the hand-typed key check covers `modules/*/admin/` |
| The API write examples run against the released image | Instance groups with the write token (Q1), green on the S5 pull request |
| Every statement checked against the pinned release (definition of done 3) | Live checks in `kb-k5a-*` projects, and source comments to the code and READMEs at the tag |

## 5. Backlog items that name K5a

| Item (`backlog.md`) | Where |
| --- | --- |
| "Optional modules' reference pages" | S1 for the three KPI modules. Stays open for `kpi.impact` (K5b) and the parity modules (K6) |
| "Journey role data" | S1 for J09 to J12. Stays open for K5b and K6 |
| "Scorpion observations" (constant series) | S4, as Q10 decides |
| "Settings without a description" (`kpi.analytics.volatility`) | The reference row shows the title only; no change in K5a |

## 6. Scorpion issues drafted for this plan (not filed)

1. **Documentation items** for the documentation issue collected in K2 and K3 (Q7, Q10): the READMEs of `kpi.framework`, `kpi.ingestion` and `kpi.analytics` say "the `full` profile only" (the profiles `denbi` and `nfdi` have them too); `kpi.framework`'s README and ADR-0040 say the IRIs fall back to "the origin and base path of the request" (the code uses `ORIGIN` and `BASE_PATH`); ADR-0040 calls the setting `kpi.iriBase` and the public RDF address `/public/kpi/…`; `kpi.ingestion`'s README still names `data-submission.spec.ts` as the journeys and says that deleting is out of scope for M10; `kpi.analytics`' README says the Export menu lists CSV and XLSX (it also offers PNG and SVG of the Trends chart) and that a constant series scores exactly 0 (a series of zeros has no score).
2. **A J11 journey spec** (Q4): an API journey `j11-submit-kpi-values-api.spec.ts` with `test.step` titles, so the docs export carries J11's steps.
