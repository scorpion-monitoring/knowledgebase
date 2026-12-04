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
