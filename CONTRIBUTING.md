# Contributing

Read [CLAUDE.md](CLAUDE.md) for the information architecture and writing rules, and [docs/implementation.md](docs/implementation.md) for the milestone each task belongs to. Stay inside that milestone; put anything else in [docs/backlog.md](docs/backlog.md).

## Branches and commits

- `main` is protected and published on every merge. Never commit to it directly.
- Work on `feature/<kN>-<topic>` (lower-case kebab case, for example `feature/k1-terminology-indicators`) and open a pull request into `main`.
- Commit messages are `<area>: <imperative summary>`. Areas: `terminology`, `start`, `user`, `admin`, `developer`, `modules/<module-id>`, `site`, `ci`, `docs`. Example: `modules/kpi-ingestion: add file import admin page`.
- No changesets: the KB has no versioned consumers. A pull request that moves `scorpion.json` to a new release adds an entry to `start/whats-new.mdx` and updates every affected page.

## Definition of done

A pull request is done when:

1. CI is green: `pnpm check`, `pnpm build` (including link validation) and `pnpm test`.
2. Every new page has complete frontmatter, including `pageType`, `audience`, `modules`, `since` and `verifiedAgainst`.
3. Every statement about Scorpion behaviour was checked against the release in `scorpion.json`, on a running instance or in the code at that tag. Anything later is `draft: true`.
4. No permission id, setting key, env variable, event, CLI flag or API field is typed by hand where generated data exists.
5. New sidebar entries are in `src/data/navigation.ts`; affected module router pages link to the new content.
6. Journey pages match their e2e spec step for step, and screenshots are refreshed for changed steps (light and dark).
7. Terms used for the first time on a page are linked with `<Term>`; any new term is in `src/data/terms.ts`.
8. Images have meaningful alt text; headings are in order; no information is carried by colour alone.

## Run the checks

```bash
pnpm check   # astro check, Prettier, markdownlint, Vale, content checks
pnpm build   # production build with link validation
pnpm test    # Vitest (data, scripts, components, rule fixtures) and the Playwright smoke test
```

Generated data comes from the Scorpion docs export: `pnpm sync` writes `src/data/generated/` and `src/assets/screenshots/` for the release in `scorpion.json`, and `pnpm sync --ref vX.Y.Z` moves the KB to another release. Never edit those files; CI fails when they differ from the release asset (`pnpm sync --check`).

Vale is a pinned binary (3.25.1). The Vale rules in `styles/Scorpion` and `styles/Terminology` are generated from `src/data/terms.ts`: after changing that file run `pnpm vale:gen` and commit the result, or CI fails.

Never weaken, skip or disable a check to make it pass. A Vale or markdownlint exception needs a comment that says why.

## Code samples

Every code sample in the developer guide and on the developer pages of the module sections (`modules/<m>/developer/`), every command and file on the install page of the administrator guide, and every call of the public API marked as an instance sample, runs in CI against the Scorpion release in `scorpion.json` ([ADR-0007](docs/adr/0007-tested-code-samples.md) and its amendments). The code block on the page is the sample:

````md
```ts title="modules/kb-notes/module.ts" sample="notes"
// a complete file, written at this path in the Scorpion checkout
```

```sh sample="notes"
pnpm test --filter @scorpion/kb-notes
```

```sh sample="api-services" instance
curl --fail-with-body -H "Authorization: Bearer $TOKEN" "$SCORPION_URL/api/v1/services"
```
````

- `sample="<group>"` puts the block in a group. A group belongs to one page and runs its blocks in page order.
- A group of a developer page, in the developer guide or in a module section, runs in a checkout of the Scorpion release. A group of an administrator page runs in a new empty directory, as an operator who has no checkout would.
- An **instance group** calls a running instance, as a client of the public API would. Mark every block of the group with `instance`. It runs in a new empty directory with two variables: `SCORPION_URL`, the address of the instance (without `/api/v1`), and `TOKEN`, a personal access token with the v1 read scopes. Name both in the page's prose, never in a block. The runner starts one instance of the released `full` image for all instance groups (Compose project `kb-samples-api`, filled with `scorpion seed --demo`), and removes it at the end. An instance group may be on any page, also a user how-to. A group that writes measurements is marked `instance write` on every block; it gets a third variable, `WRITE_TOKEN`, a token of the same account with `kpi.ingestion.v1.write` and `kpi.ingestion.v1.read`. It writes one service of the account's provider, for a month the demo data does not fill, so that it does not change what other groups read. Name `WRITE_TOKEN` in the prose like the other two.
- A `ts`, `tsx`, `js`, `mjs`, `json`, `jsonc`, `svelte`, `yaml`, `yml`, `python` or `py` block needs `title="<path in the working directory>"` and holds the whole file. A later block with the same path replaces the file, so a tutorial can grow it step by step. Python examples use the standard library only (`urllib.request`, `json`) and run with `python3 <file>` in a `sh` block.
- A `sh`, `bash` or `shell` block is run with `bash -euo pipefail` in the working directory. Add `background` for a command that keeps running (`pnpm dev`) and `waitFor="<url>"` to wait until it answers. Add `cleanup` for a command that must run when the group ends, also after a failure (`docker compose down --volumes`). Every group needs at least one command, other than a cleanup, that tests what it wrote.
- Every block in those languages on a published developer page (under `developer/` or `modules/<m>/developer/`), and on `admin/operate/install`, must be a sample; `pnpm check` fails otherwise. Show output in a `text` block, copied from a run of the sample. A `curl` call uses `--fail-with-body`, so that a refused call fails the sample.

