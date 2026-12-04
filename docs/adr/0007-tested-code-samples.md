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

Instance samples (a `curl` or Python block run against a started instance, question Q1) are a separate amendment of K4 S5.
