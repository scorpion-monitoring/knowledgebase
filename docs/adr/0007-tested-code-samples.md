# 0007. Developer-guide code samples are page fences run against the pinned release

Date: 2026-12-02

Status: accepted

## Context

K2's acceptance requires that every code sample in the developer guide runs against the Scorpion release in `scorpion.json`, checked by CI. Samples live on pages that readers copy from, and a tutorial builds files step by step. Two designs were considered:

- **File include.** Samples are real files in the KB repository (for example `samples/<group>/…`), and pages show them, or regions of them, through a component. The files are easy to run, but the page no longer shows what the reader types at each step, and a region that no page shows is still run.
- **Fence attribute.** The code block on the page is the sample. An attribute in its meta (`sample="<group>"`) marks it, `title="<path>"` says which file of the Scorpion checkout it is, and `sh` blocks are the commands. What the reader sees is exactly what CI runs.

## Decision

Fence attributes. On a published page under `src/content/docs/developer/`:

- A block in `ts`, `tsx`, `js`, `mjs`, `json`, `jsonc` or `svelte` with `sample="<group>" title="<path>"` writes that file in the Scorpion checkout; a later block with the same path replaces it.
- A block in `sh`, `bash` or `shell` with `sample="<group>"` runs its lines with `bash -euo pipefail` in the checkout root. `background` starts it without waiting, and `waitFor="<url>"` waits until the URL answers; background commands are stopped when the group ends.
- A group belongs to one page, runs its steps in page order, and must run at least one foreground command. Before and after each group the checkout is reset (tracked files restored, created paths removed).
- Every block in those languages on a developer page must be a sample. Other languages (`text`, `sql`, `mermaid`) are output or diagrams and are not run. `pnpm check` enforces this; drafts are skipped.
- `pnpm samples --scorpion <dir>` runs the groups and refuses a checkout that is not at the tag in `scorpion.json`. CI's `samples` job checks out that tag of `scorpion-monitoring/scorpion`, installs it and runs every group, with Docker available for Testcontainers.

## Consequences

- No new directory in the repository: samples stay in the pages. The repository gains `scripts/samples.ts`, `scripts/lib/samples.ts`, a CI job and three rule fixtures (`broken-sample`, `working-sample`, `unsampled-code`).
- Examples must be complete files or commands, which matches the developer page template ("Example (complete, runnable)"). A fragment that cannot run on its own is written as prose or as part of a complete file.
- Commands on pages must work unattended in CI: no prompts and no placeholders a reader has to fill in.
- A Scorpion release bump runs every sample against the new release, so a changed kernel API fails the bump pull request.

## Amendment 2026-12-02: the install page (K3 S2)

K3's acceptance requires that following the install page from scratch produces a running `full` instance with an administrator account. The K3 sprint plan asked whether the rule above should cover `admin/operate/` (question Q4). Decided 2026-12-02: **the install page only.**

- Every block in a runnable language on `admin/operate/install` must be a sample, as on a developer page. The list of such administrator pages is `ADMIN_SAMPLE_PAGES` in `scripts/lib/samples.ts`. Other pages under `admin/` may carry samples but need not; their commands are checked by hand against a running instance of the pinned release.
- An administrator group runs in a **new empty directory**, not in the Scorpion checkout, because an operator follows the page on a machine without one. The directory is removed when the group ends. A file sample's `title` is a path in that directory.
- `yaml` and `yml` are file languages too, so a Compose file is a sample.
- A `sh` block with `cleanup` runs when the group ends, after the other steps and also after a failure (for example `docker compose down --volumes`). It does not count as the command that tests the group. A failing cleanup fails a group that passed.
- The rule fixture `unsampled-admin-code` fails `pnpm check` for an install page with a command that is not a sample.

The install page pulls the published image. Scorpion's packages on ghcr.io are private at `v0.19.0` (question Q1, decided 2026-12-02: Scorpion makes the package public), so the install group fails in CI until they are public.

