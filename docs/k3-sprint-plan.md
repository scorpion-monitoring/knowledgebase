# K3 sprint plan: core guides

Status: done, 2026-12-03 (pull requests #20 to #28). Written against Scorpion `v0.19.0` (`scorpion.json`). K2 is done (pull requests #11 to #19).

K3 is size L in [implementation.md](implementation.md) §5: everything an instance has regardless of profile, documented for all three audiences, with the first four journeys. It is too large for one reviewable unit, so it is split into five sprints. Each sprint is one to three pull requests. A sprint starts when the previous one is merged.

## 0. Where K3 starts

What K2 left that K3 builds on:

- **Generated data.** `pnpm sync` writes the v0.19.0 docs export to `src/data/generated/`: 10 environment variables, 10 CLI commands, 51 settings (29 of them core), 83 permissions (46 core), 50 events (32 core or kernel), 10 jobs (8 core), 33 registries, the profiles, the OpenAPI document of each profile, and the journeys with their step lists. `src/assets/screenshots/` holds the `docShot()` pictures of j01 to j10 and j12, light and dark. `<Permission>` already checks ids against the generated permissions.
- **Tested samples.** Every `ts`, `js`, `json` and `sh` block on a published developer page is a sample that CI runs against the pinned release (ADR-0007). Admin and user pages are not covered yet.
- **Start here and the developer guide's foundations** are published. The user and administrator guides have only their index pages.
- **Journeys J01 to J04** have specs in Scorpion (`apps/web/e2e/journeys/j01…j04-*.spec.ts`) with 11, 4, 7 and 7 steps, and screenshots: 2, 2, 2 and 1.

Facts checked for this plan that change the K3 text of implementation.md:

1. **The published images are not public.** `ghcr.io/scorpion-monitoring/scorpion:0.19.0-full` refused an anonymous pull (`unauthorized`, checked 2026-12-02); public since 2026-12-03. An install page that pulls the image works only for readers with access, and CI cannot test it without a token. See open question Q1.
2. **J01 to J04 need no `pnpm screenshots` fallback.** Every step that has a picture has one in the export. Implementation.md plans the fallback for "any other screen", but screenshots appear only in journeys (CLAUDE.md). See Q2.
3. **J03 is narrower than the KB catalogue says.** The spec is "set up your profile": display name, text and picture, with no linked identities. Linked identities become a user how-to. The KB title of J03 changes to match the spec (backlog, "Journey titles").

## 1. Sprints

| Sprint | Branches | Content | Size |
| --- | --- | --- | --- |
| S1 | `feature/k3-reference` | Generated reference pages and the tools the guides need: components for env variables, settings and commands; the "no hand-typed key" check; journey screenshot helper | S |
| S2 | `feature/k3-operate` (one or two pull requests) | Administrator guide, operate: deployment, install, configuration, proxy and base path, first administrator, worker mode, health and metrics, logs, secrets and rotation, migrations, upgrading | M |
| S3 | `feature/k3-administer` (two pull requests: accounts and access; instance and operations) | Administrator guide, administer | M |
| S4 | `feature/k3-user-journeys`, `feature/k3-user-how-to` | Journeys J01 to J04 and the core user how-tos | M |
| S5 | `feature/k3-developer-access`, `feature/k3-developer-ui-testing` | Developer guide: permissions and resource policies, settings schemas and vocabularies, UI contributions, `ui-kit`, testing | M |

The order follows dependencies. S1 gives every later page its components and checks. S2 gives S3 and S4 a running instance to check against and a page to link to for installation. S3 comes before S4 because journey J01 links to the administrator's approval page. S5 depends only on S1 and can run in parallel with S3 or S4 if a second writer joins.

### S1: reference and the tools for it

**Goal:** every reference table K3 needs exists, is generated, and is reachable from a component that refuses an unknown id. Nothing hand-typed.

- **Reference pages** (`pageType: reference`, all generated through `<GeneratedTable>` or a reference component):
  - `admin/reference/environment`: the environment variables (`env.json`), with required, secret and default.
  - `admin/reference/cli`: the commands (`cli.json`), with module, usage and flags.
  - `admin/reference/settings`: the settings of the seven core modules (`settings.json`), by module, with key, type, default and description.
  - `admin/reference/permissions`: the core permissions (`permissions.json`), by module, with scope and description.
  - `developer/reference/events`, `developer/reference/jobs`, `developer/reference/registries`: the core and kernel entries.
  - Each optional module's `reference.mdx` is K4 and later, but the components take a module filter so that those pages are one line each.
- **Components**, each with Vitest tests: `<EnvVar name>`, `<Setting module key>` and `<CliCommand name>` render the id as code, link to its row in the reference page, and fail the build for an unknown id, as `<Permission>` does. `<GeneratedTable>` gains filtering by module, stable anchors per row, and Markdown in descriptions (the export's descriptions contain backticks).
- **The acceptance check of K3**, "no page under `admin/` contains a hand-typed env variable or setting key": a content check that flags an inline code span under `admin/` that equals a generated env variable or a qualified setting key, outside a component. It needs one fixture that fails and a control that passes. Plain words that are also setting keys (`enabled`) are not flagged; the check targets what can be recognised without false alarms, and the sprint records the rule in CONTRIBUTING.md.
- **Journey screenshots:** a `<JourneyShot journey="j01" name="account-pending" alt="…">` helper over `screenshots.json` and `src/assets/screenshots/`, light and dark, that fails for a picture the export does not have. The journeys themselves are S4.
- **Q2** (decided 2026-12-02): the `pnpm screenshots` fallback moves to the backlog.
- **Housekeeping:** close the backlog items "Typed hook for `Permission`" (done in K2 by the generated data) and "Module `dependsOn`" (generated since K2).

**Acceptance:** the seven reference pages build from generated data; each new component has tests and fails the build for an unknown id; the "no hand-typed key" check has a failing fixture; `pnpm check`, `pnpm build` and `pnpm test` pass.

### S2: operate

**Goal:** an operator can install, configure, run and upgrade an instance using only the KB. Implementation.md's operate list, written against v0.19.0, with every env variable and setting through S1's components.

Pages under `admin/operate/` (how-to unless stated): deployment overview by profile (explanation; the published images `full`, `denbi`, `nfdi`, `core-only`, and `registry` without one); install with Docker Compose; configuration (env variables versus settings, explanation); reverse proxy, `ORIGIN` and `BASE_PATH`, the web server as public origin that proxies `/api` (ADR-0027); first administrator (`create-admin`, first-run token); worker mode; health, readiness and metrics; logs; secrets, `set-secret` and key rotation; migrations at start and `migrate`; upgrading between releases from the changelog's operator notes.

- **The install page is tested.** Its blocks are a sample group that CI's `samples` job runs in an empty directory (Q1 and Q4, decided 2026-12-02). The rule of ADR-0007 is extended to the install page, with an ADR amendment.
- Re-check against later releases: the per-session rate limit (0.15.0), the theme stylesheet route (0.15.0), the About page (0.14.0).

**Acceptance:** following the install page from scratch produces a running `full` instance with an administrator account, checked by CI or, if Q1 rules that out, by a documented run on a clean machine; no hand-typed env variable or setting key under `admin/` (S1's check).

### S3: administer

**Goal:** an administrator can run an instance day to day. Two pull requests:

1. **Accounts and access** (`admin/administer/`): approving and rejecting registrations (the role is chosen on approval); roles and permissions, default roles; ending sessions; sign-in methods (local accounts, OIDC providers, their secrets with `set-secret`); credential rules and sign-in throttling (0.6.0, 0.15.0).
2. **Instance and operations**: instance settings and the rate-limit buckets; branding, legal texts and theme colours (0.15.0); vocabularies; email transport (SMTP, webhook mirror) and the delivery status; the audit log, its retention and CSV export; job runs and the system routes in `core.audit`.

Every page is checked against a running v0.19.0 instance, started as in S2 or with `pnpm dev` and `scorpion seed --demo`. UI labels are taken from the screens and the modules' `messages.ts`.

**Acceptance:** each item of implementation.md's administer list has a page; every setting is shown through `<Setting>`; the `core.*` modules are linked from their reference rows.

**Decided in S3** (pull request 1, `feature/k3-administer-access`, 2026-12-03):

- **Pages:** `admin/administer/` has roles and permissions (explanation), approve or reject registrations, give roles and change their permissions, end sessions, choose how people sign in (OIDC providers, password accounts), passwords, sign-in throttling and sessions (explanation), and change the sign-in rules. `since` is `v0.7.0` for the how-tos, the first release with the administration screens they describe, and the release of the behaviour for the explanations (`v0.4.0`, `v0.6.0`).
- **The client-address defect:** the pages leave out every per-address behaviour, each with an MDX comment, as S2 did for `TRUSTED_PROXIES`. S3 found that the sign-in throttle is affected too: only the per-account counter works (`loginThrottle.freeAttempts` has no effect; the first block came after the 21st failure). The issue text of S2 gains that paragraph; not filed.
- **Approving with Reviewer alone** leaves an account that cannot use the application. Documented as a pitfall, no Scorpion issue.
- **Pull request 2** (`feature/k3-administer-instance`): change settings in the browser, rate limits (explanation), branding with legal texts and theme colours, vocabularies, send mail through a relay, check mail delivery, the audit trail (explanation), read the audit trail, and job runs and the event outbox. The rate-limit and audit pages leave out the per-address buckets and the client address of an entry (the client-address decision above). The webhook mirror is left out because nothing sends through it in `v0.19.0`; the double message when a declared vocabulary term is removed is described by its outcome only. Neither gets a Scorpion issue (decided 2026-12-03).
- **Checked live** on `0.19.0-full` in the Compose project `kb-k3-administer` (web on port 3310, Mailpit on 8325), seeded with `seed --demo`, driven with Playwright. The image is kept after the sprint, as the user asked.

### S4: user journeys and how-tos

**Goal:** a user of any profile can register, sign in, set up their profile and work with tokens using only the KB.

1. **Journeys J01 to J04** (`user/journeys/`): `<Steps>` identical to the exported step lists (checked by `pnpm check`), the exported screenshots through `<JourneyShot>`, actors, preconditions, result, and what can go wrong. `journeys.ts` gets the spec titles where they differ (J03), and the roles the journeys need (backlog item "Journey role data").
2. **User how-tos** (`user/how-to/`): profile and avatar, linked identities, own sessions ("sign out everywhere"), notifications inbox and preferences, theme and language, the dashboard (arranging widgets, edit mode, reset, export and import from 0.18.0), the About page (link to Start here, not a copy).

**Acceptance:** J01 to J04 match their specs (`pnpm check`); the journey step check runs for published journeys; screenshots in light and dark with alt text that says what to notice.

**Decided in S4** (pull request 1, `feature/k3-user-journeys`, 2026-12-03):

- **Journeys J01 to J04** are published (`since: v0.7.0`, the release of the account screens; `<Since>` on the parts that came later: the registration request mail for a provider sign-in, 0.16.1; the picture beside the name, 0.16.0; the permission tree, 0.15.0). Each step's first line is the exported title; a step done by the administrator says so in its first sentence. `journeys.ts` has the J03 spec title ("Set up your profile", Q3) and the roles each journey needs (J01 and J02 Admin, J03 and J04 User); J02's actors are the new user and the administrator who approves between steps 2 and 3.
- **The OIDC waiting page** says "The password is right" after a provider sign-in. J02 names the page by its heading only; no Scorpion issue (backlog).
- **J04 and the public API:** no public API page was published, so S4 publishes a minimal `public-api` section: the router, the user how-to "Call the public API with a token" and the generated reference (settings only). K4 builds on it (backlog, "The public API pages start small").
- **Admin back-links:** `admin/administer/registrations` links to J01 and J02, `admin/administer/sign-in-methods` to J02.
- **Checked live** on `0.19.0-full` in the Compose project `kb-k3-user` (web on 3320 with host networking, Mailpit on 8335), seeded with `seed --demo`, driven with Playwright. J02 used Scorpion's own stub provider (`packages/testing/src/oidc-provider.ts`, copied with a fixed port, run from the same image as `kb-k3-user-oidc` on 3329), which has no sign-in page: the journey describes the provider's side only in general terms.
- **Found while previewing:** the profile matrix made `start/profiles` and the routers scroll sideways at 375 px; fixed in `kb.css`.

**Decided in S4** (pull request 2, `feature/k3-user-how-to`, 2026-12-03):

- **Seven user how-tos** in `user/how-to/`, in this order in `userHowTo`: connect a sign-in provider (`since: v0.7.0`, the mailed link `<Since v0.6.0>`), see and end your sessions, read your inbox, choose which messages reach you, change the theme and the language (all `since: v0.7.0`), arrange your dashboard (`since: v0.13.0`, export and import `<Since v0.18.0>`) and find out what your instance runs (`since: v0.14.0`, a short page that links to `start/which-modules`). `user/index` introduces the guide and links the journeys and how-tos in three groups; J02 and J03 link to the new pages.
- **No profile how-to:** display name, text and picture stay in J03 (asked and decided: J03 is the home).
- **Linked identities:** the page describes connecting from the profile and through the mailed link after a provider sign-in with an existing address. v0.19.0 has no list of connected providers and no disconnect; the page leaves them out (decided: leave the limits out, no Scorpion issue; backlog).
- **Notification settings:** five categories show their key as the heading and `onboarding` appears without a sender; the page describes the boxes by their sentence and leaves `onboarding` out (decided: describe, no Scorpion issue; backlog).
- **Checked live** on the same `kb-k3-user` stack, with `recentAuthSeconds` lowered to 30 to see the identity check: connecting a provider both ways (stub provider "Example University"), ending one session, **Sign out here** and **Sign out everywhere** across three browsers, the bell and the inbox (mark read, delete, mark all read), notification switches kept after a reload, theme and language, the dashboard's edit mode, add, move, resize, keyboard drag, remove, reset, export and import, and the About page as a User. Every page was previewed in light and dark at 1280 and 375 px with no sideways scroll.

### S5: developer guide, core topics

**Goal:** a module author can protect, configure and present a module. Pages under `developer/` (explanations and how-tos), every code block a tested sample (ADR-0007):

- permissions, scoped permissions and resource policies (ADR-0014, ADR-0034), with a resource-policy example;
- settings schemas, `ctx.settings`, secrets, and contributing vocabularies;
- UI contributions: `ui.routes`, `ui.nav`, `ui.widget` and the dashboard grid (ADR-0027, ADR-0042);
- the `ui-kit` components;
- testing: Testcontainers, the factories of `@scorpion/testing`, defect regression tests, and the `manifestImporters` rule for test harnesses.

UI samples need the web app's test setup. The sprint checks first whether a module's Svelte page can be tested from a sample group without starting the browser suite. If not, it records the gap and asks before using another way.

**Acceptance:** every developer topic of K3 has a page; every code block runs in CI.

**Decided in S5** (pull request 1, `feature/k3-developer-access`, 2026-12-03):

- **Four how-tos** in `developer/module-authoring/`, after Registries: protect a module with permissions and a resource policy (`since: v0.4.0`, tokens and `impliedBy` `<Since v0.15.0>`), give a module settings (`since: v0.4.0`, `settings.check` `<Since v0.19.0>`), read a secret and contribute a vocabulary (both `since: v0.4.0`). `architecture/deny-by-default` stays the explanation; the permissions page links to it. User preferences get no page of their own: the settings page points to the `core.settings` README.
- **Each page has its own module and sample group:** `howto.boards` (`howto-permissions`: the real `core.authz`, a scoped permission, the owner's resource policy, Admin, 403 before 404, a token with an implied scope; 6 tests), `howto.reminders` (`howto-settings`: defaults, a save as Admin, the 422 at the field, the stale version, the form's `.meta`; 5 tests), `howto.signing` (`howto-secrets`: no key, a stored and a replaced key, the encrypted row; 3 tests), `howto.rooms` (`howto-vocabularies`: labels by language, an unknown key, a term in use kept, an unused one deleted, a declared one deactivated; 4 tests). Tests that need `core.settings` give it a key with `createSettingsModule` and `makeSecretsKey`.
- **Asked and decided before writing (2026-12-03):** UI samples render a module's Svelte page and widget on the server in `@scorpion/web`'s Vitest project with `ShellHarness`, Scorpion's own pattern (no browser, no container; clicks and effects are not covered); the samples may start Testcontainers for S5 under `COMPOSE_PROJECT_NAME=kb-k3-dev`; the testing page is a how-to under Module authoring, with no new sidebar section.
- **Found:** Scorpion documents that write `ctx.authz.require`, a stale manifest table in the kernel README, no public type for a policy's request, and the `dev-run` group's port clash with a developer's own stack (backlog, "Found in K3"). No defect.

**Decided in S5** (pull request 2, `feature/k3-developer-ui-testing`, 2026-12-03):

- **The UI-testing check came first and passed.** A spike in a `v0.19.0` worktree rendered a module's page and widget on the server inside `apps/web/src/test/ShellHarness.svelte`, loaded by path in `@scorpion/web`'s Vitest project, with no browser and no container. Asked and decided before writing (see pull request 1's block): the UI sample uses that pattern. Clicks and effects stay with Scorpion's Playwright specs, and the page says so.
- **Two explanations** in `developer/architecture/`, after Jobs: the web shell (`since: v0.7.0`; the two halves, `GET /ui/navigation`, the generated `ui.ts`, a sequence diagram; the dashboard `<Since v0.13.0>`) and the ui-kit components (`since: v0.7.0`; the exports of `packages/ui-kit/src/index.ts` grouped by use, with no props named; no code blocks).
- **Two how-tos** in `developer/module-authoring/`: add a page, a link and a dashboard widget (after Vocabularies; `since: v0.7.0`, dashboard tiles `<Since v0.13.0>`), and test a module (last; `since: v0.1.0`). `declare-dependencies` and `build-a-module` keep stating the `manifestImporters` rule and link to nothing new; the testing page is the one that explains it.
- **Sample groups:** `howto-ui` (`howto.panel`: the server half with the real `core.authz`, `core.settings` and `core.ui-shell`, both halves agreeing, what a User and a visitor see, the default dashboard, a grid that stops the start, 3 tests; the browser half rendered on the server, 4 tests, plus Scorpion's catalogue check over every module's Svelte files, 168 tests) and `howto-testing` (`howto.lists`: a harness with `startPostgres` and a database per kernel, the result, both refusals and the rollback, a `defect-01` regression test, 5 tests; then the harness added to `manifestImporters` and ESLint passing).
- **Found:** the `core.ui-shell` README names only the `header` and `dashboard` slots (the layout also draws `page-end`), the `@scorpion/testing` README is stale, ADR-0027 writes `ctx.authz.can()`, and ADR-0042 places the grid in `core.ui-shell` (backlog, "Found in K3"). No defect.
- **K3 is done.** Its acceptance in `implementation.md` holds; what is left is in `backlog.md` (see "Found in K3" and "Later").

## 2. Open questions

| # | Question | Needed by | Recommendation |
| --- | --- | --- | --- |
| Q1 | The images on ghcr.io are private. Should Scorpion make the package public, or should the install page build the image from a checkout (`pnpm build --profile full`), or document the registry login? | S2 | **Decided 2026-12-02: Scorpion makes the package public.** Re-checked the same day with an empty Docker configuration: an anonymous pull of `0.19.0-full` still fails (`unauthorized`). The install page pulls `ghcr.io/scorpion-monitoring/scorpion:0.19.0-full`. **Done 2026-12-03:** the package is public, an anonymous pull works, and the `samples` job of the S2 pull request passes (14 of 14 groups). Issue text for Scorpion is in the S2 pull request. |
| Q2 | `pnpm screenshots` (the KB-run fallback) is not needed for J01 to J04. Build it in K3 anyway, or move it to the backlog until a journey lacks a picture? | S1 | **Decided 2026-12-02: backlog.** `pnpm screenshots` keeps printing that it is not available and points at the backlog item. |
| Q3 | The J03 title: follow the spec ("Set up your profile") and move linked identities to a how-to? | S4 | **Decided 2026-12-03 (S4): yes.** The journey mirrors the spec (ADR-0004); linked identities are a user how-to (S4, pull request 2). |
| Q4 | Extend tested samples (ADR-0007) to `admin/operate/`? | S2 | **Decided 2026-12-02: the install page only.** Every runnable block on `admin/operate/install` is a sample that CI's `samples` job runs in an empty directory; the other operate pages are checked by hand against a running `v0.19.0` instance. ADR-0007 has an amendment. |

## 3. Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Scorpion releases during K3 | Pages written against v0.19.0 go stale | A release bump is its own pull request between sprints, as in K2; the samples job and `pnpm sync --check` show what changed |
| Admin screens need a running instance with data | Slow checking, guessed labels | `pnpm dev` with `scorpion seed --demo` in a separate Compose project (the K2 lesson: never attach to a developer's own `scorpion-dev` stack); labels from `messages.ts` at the tag |
| The private images (Q1) | The install acceptance cannot be checked by CI | Q1 decided before S2 starts |
| UI samples are hard to run headless (S5) | Developer UI pages without tested code | Checked at the start of S5, with a decision before writing. **Settled 2026-12-03:** rendered on the server with `ShellHarness` |
