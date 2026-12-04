import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { inlineCode, pageSteps, runContentChecks } from '../../scripts/lib/check-content';
import { optionalModules } from '../../src/data/modules';

const repo = fileURLToPath(new URL('../..', import.meta.url));

// Every temporary folder of this file is removed when its tests have run.
const temps: string[] = [];
const temp = (prefix: string) => {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  temps.push(dir);
  return dir;
};
afterAll(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function site(pages: Record<string, string>, files: Record<string, string> = {}) {
  const root = temp('kb-content-');
  writeFileSync(join(root, 'scorpion.json'), '{ "documents": "v0.13.0" }');
  for (const [path, body] of Object.entries({
    ...Object.fromEntries(Object.entries(pages).map(([p, b]) => [`src/content/docs/${p}`, b])),
    ...files,
  })) {
    const f = join(root, path);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, body);
  }
  mkdirSync(join(root, 'src/content/docs'), { recursive: true });
  return root;
}

const page = (fm: string, body = '') => `---\ntitle: T\ndescription: d\n${fm}\n---\n${body}\n`;
const messages = (root: string) =>
  runContentChecks(root).errors.map((e) => `${e.file}: ${e.message}`);

describe('content checks', () => {
  it('reports every optional module without a router page', () => {
    const m = messages(site({}));
    expect(m.filter((x) => x.includes('has no router page'))).toHaveLength(optionalModules.length);
  });
  it('accepts a router page', () => {
    const m = messages(site({ 'modules/kpi-ingestion/index.mdx': page('') }));
    expect(m.some((x) => x.includes('kpi.ingestion has no router'))).toBe(false);
  });
  it('requires exactly one page per journey and a journey for every page', () => {
    const m = messages(
      site({
        'user/journeys/j01-register-and-get-approved.mdx': page('journey: j01'),
        'user/journeys/j01-duplicate.mdx': page('journey: j01'),
        'user/journeys/j99-unknown.mdx': page(''),
      }),
    );
    expect(m.some((x) => x.includes('journey j01 must have exactly one page, found 2'))).toBe(true);
    expect(m.some((x) => x.includes('journey j02 must have exactly one page, found 0'))).toBe(true);
    expect(
      m.some((x) => x.includes('j99-unknown.mdx') && x.includes('not in src/data/journeys.ts')),
    ).toBe(true);
  });
  it('flags unknown module ids in frontmatter and components', () => {
    const m = messages(
      site({
        'a.mdx': page(
          'modules: [nope.one]',
          '<ModuleBadge id="nope.two" />\n<RequiresModule id="nope.three">x</RequiresModule>',
        ),
      }),
    );
    for (const id of ['nope.one', 'nope.two', 'nope.three']) {
      expect(m.some((x) => x.includes('a.mdx') && x.includes(id))).toBe(true);
    }
  });
  it('flags unknown term ids', () => {
    expect(
      messages(site({ 'a.mdx': page('', '<Term id="nope" />') })).some((x) =>
        x.includes('<Term id="nope">'),
      ),
    ).toBe(true);
    expect(
      messages(site({ 'a.mdx': page('', '<Term id="indicator" />') })).some((x) =>
        x.includes('<Term'),
      ),
    ).toBe(false);
  });
  it('flags a published page that is newer than scorpion.json, but not a draft', () => {
    expect(
      messages(site({ 'a.mdx': page('since: v0.14.0') })).some((x) =>
        x.includes('later than scorpion.json'),
      ),
    ).toBe(true);
    expect(
      messages(site({ 'a.mdx': page('since: v0.14.0\ndraft: true') })).some((x) =>
        x.includes('later than'),
      ),
    ).toBe(false);
    expect(
      messages(site({ 'a.mdx': page('since: v0.13.0') })).some((x) => x.includes('later than')),
    ).toBe(false);
  });
  it('inventories source comments without failing', () => {
    const r = runContentChecks(
      site({ 'a.mdx': page('', '{/* source: scorpion@v0.13.0 packages/kernel/README.md */}') }),
    );
    expect(r.sources).toEqual([
      { file: 'src/content/docs/a.mdx', source: 'scorpion@v0.13.0 packages/kernel/README.md' },
    ]);
  });
  it('skips the journey step check with a visible notice while there is no export', () => {
    expect(runContentChecks(site({})).notices.join('\n')).toContain('SKIPPED journey step check');
  });
  it('compares journey steps with the export when it exists', () => {
    const body = '<Steps>\n\n1. **Open the form**\n2. **Save**\n\n</Steps>';
    const ok = site(
      { 'a.mdx': page('journey: j01', body) },
      {
        'src/data/generated/journey-steps.json': JSON.stringify({ j01: ['Open the form', 'Save'] }),
      },
    );
    expect(messages(ok).some((x) => x.includes('steps differ'))).toBe(false);
    const bad = site(
      { 'a.mdx': page('journey: j01', body) },
      {
        'src/data/generated/journey-steps.json': JSON.stringify({
          j01: ['Open the form', 'Submit'],
        }),
      },
    );
    expect(messages(bad).some((x) => x.includes('steps differ'))).toBe(true);
  });
  describe('hand-typed env variables and setting keys under admin/', () => {
    const generated = {
      'src/data/generated/env.json': JSON.stringify([{ name: 'PORT', module: 'kernel' }]),
      'src/data/generated/settings.json': JSON.stringify([
        {
          module: 'core.notifications',
          key: 'smtp',
          schema: { type: 'object', properties: { host: { type: 'string' } } },
        },
        { module: 'core.identity', key: 'enabled', schema: { type: 'boolean' } },
      ]),
    };
    const adminPage = (body: string) =>
      messages(site({ 'admin/operate/x.mdx': page('pageType: how-to', body) }, generated)).filter(
        (m) => m.includes('hand-typed'),
      );

    it('flags an env variable in inline code, also as $NAME and NAME=value, with its line', () => {
      const m = adminPage('Set `PORT`.\n\nOr `$PORT`, `${PORT}` and `PORT=8080`.');
      expect(m).toHaveLength(4);
      expect(m[0]).toMatch(/admin\/operate\/x\.mdx:6: hand-typed env variable in `PORT`/);
      expect(m[0]).toContain('<EnvVar name="PORT" />');
    });
    it('flags a qualified setting key and a path into it', () => {
      const m = adminPage(
        'Set `core.notifications.smtp` and <code>core.notifications.smtp.host</code>.',
      );
      expect(m).toHaveLength(2);
      expect(m[1]).toContain('<Setting module="core.notifications" key="smtp.host" />');
    });
    it('leaves plain words, components, fences, comments and other folders alone', () => {
      const body = [
        'Turn `enabled` on, set `smtp`, see <EnvVar name="PORT" /> and `port`.',
        '```sh',
        'PORT=8080 scorpion start',
        '```',
        '{/* source: `PORT` in the kernel */}',
        '<Aside title={`PORT`}>x</Aside>',
      ].join('\n');
      expect(adminPage(body)).toEqual([]);
      const elsewhere = messages(
        site({ 'developer/x.mdx': page('pageType: how-to', 'Set `PORT`.') }, generated),
      );
      expect(elsewhere.filter((x) => x.includes('hand-typed'))).toEqual([]);
    });
    it('flags the administrator pages of a module section, but not its other pages', () => {
      const m = messages(
        site(
          {
            'modules/kpi-ingestion/admin/x.mdx': page('pageType: how-to', 'Set `PORT`.'),
            'modules/kpi-ingestion/user/x.mdx': page('pageType: how-to', 'Set `PORT`.'),
            'modules/kpi-ingestion/reference.mdx': page('pageType: reference', 'Set `PORT`.'),
          },
          generated,
        ),
      ).filter((x) => x.includes('hand-typed'));
      expect(m).toHaveLength(1);
      expect(m[0]).toMatch(/modules\/kpi-ingestion\/admin\/x\.mdx:6: hand-typed env variable/);
    });
    it('skips with a notice while there is no generated data', () => {
      const r = runContentChecks(site({ 'admin/x.mdx': page('pageType: how-to', '`PORT`') }));
      expect(r.notices.some((n) => n.includes('SKIPPED hand-typed key check'))).toBe(true);
    });
    it('finds inline code with its line', () => {
      expect(inlineCode('a `x`\n\n``y ` z`` <code>w</code>')).toEqual([
        { text: 'x', line: 1 },
        { text: 'y ` z', line: 3 },
        { text: 'w', line: 3 },
      ]);
    });
  });
  describe('module routers link their published pages and journeys (ADR-0002)', () => {
    const router = (fm: string, body = '') =>
      page(`pageType: explanation\nmodules: [registry.services]\n${fm}`, body);
    const unlinked = (pages: Record<string, string>) =>
      messages(site(pages)).filter((x) => x.includes('does not link the published page'));
    const journey = (fm: string) =>
      page(`pageType: tutorial\njourney: j06\nmodules: [registry.services]\n${fm}`);

    it('fails for a published module page the router does not link', () => {
      const m = unlinked({
        'modules/registry-services/index.mdx': router(''),
        'modules/registry-services/admin/publication.mdx': page('pageType: how-to'),
      });
      expect(m).toHaveLength(1);
      expect(m[0]).toContain('modules/registry-services/index.mdx');
      expect(m[0]).toContain('/modules/registry-services/admin/publication/');
    });
    it('fails for a published journey whose modules name the module', () => {
      const m = unlinked({
        'modules/registry-services/index.mdx': router(''),
        'user/journeys/j06-create-service.mdx': journey(''),
        // modules: in the frontmatter counts as well as the catalogue in journeys.ts
        'user/journeys/j01-register-and-get-approved.mdx': page(
          'pageType: tutorial\njourney: j01\nmodules: [registry.services]',
        ),
      });
      expect(m).toHaveLength(2);
    });
    it('passes when the router links each page, in Markdown or in an href, with an anchor', () => {
      const body = [
        '- [Publication](/modules/registry-services/admin/publication/#steps)',
        '<LinkCard title="J06" href="/user/journeys/j06-create-service/" />',
        '- [Reference](/modules/registry-services/reference)',
      ].join('\n');
      expect(
        unlinked({
          'modules/registry-services/index.mdx': router('', body),
          'modules/registry-services/admin/publication.mdx': page('pageType: how-to'),
          'modules/registry-services/reference.mdx': page('pageType: reference'),
          'user/journeys/j06-create-service.mdx': journey(''),
        }),
      ).toEqual([]);
    });
    it('does not count a link inside an MDX comment', () => {
      expect(
        unlinked({
          'modules/registry-services/index.mdx': router(
            '',
            '{/* [Publication](/modules/registry-services/admin/publication/) */}',
          ),
          'modules/registry-services/admin/publication.mdx': page('pageType: how-to'),
        }),
      ).toHaveLength(1);
    });
    it('exempts draft pages, draft journeys and draft routers', () => {
      expect(
        unlinked({
          'modules/registry-services/index.mdx': router(''),
          'modules/registry-services/admin/publication.mdx': page('pageType: how-to\ndraft: true'),
          'user/journeys/j06-create-service.mdx': journey('draft: true'),
        }),
      ).toEqual([]);
      expect(
        unlinked({
          'modules/registry-services/index.mdx': router('draft: true'),
          'modules/registry-services/admin/publication.mdx': page('pageType: how-to'),
          'user/journeys/j06-create-service.mdx': journey(''),
        }),
      ).toEqual([]);
    });
  });
  it('extracts step titles', () => {
    expect(pageSteps('<Steps>\n1. **A.**\n2. B\n</Steps>')).toEqual(['A', 'B']);
  });
  it('passes on the real repository content once the skeleton exists', () => {
    // The skeleton branch fills the module routers and journey pages; until then this only runs the code path.
    expect(() => runContentChecks(repo)).not.toThrow();
  });
});