## Amendment 2026-12-04: the module developer pages (K4 S4)

K4 writes the first developer pages inside module sections (`modules/registry-organisations/developer/` and `modules/registry-services/developer/`, K4 question Q3). They show module authors how to contribute to a module's registries, so a code block there is copied and run like one in the developer guide. The K4 sprint plan asked whether the rule above should cover them (question Q4). Decided 2026-12-03: **yes.**

- Every block in a runnable language on a published page under `modules/<m>/developer/` must be a sample, as on a page under `developer/`. `isDeveloperPage()` in `scripts/lib/samples.ts` names both; `requiresSamples()` and `workdirOf()` use it.
- A group of such a page runs in the Scorpion checkout, like a group of the developer guide. A fixture module of a module developer page composes the real registry module and the core modules it depends on, and runs its tests with Testcontainers.
- Explanations in a module section need no runnable example, but every `ts`, `js`, `json` or `sh` block they have is a sample.
- The rule fixture `unsampled-module-code` fails `pnpm check` for a module developer page with a block that is not a sample.

Instance samples (a `curl` or Python block run against a started instance, question Q1) are the next amendment.

## Amendment 2026-12-04: instance groups and Python (K4 S5)

K4's acceptance requires that the `curl` examples of the public API run in CI against an instance from the released `full` image, filled with `seed --demo`. A token needs an account, and `seed --demo` creates `demo-user` but no token (Scorpion ADR-0046), so something must sign in and create a token before the examples run. The K4 sprint plan decided (question Q1, 2026-12-03) to extend the `samples` job with a new group kind, and to run Python examples the same way.

- **A new group kind, "instance".** Its blocks run in a new empty directory with two variables, `SCORPION_URL` (the address of the instance, without `/api/v1`) and `TOKEN`. These are the only inputs a reader sets. A page names both in its prose (for example `export SCORPION_URL=https://scorpion.example.org`), never in a block, because a block that set them would replace the instance's.
- **The marker is a fence attribute, `instance`, on every block of the group** (`sample="api-services" instance`). A naming rule would hide the kind in a convention that the page does not show, and page frontmatter would need a new schema field and could not hold an instance group next to a checkout group. The attribute sits with `background` and `cleanup`, where a writer looks, and works on any page. A group whose blocks do not all carry it is refused. `workdirOf(slug, instance)` in `scripts/lib/samples.ts` returns `instance` for such a block on any page. `isDeveloperPage()` and `requiresSamples()` are unchanged: they decide where every runnable block must be a sample, not where an instance group may be.
- **Instance groups on any page.** The `curl` block of `modules/public-api/user/call-the-api`, a user how-to and not a developer page, is an instance sample. The content check and the runner treat an instance group on any published page in the same way: it is collected, checked by the same rules (a group belongs to one page, runs at least one command, and so on) and run. On a page outside `developer/`, `modules/<m>/developer/` and `admin/`, a sample that is not an instance group is refused, because there is no other place for it to run.
- **One shared instance, started by the runner** (`scripts/lib/instance.ts`), before the first instance group:
  - in the Compose project `kb-samples-api`, from the published `full` image of the pinned release;
  - started the way the install page starts it: the fixture reads the Compose file and the command line of the server's CLI from the install page's sample group, publishes the web server on a free loopback port chosen at run time instead of the page's fixed port, and publishes no other port (no Postgres, no mail), so it can run next to a developer's own stack;
  - filled with `scorpion seed --demo` and a random `SCORPION_DEMO_PASSWORD` given through the environment, not the command line;
  - signed in as `demo-user` through the internal routes (`POST /api/internal/auth/login`, then `POST /api/internal/tokens` with the session cookie and the CSRF header), with a token of every `*.v1.read` permission of the generated permissions;
  - removed with `docker compose down --volumes` when the run ends, also after a failure, and on `SIGINT` or `SIGTERM`.
  If the instance does not start, every instance group fails with the reason and the other groups still run.