Run the samples locally against a checkout of the pinned release (the checkout is reset before and after each group):

```bash
git clone --depth 1 --branch "$(jq -r .documents scorpion.json)" https://github.com/scorpion-monitoring/scorpion.git ../scorpion
(cd ../scorpion && pnpm install --frozen-lockfile)
pnpm samples --scorpion ../scorpion            # all groups; Docker must run for Testcontainers and the instance
pnpm samples --scorpion ../scorpion --group notes
pnpm samples --list
```

## Write links

Write internal links as root-absolute paths without the base, for example `[profiles](/start/profiles/)`. A build step adds the configured base path, and the link validator checks the result. Relative links are rejected. Link to published pages only: a link to a draft page fails the production build.

## Reference ids

Environment variables, settings, commands, permissions and registries are never typed by hand. Name one with its component; it renders the id as code, links to its row on the generated reference page, and fails the build for an id that the release's docs export does not have:

```mdx
import EnvVar from '@components/EnvVar.astro';
import Setting from '@components/Setting.astro';
import CliCommand from '@components/CliCommand.astro';
import Permission from '@components/Permission.astro';
import Registry from '@components/Registry.astro';

Set <EnvVar name="SECRETS_KEY" /> and run <CliCommand name="rotate-secrets" />.
Change <Setting module="core.notifications" key="smtp.host" /> (a key, or a path into an object setting).
The role needs <Permission id="core.settings.write" />.
Contribute an entry to <Registry id="authz.resourcePolicy" />.
```

A row of a reference page has the anchor `#<id>` (characters other than letters, digits, `.`, `_` and `-` become `-`, so `docs:export` is `#docs-export`). Link to one entry with its component, not with a Markdown link: the link validator reads anchors from the page source and does not see the generated rows, so it rejects `[x](/admin/reference/cli/#docs-export)`. A Vitest test checks instead that every entry is a row on its page.

A reference page shows a generated file with `<GeneratedTable file="settings.json" module="core.identity" />`. `module` takes a module id, `kernel`, `server`, `core.*` or a list of them; `columns` picks and labels columns; `layout` is `table` or `cards`. An optional module's `reference.mdx` is one table per file with `module="<its id>"`.

**What `pnpm check` flags** on pages under `src/content/docs/admin/`: inline code (a Markdown code span or a `<code>` element) that is exactly

- a generated environment variable name, also as `$NAME`, `${NAME}` or `NAME=value`; or
- a qualified setting key `<module>.<key>`, or a path into it (`core.notifications.smtp.host`).

Write the component instead. Plain words are not flagged, even when they are also a setting key (`enabled`, `smtp`), because the check cannot tell them from ordinary words; neither are fenced code blocks (a Compose file needs its variables) or MDX comments.

## Add a page

`pnpm new` creates a page from the templates in `CLAUDE.md`. It checks ids against the data files, refuses to overwrite a page and adds the page to `src/data/navigation.ts` where that file lists pages by hand. New pages are drafts.

```bash
pnpm new journey j06                       # id from src/data/journeys.ts
pnpm new term indicator                    # id from src/data/terms.ts
pnpm new module kpi.ingestion              # optional module from src/data/modules.ts
pnpm new admin-task configure-oidc "Configure OIDC" --section administer
pnpm new developer write-a-migration --section module-authoring
pnpm new admin-task import-templates --module kpi.ingestion   # module-specific page
```

A new journey, term or module needs its entry in `journeys.ts`, `terms.ts` or `modules.ts` first.
