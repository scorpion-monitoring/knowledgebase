# K4 sprint plan: registry and public API

Status: draft, 2026-12-03; open questions Q1 to Q11 decided the same day. Written against Scorpion `v0.19.0` (`scorpion.json`; also the latest release on GitHub, checked 2026-12-03). K3 is done (pull requests #20 to #28).

K4 is size M in [implementation.md](implementation.md) §5: the module sections of `registry.organisations`, `registry.services` and `public-api`, journeys J05 to J08, the administrator and developer topics of the two registry modules, and the public API guide under `developer/api/`. It is split into five sprints of one or two pull requests each. A sprint starts when the previous one is merged. Each sprint gets its own prompt after this plan is merged.

Sources for the facts below: the Scorpion worktree at the tag `v0.19.0` (module READMEs, code, ADRs, `CHANGELOG.md`, journey specs), the docs export in `src/data/generated/`, this repository, and npm and GitHub queries made on 2026-12-03. No running instance was used for this plan. Facts that only a running instance can settle are listed as open questions.

## 0. Where K4 starts

What K3 left that K4 builds on:

- **The `public-api` section is published, but small** (K3 S4; backlog, "The public API pages start small"). The router `modules/public-api/index` (`verifiedAgainst: v0.19.0`), one user how-to `modules/public-api/user/call-the-api` (finding a route, the token headers, the list envelope, paging, and a table of 401, 403 and 422 answers, checked live on `0.19.0-full`), and `modules/public-api/reference` (settings only: the module declares no permissions, events, jobs or registries). J04 links to the how-to. Its one `curl` block is not a tested sample: ADR-0007 covers `developer/` and the install page only.
- **J05 to J08 exist as `draft: true` scaffolds** with a placeholder step each. `src/data/journeys.ts` has their specs (`journeys/j05…j08-*.spec.ts`), milestone K4 and the roles `['Admin']` for J05 only.
- **The routers `modules/registry-organisations/index` and `modules/registry-services/index` are `draft: true` skeletons** ("This page is filled in KB milestone K4"). Neither module has a `reference.mdx`, so `<Permission>` and `<Setting>` render their ids unlinked (backlog, "Optional modules' reference pages").
- **Generated data for the three modules** (`src/data/generated/`): 19 permissions (10 `registry.organisations`, 9 `registry.services`), 11 settings (6 `public-api`, 2 `registry.organisations`, 3 `registry.services`), 12 events (7 and 5), no job, 8 registries (`org.type`, `org.usage`, `org.publicReference`, and five `service.*`). `openapi/full.json` (equal to `openapi.json`) is OpenAPI 3.1 with 12 operations on 11 paths. `denbi` and `nfdi` have the same paths, `registry` has 6 and `core-only` none.
- **Journeys J05 to J08 in the export:** 9, 11, 16 and 15 steps (`journey-steps.json`), with 2, 4, 2 and 1 screenshots (`screenshots.json`).
- **Core pages K4 links to instead of repeating:** `admin/administer/rate-limits` (the home of rate limits), `admin/administer/settings`, `developer/module-authoring/registries` and `developer/module-authoring/permissions` (the general registry and resource-policy how-tos), `user/journeys/j04-personal-access-token`.
- **The sidebar already has a slot for the API guide:** `developerPages.api` in `src/data/navigation.ts` is an empty list, and §6.4 of implementation.md names "Public API" in the developer guide. Module pages are listed in `modulePages`.

Facts checked for this plan that change the K4 text of implementation.md (§5 "K4", §6.2, §6.3):

1. **Organisation types are not something an administrator configures.** `org.type` is "a code registry, not a vocabulary": an entry `{ id, labels, membership, schemaType?, order }` contributed by a module's manifest. `registry.organisations` contributes `provider` and `consortium`, both with `membership: true`. There is no screen and no setting for types (`modules/registry-organisations/README.md`, "Registries"). What administrators do is create, edit and delete organisations at `/admin/organisations` and decide memberships at `/admin/memberships`. Adding a type is developer content. An organisation whose type is no longer registered stays readable with `typeKnown: false` and cannot be changed until the type is back.
2. **Membership has more transitions than the four states suggest.** The states are `requested`, `approved`, `rejected` and `left`, and the roles `member` and `manager` (`manager` only while `approved`), as implementation.md says. The actions are `request`, `approve`, `reject`, `withdraw` (requested → left), `leave`, `remove`, `promote` and `demote` (`service/membership-state.ts`, README "States, roles and transitions"). A later request after a rejection or a leave reopens the same row. Nobody approves their own request or changes their own role, and a manager never removes another manager. The last manager may go: the organisation then "falls back to administrators", who get an inbox item. Three settings implementation.md does not name: `membership.maxPendingPerUser` (10), `membership.membersVisibleToMembers` (on) and `membership.maxManagersPerOrganisation` (20) (`settings.json`). Managers act on `/account/organisations`, which has a manager section with requests, members and the edit form.
3. **The service metadata schema and wizard steps are code, not configuration.** They are `config/fields.ts` and `config/steps.ts`, "typed TypeScript, the successors of `service_schema.json` and `steps.json`". The validator refuses to start the server on a bad entry, but "a change to these files means a rebuild" (README, "Configuration"). An operator who runs a published image cannot change them. The shipped steps are **basics**, **provision** and **contact**. `kpi.framework` contributes a fourth (`service.wizardStep`, `registries.json`), which J06 shows as "Step 4 of 4: KPIs". See Q5.
4. **Publication: the setting is `allowPublic` of `registry.services`**, not `service.allowPublic` (`settings.json`; the README writes both forms). The permission `registry.services.service.publish` is held by Reviewer and Admin. With `allowPublic` off a publication is a 409, and "every public address answers the 404 of an unknown id", including a service already public. A publication sends an inbox item and a mail to the provider's managers and the creator (template `registry.service-publication`, category `registry-service`). Public pages are `/catalog/services`, `/catalog/services/:slug` and `/catalog/organisations/:id` (moved from `/public/…` in `0.15.0`, no redirect, `CHANGELOG.md` e87f4f9). Not in implementation.md: `catalogueFilters` (the look of both catalogues, `combined`, `bar` or `sidebar`; `sidebar` on instances older than `0.15.0`) and `exposeContactPoint` in both modules.
5. **Licence data as implementation.md says, with the source named.** `createSpdx` of `@scorpion/integrations` reads `https://raw.githubusercontent.com/spdx/license-list-data/main/json/licenses.json` (`packages/integrations/src/spdx.ts`) with a 5 second timeout and three attempts. It caches the list for 24 hours in `svc_license_cache` and falls back to the copy bundled with the code. No setting or environment variable changes the source, so an instance without outbound access to GitHub uses the bundled list. An unknown licence id is 422, and a deprecated one is accepted and marked.
6. **`public-api` has no rate-limit setting.** A token call draws from the `default` group of `core.settings` `rateLimits` twice: from its own bucket (the hash of the token, the group's size) and from an address bucket `ip-token:` ten times that size (`TOKEN_ADDRESS_FACTOR`, ADR-0037 decision 1, `apps/server/src/pipeline/rate-limit.ts`). A wrong token is also charged to a strict per-address bucket of 10 attempts, refilled at 10 a minute, checked before any token is verified (`FAILED_CREDENTIAL_LIMIT`, `pipeline/authenticate.ts`). The home of rate limits is K3's `admin/administer/rate-limits`, and K4 adds the token buckets there. The address parts depend on the client-address defect (Q9).
7. **`corsOrigins` plus five settings for the description of the API**: `specTitle`, `specDescription`, `contactName`, `contactEmail` and `contactUrl` (`settings.json`). `corsOrigins` takes at most 50 exact origins (no path, wildcard or trailing slash). It never sends `Access-Control-Allow-Credentials`, and it exposes `Retry-After` and `X-Request-Id` (ADR-0037 decision 4).
8. **Developer registries: one more than implementation.md lists, and two without contributors.** `registry.organisations` declares `org.type`, `org.usage` **and `org.publicReference`**, which decides whether an organisation has a public profile: exactly while a public service names it. `service.profileContributor` has no contributor in `v0.19.0`, and only `kpi.framework` contributes to `service.wizardStep` (`registries.json`). A contributed wizard step with its own widget also needs the `ui` export `wizardExtensions` and may use `showIf` (README, "The create wizard"; ADR-0040 addendum). Implementation.md puts both in K5a (Q6).
9. **The resource policies are as implementation.md says.** `organisation.member` grants a manager the six scoped permissions of `registry.organisations`, and a member `view-members` while the setting is on. `service.member` asks the service's provider at every call: members get `edit` and `read-contact`, managers also get `edit-identity` (the slug and the provider). Both read the database at every call and cache nothing. `kpi.framework` reuses `isProviderManagerAsSystem` for a policy of its own (K5a).
10. **Schema.org JSON-LD has three surfaces, and the organisation has no v1 route.** An organisation's profile is an `Organization`, or the type's `schemaType`. A service's is a `Service` that never carries the stage or the contact point. Each is served signed-in (`/api/internal/…/schema-org`), publicly for public records (`/catalog/…/schema-org`), and in the head of the page. Only the service has a v1 route (`GET /api/v1/services/{id}/schema-org`).
11. **Public API details.** The token format is `scp_<8-character prefix>_<secret>`, 56 characters (`core-identity/README.md`). `pageSize` defaults to 100 and is at most 100: more is a 422, not clamped (ADR-0037 decision 11). The filters of `GET /api/v1/services` take a comma list or a repeated parameter (since `0.15.0`). The exported spec has no `servers` (the instance fills it per request), no `operationId` and no `tags`. It names each operation's permission in `x-permission`. **It declares no 429 on any operation**, although every v1 call is rate limited and answers 429 with `Retry-After` (`pipeline/rate-limit.ts`; Q8). `pnpm openapi:diff` runs in Scorpion's CI against the last tag. Scalar at `/docs/reference` is English only (ADR-0038).
12. **Journeys.**
    - The J08 spec runs once per look of `catalogueFilters` (`for (const look of LOOKS)`), and the export's title is the unresolved template `find services in the catalogue (look ${look})` (backlog, "Journey titles"; Q11).
    - J07 has two tests with two actors: a member edits, a manager renames and moves the service.
    - J06 step 8 ("Go on to the KPIs step without choosing a set") needs `kpi.framework`. Every published image that has `registry.services` (`full`, `denbi`, `nfdi`) has `kpi.framework`. Only the unpublished `registry` profile lacks it.
13. **Module developer pages are not covered by tested samples.** `requiresSamples()` in `scripts/lib/samples.ts` covers `developer/` and `admin/operate/install`, not `modules/*/developer/`. K4 writes the first module developer pages (Q4).
14. **`starlight-openapi` 0.27.1** (npm, 2026-12-03) has the peers `astro >=7.0.2`, `@astrojs/starlight >=0.41.0` and **`@astrojs/markdown-satteri >=0.3.2`**. The KB has Astro 7.4.4 and Starlight 0.42.7, but not `@astrojs/markdown-satteri` (Q2).

## 1. Sprints

| Sprint | Branches | Content | Size |
| --- | --- | --- | --- |
| S1 | `feature/k4-reference` | The two module reference pages, the routers taken out of draft, the hand-typed key check extended to `modules/*/admin/`, the router-link check (Q7), and journey data for J05 to J08 | S |
| S2 | `feature/k4-admin-organisations`, `feature/k4-admin-services` | Administrator pages of the three modules | M |
| S3 | `feature/k4-user-journeys`, `feature/k4-user-how-to` | Journeys J05 to J08, and the manager and Reviewer how-tos | M |
| S4 | `feature/k4-developer-registries` | Module developer pages: the registries, the two resource policies, the Schema.org profiles | M |
| S5 | `feature/k4-api-tooling`, `feature/k4-api-guide` | The API reference (`starlight-openapi`) and the tested `curl` and Python samples, then the public API guide under `developer/api/` | M |

The order follows dependencies, as in K3:

- S1 gives every later page its reference rows and checks.
- S2 comes before S3 because J05 links to the administrator's membership page and J06 and J07 link to publication.
- S4 depends only on S1 and could run in parallel with S2 or S3 if a second writer joins.
- S5 comes last because it needs the most decisions (Q1, Q2, Q4, Q8, Q9, Q10). It links to S2's allowed-origins page and S4's Schema.org pages. Its tooling pull request comes first and starts with a time-boxed spike of `starlight-openapi`, so a failed spike changes the plan before any guide page is written.

### S1: reference and checks

**Goal:** every page K4 writes has reference rows to link to and checks that keep it honest.

- **Reference pages** (`pageType: reference`, generated through `<GeneratedTable>` with the module filter K3 S1 built): `modules/registry-organisations/reference` and `modules/registry-services/reference`, each with permissions, settings, events and registries. Neither module has jobs. `reference.test.ts` then checks their rows (backlog, "Optional modules' reference pages", closed by this sprint). `modules/public-api/reference` stays settings only.
- **Routers out of draft:** the two registry routers get "What it does", dependencies and the reference link. Their audience cards fill as pages arrive. Each later pull request updates the router (definition of done 5).
- **The hand-typed key check covers `modules/*/admin/`** (backlog, "The hand-typed key check covers `admin/` only"), with a failing fixture under a module's `admin/` folder and a passing control.
- **The router-link check** (Q7): every published page under `modules/<m>/` and every published journey whose `modules` names `<m>` is linked from `modules/<m>/index`. It gets a failing fixture. If Q7 is decided against, the acceptance is checked by hand at the last pull request.
- **Journey data in `journeys.ts`** (backlog, "Journey role data"): actors and roles from the specs. J05: User and Admin. J06: Provider member. J07: Provider member and Provider manager. J08: User. The titles stay unless Q11 decides otherwise.

**Acceptance:** both reference pages build from generated data, `reference.test.ts` checks their rows, and both new checks have failing fixtures. `pnpm check`, `pnpm build` and `pnpm test` pass.

### S2: administrator pages

**Goal:** an administrator can run the registry of an instance using only the KB. Two pull requests, every setting through `<Setting>`, every permission through `<Permission>`:

1. **Organisations** (`modules/registry-organisations/admin/`):
   - organisations and their types (explanation: the two types and what `membership` and `schemaType` mean; types come from modules, not from a screen);
   - create, edit and delete an organisation (how-to: `/admin/organisations`, the logo, `409 organisation-in-use`);
   - decide membership requests and manage members (how-to: `/admin/memberships`, the state diagram as Mermaid, the self rules, the last manager);
   - the membership settings and contact points (how-to).
2. **Services and the public API** (`modules/registry-services/admin/`, `modules/public-api/admin/`):
   - publication and the public catalogue (how-to: `allowPublic` and what switching it off does to public addresses; who publishes);
   - the catalogue look (`catalogueFilters`) and contact points;
   - licence data (explanation: the source address, the cache, the fallback, an instance without outbound access);
   - what the service form asks (explanation, per Q5);
   - allowed origins and the description of the API (how-to: `corsOrigins` and the five description settings; closes the backlog item "The public API pages start small" for administrators);
   - the token buckets, added to `admin/administer/rate-limits` (its home), within what Q9 allows.

Every page is checked against a running `0.19.0-full` instance in its own Compose project (`kb-k4-admin`), seeded with `seed --demo`. Labels come from the screens and the modules' `messages.ts`. The user's `scorpion-dev` stack is never touched.

**Acceptance:** each administrator item of implementation.md's K4 list has a page, or a decision under §0 or §2 says where it went. No hand-typed setting key or env variable under `modules/*/admin/` (S1's check). The routers link every new page.

### S3: user journeys and how-tos

**Goal:** a user can join a provider, create, edit and find services, and a manager or Reviewer can do their part, using only the KB.

1. **Journeys J05 to J08** (`user/journeys/`):
   - `<Steps>` identical to the exported step lists (9, 11, 16 and 15 steps, checked by `pnpm check`), and the exported screenshots through `<JourneyShot>`;
   - actors, preconditions, result, and what can go wrong;
   - steps done by another actor say so (J05 steps 4 to 6 by an administrator; J07's second half by a manager);
   - J06 step 8 is marked with `<RequiresModule id="kpi.framework">` if the step list still matches inside `<Steps>`; otherwise the step's text says that the KPIs step comes from the KPI modules (decided in the sprint, no new structure);
   - J08 describes the default look `combined` and says that the steps are the same in the other two looks (Q11);
   - `since` from the changelog: `v0.8.0` for J05, `v0.9.0` for J06 to J08, with `<Since>` where later releases changed a step (for example the catalogue looks in `v0.15.0` and the membership card text in `v0.16.2`).
2. **User how-tos** in the module sections: as a manager, decide requests, manage the members and edit your organisation (`modules/registry-organisations/user/`; the manager section of `/account/organisations`); as a Reviewer, make a service public or private (`modules/registry-services/user/`); read the public catalogue (only if it is not covered by J08; decided in the sprint).

Checked live on `0.19.0-full` in `kb-k4-user`, with Mailpit for J05's decision mail. A second browser is used for the administrator.

**Acceptance:** J05 to J08 match their specs (`pnpm check`). Screenshots are in light and dark, with alt text that says what to notice. The routers link every journey whose `modules` names them (S1's check).

### S4: module developer pages

**Goal:** a module author can extend the registry: add an organisation type, a field, a wizard step, an organisation role, a facet or a profile property, and understands the two policies and the Schema.org profiles. Pages go under `modules/<m>/developer/` (Q3). Every code block is a tested sample if Q4 extends ADR-0007.

- `registry.organisations`: contribute an organisation type (`org.type`), count references (`org.usage`), and open a public profile (`org.publicReference`) (how-to); the policy `organisation.member` (explanation); the organisation's Schema.org profile (explanation).
- `registry.services`:
  - contribute a field type, a wizard step, an organisation role and a facet, including the `v1` hook of a facet (how-to);
  - `wizardExtensions` and `showIf` if Q6 moves them here;
  - change the shipped fields and steps (how-to, per Q5);
  - the policy `service.member` and the three groups of editors (explanation);
  - the service's Schema.org profile, including what a `service.profileContributor` may add (explanation; no contributor ships in `v0.19.0`, so the page says so).
- The general how-tos in `developer/module-authoring/` (registries, permissions) get one link each to the new pages and stay the home of the mechanism.

The samples follow K3 S5: one fixture module per page (`howto.*`), the real registry modules, Testcontainers under `COMPOSE_PROJECT_NAME=kb-k4-dev`. A sprint-start spike checks that a fixture module can depend on `@scorpion/registry-services` in a sample group of a `v0.19.0` checkout.

**Acceptance:** every developer item of implementation.md's K4 list has a page. Every code block runs in CI (if Q4 is accepted). The routers link the pages.

### S5: the public API guide and reference

**Goal:** a developer can call the public API correctly, with examples that CI runs against the released image. Two pull requests:

1. **Tooling** (`feature/k4-api-tooling`):
   - a spike of `starlight-openapi` against the KB's Astro, Starlight and Markdown setup (Q2), then the plugin and ADR-0008 if it holds;
   - the instance fixture and the sample changes of Q1 and Q4, with the ADR-0007 amendment;
   - a test that every operation of `src/data/generated/openapi/full.json` has a page in the build;
   - a generated table of routes and their `x-permission`.
2. **Guide** (`feature/k4-api-guide`, `developer/api/`, listed in `developerPages.api`):
   - how the public API works (explanation): v1 and the additive-only promise with `pnpm openapi:diff`, tokens and scopes intersected with the owner's permissions, the list envelope and 0-based paging, problem details, rate limits and `Retry-After`, CORS for browser clients, and the instance's own reference at `/docs/reference`;
   - read providers and services, and follow the ids between them (how-to);
   - page through a list and use filters, including repeated parameters (how-to);
   - handle errors and rate limits (how-to);
   - the API reference (generated).
   - Examples in `curl` and Python. `modules/public-api/user/call-the-api` keeps the user's task and links to the guide for what Q10 moves. The `public-api` router gets its developer card.

The KPI routes of the spec appear in the generated reference, because the reference renders the whole spec. Their guide pages, writing measurements (J11) included, are K5a.

**Acceptance:** the API reference matches the spec of the pinned release (§4). Every `curl` and Python example runs in CI against an instance started from the released `full` image and filled with `seed --demo` (§4). The `public-api` router links every page.

## 2. Open questions

| # | Question | Needed by | Recommendation |
| --- | --- | --- | --- |
| Q1 | **How do the `curl` examples run in CI against the released `full` image filled with `seed --demo`?** A token needs an account, and `seed --demo` creates `demo-user` with the password `SCORPION_DEMO_PASSWORD` but no token (ADR-0046). So something must sign in and create a token before the examples run. The options are (a) a new CI job, (b) an extension of the `samples` job, and (c) a sample group whose own blocks start the image. | S5 | **Decided 2026-12-03: as recommended** (extend the `samples` job with instance groups; Python the same way, standard library only; ADR-0007 amendment in S5). **(b), extend the `samples` job, with an ADR-0007 amendment.** A new group kind "instance": its blocks run in an empty directory with two variables, `SCORPION_URL` and `TOKEN`. These are the only inputs a reader sets, and the page names both. The runner starts one shared instance before the first such group, in its own Compose project (`kb-samples-api`, no published Postgres port). It uses the published `full` image, `seed --demo` with a random password, and a sign-in as `demo-user` through the internal routes to create a token with the v1 read scopes. It runs `docker compose down --volumes` at the end. Cost: about 30 s (the install group's pull, start and first administrator took 27 s in the last run), with no new required check and no change to branch protection. (a) needs a third required check and its own setup for the same work. (c) puts operating instructions on API pages, which is the install page's job (one home per fact), and costs the start once per group. **Python:** the same way. `python` and `py` become file languages, a `sh` block runs `python3 <file>`, and the examples use the standard library only (`urllib.request`, `json`), so nothing is installed. The fixture's internal routes are no contract: a release that changes them fails the bump pull request, where it is fixed. |
| Q2 | **`starlight-openapi`: adopt it, and how is "the API reference matches the spec" checked?** | S5 | **Decided 2026-12-03: as recommended** (`starlight-openapi` after a spike, ADR-0008). **Adopt it, after a spike, with ADR-0008.** It is needed because the reference must be generated, never typed (CLAUDE.md, "Generated data"), and implementation.md names it. It renders `src/data/generated/openapi/full.json`, the `full` profile at the pinned release. `denbi` and `nfdi` have the same paths and `registry` a subset, so `full` covers every published image. **The match:** (1) the plugin reads the generated file at build time, and `pnpm sync --check` in CI already fails if that file differs from the export of the release in `scorpion.json`; (2) a new test fails if an operation of `full.json` has no page in the built site; (3) because the plugin may not show `x-permission`, a `<GeneratedTable>` of routes and permissions is built from the same file. **ADR-0008** is needed because generated pages are a new page kind: they are outside the docs collection, so they have no `pageType`, `since` or module badges, and Vale and the content checks do not see them. The ADR states that they are exempt and why. **The spike checks** the peer `@astrojs/markdown-satteri` next to the KB's remark and Mermaid setup, that nothing loads from a CDN, slugs without `operationId` or `tags`, Pagefind, and the base path. **If it fails:** a small `<OpenApiReference>` component over the same file, with no new dependency. |
| Q3 | **Where do the developer pages for the registries and resource policies go?** | S4 | **Decided 2026-12-03: as recommended** (module sections). **The module sections**, `modules/registry-organisations/developer/` and `modules/registry-services/developer/`. CLAUDE.md's home table puts "a module-specific task or explanation for one audience" there. How a registry or a resource policy works in general already has its home in `developer/module-authoring/registries` and `permissions` (K3), which link to the new pages. The public API guide stays in `developer/api/`, because "public API usage" is the developer guide's (same table). |
| Q4 | **Extend ADR-0007's rule to `modules/*/developer/`?** Today a code block there is not run. | S4 | **Decided 2026-12-03: as recommended** (tested; ADR-0007 amendment). **Yes, with the Q1 amendment:** every runnable block on a published page under `modules/*/developer/` is a sample, run in the Scorpion checkout like `developer/`. The `curl` block of `modules/public-api/user/call-the-api` becomes an instance sample too (allowed, not required, on other pages), so the existing example is tested. |
| Q5 | **The service fields and wizard steps are code (§0 fact 3). Where do they go?** | S2, S4 | **Decided 2026-12-03: as recommended.** **A developer how-to** in `modules/registry-services/developer/`: change the shipped fields and steps, rebuild, and what the validator refuses. **An administrator explanation** in `modules/registry-services/admin/`: what the service form asks in the published images (basics, provision, contact, and KPIs with `kpi.framework`) and that a change needs a custom image, linking to the developer page. Implementation.md's administrator bullet is amended to match. |
| Q6 | **`wizardExtensions` and `showIf`: K4 or K5a?** Implementation.md lists them under K5a, but they belong to `registry.services`. | S4 | **Decided 2026-12-03: K4.** **K4**, on the wizard-step page of `registry.services`. K5a's `kpi.framework` pages link to it. Implementation.md's K5a bullet changes to say so. |
| Q7 | **Add a content check for "every module router links to all its pages and journeys"?** This is a new check, which changes the KB's structure. | S1 | **Decided 2026-12-03: as recommended** (check in S1, ADR-0002 amendment). **Yes, with an amendment to ADR-0002** (module sections). K4's acceptance asks for it, and K5 and K6 will add many more module pages. The check reads the router's links. A failing fixture proves it. |
| Q8 | **The v1 spec declares no 429 response or `Retry-After` header** (§0 fact 11). Is this a Scorpion defect to report? | S5 | **Decided 2026-12-03: document 429 and `Retry-After` from the code, with a source comment; no Scorpion issue.** Recommended was: **Yes, a small issue** (draft text in the pull request). The KB's generated reference shows the spec as it is. The guide documents 429 and `Retry-After` from the code, with a source comment, until a release adds them to the spec. |
| Q9 | **The client-address defect (backlog, "Found in K3", not filed) reaches the token buckets.** The code keys the address buckets by `unknown` when no address is known (`rate-limit.ts` line 162, `authenticate.ts` line 87). So, read from the code: (1) every token call on the instance shares one `ip-token:default:unknown` bucket, ten times the `default` size; (2) **ten wrong-token calls from any client make every token call answer 429**, valid ones included, until the bucket refills at one attempt every 6 seconds. | S2, S5 | **Decided 2026-12-03: leave it out, as K3 did** (an MDX comment on the pages; if S5 confirms it, the paragraph is added to the drafted client-address issue, not filed). Recommended was: **Check it on a running instance in S5** (two tokens, one wrong, one right). If confirmed: add a paragraph to the issue text drafted in K3 S2 and S3. The pages leave out the per-address buckets, as K3 decided. Effect (2) is visible to every API user, though, so I recommend that the errors page say that a 429 can come from another client's wrong token until Scorpion fixes this. |
| Q10 | **Where do the API contract facts live?** `modules/public-api/user/call-the-api` (K3) holds the envelope, paging and the error table, which the developer guide also needs. | S5 | **Decided 2026-12-03: as recommended.** **`developer/api/` is their home** (the home table: "public API usage" is the developer guide's). The user how-to keeps its four steps and the short example, and links to the guide for the error table and paging. The table moves, it is not copied. |
| Q11 | **The J08 title.** The export's title is `find services in the catalogue (look ${look})`. | S1, S3 | **Decided 2026-12-03: keep "Find services in the catalogue"; no Scorpion issue.** Recommended was: **Keep "Find services in the catalogue"** (the spec's title without the look). The journey describes the default look and says the steps are the same in the other two. Report the unresolved template to Scorpion as part of a small issue on the docs export. This closes the backlog item "Journey titles". |

## 3. Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Scorpion releases during K4 (M14 is next) | Pages written against `v0.19.0` go stale | A release bump is its own pull request between sprints, as in K3. The samples job, the new instance groups and `pnpm sync --check` show what changed |
| `starlight-openapi` does not fit the KB's setup (a new peer, `@astrojs/markdown-satteri`; no `operationId` or `tags` in the spec) | No generated reference, or one that breaks the build or the base path | The spike comes first in S5, before any guide page. The fallback is an own component over the same file (Q2) |
| The instance fixture depends on internal routes to sign in and create a token | A release that changes them fails the samples job | It fails in the bump pull request, which is the place to fix it. The fixture lives in `scripts/` with a test, not on a page |
| The samples job grows (instance start, registry fixture modules with Testcontainers) | Slower pull requests (now about 9 minutes) | One shared instance. Groups can be run by name locally. Measure in S4 and S5, and split into a job of its own only if the job passes 20 minutes |
| The client-address defect (Q9) | Per-address limits and the failed-token bucket behave differently than the code intends | Verify in S5 and leave out what does not work, as K3 did. Extend the drafted issue |
| Journeys need two actors, mail and the three catalogue looks | Slow checking, wrong labels | `kb-k4-*` Compose projects with Mailpit and `seed --demo`, never `scorpion-dev`. Labels come from `messages.ts` at the tag. J08 is written for the default look |
| The generated reference includes K5a's KPI routes | Readers meet KPI routes with no guide page yet | The reference is the whole spec by design. The guide's overview says that writing measurements is documented with the KPI modules (K5a) |
| Module developer samples need the registry modules in the test harness | Heavier sample groups and a failing spike | The S4 spike comes before writing. If it fails, ask before choosing another way (the K3 S5 pattern) |

## 4. Acceptance of K4 and how it is checked

From implementation.md §5 "K4", with the definition of done in §3:

| Acceptance | How it is checked |
| --- | --- |
| Every module router links to all its pages and journeys | The router-link content check (Q7, S1) in `pnpm check`. If Q7 is declined, a checklist in the last pull request |
| The API reference matches the spec of the documented release | The reference is built from `src/data/generated/openapi/full.json`. `pnpm sync --check` ties that file to the export of the release in `scorpion.json`. A test fails if an operation of the spec has no page in the build (Q2, S5) |
| The `curl` examples run in CI against an instance from the released `full` image, filled with `seed --demo` | The instance groups of the `samples` job (Q1), green on the S5 pull requests. Python examples run the same way |
| J05 to J08 match their specs (definition of done 6) | `pnpm check` compares the `<Steps>` with `journey-steps.json` |
| No hand-typed permission id, setting key or env variable (definition of done 4) | `<Permission>` and `<Setting>` fail the build for an unknown id. The hand-typed key check covers `modules/*/admin/` (S1) |
| Every statement checked against `v0.19.0` (definition of done 3) | Live checks on `0.19.0-full` in `kb-k4-*` projects, and source comments to the code and READMEs at the tag |

## 5. Backlog items that name K4

| Item (`backlog.md`) | Where |
| --- | --- |
| "Journey titles" (J08 against its spec) | S1 and S3, as Q11 decides. Closed when J08 is published |
| "The hand-typed key check covers `admin/` only" | S1 |
| "Optional modules' reference pages" | S1 for `registry.organisations` and `registry.services`. `public-api` has its page. The KPI and parity modules follow in K5a and K6, so the item stays open for them |
| "The public API pages start small" | S2 (allowed origins and the description settings), S5 (`developer/api/` with tested samples and the reference). Closed by S5 |
| "Journey role data" (J05 and later) | S1 for J05 to J08. Stays open for K5a and K6 |

## 6. Scorpion issues drafted for this plan (not filed)

Decided 2026-12-03: none is filed now. Issues 1 and 2 are not filed at all (Q8, Q11); 3 waits for the check in S5 and joins the drafted client-address issue; 4 joins the documentation issue collected in K2 and K3. The texts are kept for reference.

1. **The v1 OpenAPI document declares no 429** (Q8). Every route under `/api/v1` is rate limited (`apps/server/src/pipeline/rate-limit.ts`) and answers `429` problem+json with `Retry-After`. ADR-0037 decision 4 exposes `Retry-After` to browsers "so a script can read a 401 or a 429". But no operation in `apps/web/src/generated/openapi-v1.json` (or `openapi/<profile>.json` of the docs export) lists a `429` response or the `Retry-After` header. A client generated from the document does not know the answer exists. Proposal: add `429` (problem+json, header `Retry-After`) to every v1 operation in `generateV1Document()`. This is additive, so `pnpm openapi:diff` accepts it.
2. **The docs export carries an unresolved journey title** (Q11). `journeys.json` of `v0.19.0` gives J08 the title `find services in the catalogue (look ${look})`. The spec builds its `describe` title from a template literal inside `for (const look of LOOKS)`, and the export reads the source text. Proposal: export the title without the parameter (or with the looks listed), or give the spec a constant title.
3. **Addition to the drafted client-address issue** (Q9, after the check on a running instance). "Token calls are affected too. With no client address, every bearer or API-key call of the instance is charged to the one address bucket `ip-token:default:unknown`, and every wrong token to `auth-failure:unknown`. Ten wrong-token calls from any client then make every token call answer 429, a valid one included, until the bucket refills (`apps/server/src/pipeline/authenticate.ts`, `FAILED_CREDENTIAL_LIMIT`)."
4. **Small documentation items** for the documentation issue collected in K2 and K3: the `public-api` README still says "Status: M8 sprint 1. No data route yet" and lists the profiles `registry` and `full` only. The `registry.organisations` and `registry.services` READMEs write the settings as `organisation.exposeContactPoint` and `service.allowPublic`, while the keys are `exposeContactPoint` and `allowPublic`.
