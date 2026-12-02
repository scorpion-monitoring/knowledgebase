# Backlog

Work that is outside the current milestone. Move an item into a milestone in `implementation.md` before starting it.

## Scorpion requests

Filed in `scorpion-monitoring/scorpion` on 2026-10-30. All five are closed and shipped in Scorpion `v0.14.0` (checked at the `v0.19.0` bump, 2026-12-02). The fallbacks in `implementation.md` §7 are no longer needed.

| # | Request | Issue | Status |
|---|---|---|---|
| R1 | `scorpion docs:export` and `docs-export.zip` | [#132](https://github.com/scorpion-monitoring/scorpion/issues/132) | shipped in `v0.14.0` (ADR-0047) |
| R2 | Journey specs named `jNN-<slug>.spec.ts` with one `test.step` per step | [#133](https://github.com/scorpion-monitoring/scorpion/issues/133) | shipped in `v0.14.0` (j01 to j10, j12) |
| R3 | `docShot()` helper for light and dark screenshots | [#134](https://github.com/scorpion-monitoring/scorpion/issues/134) | shipped in `v0.14.0` |
| R4 | `scorpion seed --demo` | [#135](https://github.com/scorpion-monitoring/scorpion/issues/135) | shipped in `v0.14.0` (ADR-0046) |
| R5 | Show the instance profile and modules in the UI | [#136](https://github.com/scorpion-monitoring/scorpion/issues/136) | shipped in `v0.14.0` as the About page (ADR-0045) |

## Later

- **Logo.** The Scorpion repository has no SVG logo, so the KB uses Starlight's default favicon and no logo. Since `v0.15.0` it has PNG logos (`apps/web/src/lib/assets/scorpion-light.png`, `scorpion-dark.png`, `scorpion-favicon.png`). Decide whether the KB uses the PNGs or waits for an SVG.
- **British English spelling check.** K0 has no spelling check. Add a Vale spelling rule with a British dictionary and an accept list built from `terms.ts`.
- **`User` role name under `terminology/`.** The Terminology Vale style flags `Admin` and `Reviewer` but not `User`, because the capitalised word is too common. Revisit with a smarter rule.
- **Journey role data.** `roles` in `journeys.ts` lists only roles the journey names (Admin, Reviewer). Complete it in K3 when the journeys are checked against the specs.
- **`pnpm screenshots`, the KB-run screenshot fallback** (moved here by K3, question Q2, 2026-12-02). Every journey picture J01 to J04 needs is in the docs export, so the fallback is not built. Build it when a journey needs a screen that Scorpion's journey specs do not capture: start the released image of a profile in its own Compose project (never `scorpion-dev`), `scorpion create-admin`, `scorpion seed --demo`, and capture light and dark at a fixed viewport. Until then the command prints that it is not available.
- **Sitemap and canonical URLs** use `KB_SITE`; revisit when a custom domain is added.
- **Astro `markdown.processor` and Playwright in builds.** Mermaid rendering needs Chromium at build time, so every build host must run `playwright install chromium`. Consider a pre-rendered cache if build time grows.

## Found in K1

- **MDX source comments and markdownlint.** `{/* source: … */}` triggers MD037 (spaces inside emphasis markers). K1 writes `{/*source: … */}` without the space; the content check accepts both. Decide on one form and update `CLAUDE.md`.
- **Reference titles with a flagged word.** The `Terminology` Vale style rejects "Scorpion", so the title of the de.NBI KPI paper (Feser et al. 2026) is shortened with "[…]" in the references. Consider a scope that ignores reference lists.
- **ISO 9000:2026.** Pages cite the 2015 clause numbers (3.11.2 to 3.11.4), checked in a public copy. Check the 2026 numbering in a licensed copy and update.
- **Weak or unverified sources.** `trend`, `volatility`, `cumulative-value` (glossary-level only), `service-provider` and `consortium` (no primary source), the service level statement on `target` (no source), and the OECD glossary 2nd edition (403 to bots). Replace when better sources are found.
- **NIST SP 800-63-4** supersedes 800-63-3 (cited on `authentication`, `single-sign-on`). Decide whether to cite both.
- **Scorpion observations.** README for `kpi.analytics` says a constant series scores exactly 0; the code returns "n/a" for a constant series of zeros. "Category" has three meanings; "KPI" and "indicator" are mixed on screens. Consider raising these in the Scorpion repository. Re-checked at `v0.19.0`: all three still hold (the README line and `service/calc/mape.ts` are unchanged), so none is resolved.

## Closed

- **Module `dependsOn` for unreleased modules** (closed in K3 S1). Released modules take theirs from the export since K2. The planned ones stay hand-maintained in the header of `src/data/modules.ts` until Scorpion releases them, which that header already says.
- **Typed hook for `Permission`** (closed in K3 S1). `<Permission>` checks ids against `src/data/generated/permissions.json` since K2 and links to the row on its reference page since K3.

## Found in K2

- **`bibliometrics` documents differ on publications OpenAlex does not know** (for K6). The code at `v0.19.0` (`modules/bibliometrics/service/kpi-write.ts`) and the changelog (4eb438b) agree: such a publication is left out of the citations total, and nothing is written only when no publication is found (`not-countable`). Two Scorpion documents are stale: `docs/implementation.md` M16 ("the citations only when every publication of the service was found"; it also still says "weekly refresh", now monthly) and one README sentence ("only when every publication has a count from this refresh"). K6 follows the code. Issue text for Scorpion drafted at the `v0.19.0` bump; not filed yet.
- **Router pages of newly released modules.** `kpi.impact`, `matomo` and `bibliometrics` are released, but their router pages stay `draft: true` until K5b and K6 fill them.
- **Journey titles.** The KB titles of J03 ("Set up your profile and link identities") and J08 differ from the spec titles in the export ("set up your profile"; "find services in the catalogue (look …)"). Check in K3 and K4 when the journeys are written against their steps.
- **Scorpion's README is stale.** At `v0.19.0` its status line still says "milestone **M5** (the web app) is under way", and its profile table lists only `full`, `core-only` and `registry` (`denbi` and `nfdi` appear only in the text below it). The KB takes profiles from the docs export and `docs/architecture.md`, not from the README. Worth a small Scorpion issue.
- **Resolved in K2:** the landing page card "Which modules does my instance have?" now links to `start/which-modules`.
- **Scorpion defect: `pnpm dev` does not point mail at Mailpit** (`v0.19.0`). `scripts/dev.ts` spawns `scorpion seed-dev-mail` with the shell's environment only, so without `DATABASE_URL` in the shell it fails ("Invalid configuration") and `pnpm dev` prints "Could not point the mail settings at Mailpit". The README says `pnpm dev` points mail at Mailpit. `developer/get-started/dev-environment` documents the workaround (`node --env-file=.env apps/server/src/cli.ts seed-dev-mail`, a tested sample); remove it when Scorpion fixes this. Issue text drafted in K2; not filed yet.
- **One Compose project for every Scorpion checkout.** `docker-compose.dev.yml` sets `name: scorpion-dev`, so two checkouts share containers and the database volume. The dev-environment page warns about it. Local runs of `pnpm samples` that start `pnpm dev` set `COMPOSE_PROJECT_NAME` to keep away from a developer's own stack.
- **Scorpion's `docs/architecture.md` differs from the code in three details** (`v0.19.0`, "Inside a module"): it says services emit domain events "after commit" (the code and ADR-0003 emit inside the transaction; delivery is after the commit); it names the route layer `routes/` (released modules use `routes.ts` and `routes-v1.ts`; Scorpion's `CLAUDE.md` module rule 4 says `ui/` → `routes/` → `service/` → `db/` too); and it writes `ctx.authz.require` (services call the public service of `core.authz`, as ADR-0014 decides). The architecture pages of the KB follow the code and the ADRs and say where the names differ. Worth one small Scorpion issue.
- **MDX source comments and emphasis, again.** markdownlint reads `{/*…*/}` as emphasis, so a page that has source comments cannot use `_italics_` (MD049) and a comment cannot contain ` * ` (MD037, for example a cron expression). K2 pages avoid both. This adds to the K1 item above; a remark plugin that strips MDX comments before linting, or a custom markdownlint rule, would end it.
- **Job schedules do not run when they are created.** The kernel README at `v0.19.0` says "A new schedule also runs once right after it is created"; a job with schedule `15 2 * * *` did not run within 100 s of `startWorkers()` with a cron pass every second. The KB's Jobs page no longer repeats the sentence and says nothing about a first run (decided 2026-12-02: remove, no Scorpion issue). The tutorial starts its job with `ctx.jobs.enqueue`.
- **The tutorial and how-to examples were generated into their pages.** `developer/module-authoring/*` was written from modules tested in a v0.19.0 worktree (`tutorial.notices` and the `howto.*` modules). Every code block is a sample, so CI runs all of them. When a release changes the kernel API, the samples job fails the bump pull request; fix the example in a worktree and update the page from it.

## Found in K3

- **The links validator does not see generated row anchors.** `starlight-links-validator` reads anchors from the MDX source, so a Markdown link to a row of a reference page (`/admin/reference/cli/#docs-export`) fails the build, and the links that `<EnvVar>`, `<Setting>`, `<CliCommand>` and `<Permission>` render are not checked by it at all. K3 links to rows only through those components, and `tests/scripts/reference.test.ts` checks that every entry is a row on its page. Revisit if the validator learns to read built HTML.
- **`env.json` defaults are parsed values** (Scorpion `v0.19.0`). The export gives the value the kernel's Zod schema yields for an unset variable, so the JSON type of `default` can differ from `type`: `PORT` is `string` with default `3000` (a number), `TRUSTED_PROXIES` is `string` with default `[]`. `ORIGIN` has no default in the export, and its description gives the computed one. The environment page shows the values as given. The export and the code agree, so this is not a defect, but the raw default (`"3000"`, empty) would read better. Issue text for Scorpion drafted in K3 S1; not filed.
- **Settings without a description** (Scorpion `v0.19.0`): `core.audit.csvMaxRows`, `core.audit.jobRunRetentionDays`, `core.settings.branding` (and `bibliometrics.kpi`, `kpi.analytics.volatility`). Their reference rows show only the title. Worth adding to the issue above.
- **The hand-typed key check covers `admin/` only**, as K3's acceptance says. Extend it to `modules/*/admin/` when K4 writes the first module administrator page.
- **Optional modules' reference pages.** `<Setting>`, `<Permission>` and the developer-reference rows of an optional module link nowhere until that module's `reference.mdx` exists (K4 and later). The components render the id unlinked until then; `reference.test.ts` starts checking a module's rows as soon as its page exists.
- **Wide reference rows use cards.** Starlight's content column is about 45rem wide, too narrow for settings, events, jobs, registries, commands and environment variables as table columns. `<GeneratedTable>` shows those as cards (labelled lines per row) and permissions as a table; every table becomes cards at phone width.