- **The internal routes are no contract.** Scorpion may change its sign-in and token routes in any release. A release that changes them fails the samples job of the pull request that moves `scorpion.json` to it, which is where the fixture is fixed. The fixture has a Vitest test against a stand-in server (`tests/scripts/instance.test.ts`), not a page.
- **Python.** `python` and `py` are file languages, so every such block on a developer page must be a sample with `title="<file>"`, and a `sh` block runs `python3 <file>`. Examples use the standard library only (`urllib.request`, `json`), so nothing is installed.
- **Output is shown, not compared.** The runner fails a group on a non-zero exit status. A `curl` example uses `--fail-with-body` so that a refused call fails it. The output shown in a `text` block is copied from a run of the sample.
- The rule fixture `unsampled-api-code` fails `pnpm check` for a developer page with a Python block that is not a sample.

The start costs about 30 seconds once per run (the release's image is pulled the first time).

## Amendment 2026-12-04: a write token (K5a S1)

J11 and the API write path of K5a write measurements through `POST /api/v1/measurements`. The instance fixture's token has the v1 read scopes only. The K5a sprint plan decided (question Q1, 2026-12-04) that the same fixture makes a second token for `demo-user`, and S1 proved it on a `v0.20.0-full` instance.

- **A second token, `WRITE_TOKEN`.** After the read token, the fixture creates a token named `kb-samples-write` in the same session, with every `*.v1.write` permission of the generated permissions and the `*.v1.read` permission of the same module (`v1WriteScopes()` in `scripts/lib/instance.ts`). In `v0.20.0` that is `kpi.ingestion.v1.write` and `kpi.ingestion.v1.read`, so a sample can read back what it wrote. The scopes come from the export, like the read scopes, never typed by hand.
- **A group asks for it with a fence attribute, `write`, on every block, next to `instance`** (`sample="api-write" instance write`). Its commands get `WRITE_TOKEN` in addition to `SCORPION_URL` and `TOKEN`; a group without it never sees the variable. `write` without `instance`, and a group whose blocks do not all carry it, are refused, like a group that mixes `instance`. The alternative, a variable that is always set, is simpler but gives every read example a token that can change the demo data the other examples read, and a page would not show which examples write. `INSTANCE_VARIABLES` keeps the two variables every instance group gets; `WRITE_VARIABLE` names the third.
- **Who may write is still checked at every call.** The token's scopes are intersected with what `demo-user` holds (the role `user` holds `kpi.ingestion.v1.write`), and Scorpion then asks whether the account is Admin or an approved member of the service's provider. `seed --demo` makes `demo-user` an approved member of one provider. A sample takes the provider from `GET /api/v1/providers` (`isMember: true`) and one of its services from `GET /api/v1/services`, never from a fixed name.
- **What S1 measured** on `v0.20.0-full`: demo provider `EBC` (`isMember: true`; `DCF` and `SDI` false), service `demo-seqflow`. A batch of its five KPIs for 2025-12, a month the seed does not fill, answered 200 `{"inserted":5,"updated":0,"unchanged":0}`; the same batch again `{"inserted":0,"updated":0,"unchanged":5}`; the read token got 403, and the write token got 403 for `demo-cloudlab` of `DCF`. `GET /api/v1/measurements` read the five values back. The four read groups gave the same output before and after the write, apart from curl's progress meter and the `requestId` of a problem answer. The second token adds no measurable time: both tokens were made in the same second, about 34 s after the start.
- **Write groups write a month the seed does not fill** (`seed --demo` fills 2026-01 to 2026-06), for one service, so groups that read values do not see a change. The instance is shared and not reset between groups.
- **The internal routes stay no contract.** The second token uses the same sign-in and token routes as the first; a release that changes them fails the bump pull request.
