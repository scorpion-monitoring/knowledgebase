import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import GeneratedTable from '../../src/components/GeneratedTable.astro';
import { render } from './helpers';

const generatedRoot = mkdtempSync(join(tmpdir(), 'kb-generated-'));
process.env.KB_GENERATED_ROOT = generatedRoot;
mkdirSync(generatedRoot, { recursive: true });

const written: string[] = [];
function generated(file: string, rows: unknown[]) {
  const path = join(generatedRoot, file);
  writeFileSync(path, JSON.stringify(rows));
  written.push(path);
}
afterEach(() => {
  for (const f of written.splice(0)) rmSync(f);
});
afterAll(() => rmSync(generatedRoot, { recursive: true, force: true }));

const setting = (module: string, key: string, extra: Record<string, unknown> = {}) => ({
  module,
  key,
  title: key,
  default: null,
  description: null,
  required: false,
  schema: { type: 'string' },
  ...extra,
});

describe('GeneratedTable', () => {
  it('shows a visible notice when the file is missing', async () => {
    const html = await render(GeneratedTable, { props: { file: 'missing-table.json' } });
    expect(html).toContain('Reference not yet generated');
  });
  it('renders rows from a generated file', async () => {
    generated('unit-test-table.json', [{ id: 'a.b', label: 'First' }]);
    const html = await render(GeneratedTable, {
      props: { file: 'unit-test-table.json', columns: [{ key: 'id', label: 'Id' }] },
    });
    expect(html).toContain('<th scope="col">Id</th>');
    expect(html).toContain('a.b');
  });
  it('rejects a path outside src/data/generated', async () => {
    await expect(render(GeneratedTable, { props: { file: '../x.json' } })).rejects.toThrow(
      /must be a \.json file name/,
    );
  });

  describe('module filter', () => {
    const rows = [
      setting('core.identity', 'sessions'),
      setting('core.audit', 'retentionDays'),
      setting('matomo', 'enabled'),
    ];
    it('keeps the rows of one module', async () => {
      generated('settings.json', rows);
      const html = await render(GeneratedTable, {
        props: { file: 'settings.json', module: 'core.identity' },
      });
      expect(html).toContain('id="core.identity.sessions"');
      expect(html).not.toContain('retentionDays');
      expect(html).not.toContain('matomo');
    });
    it('keeps the core modules with core.*', async () => {
      generated('settings.json', rows);
      const html = await render(GeneratedTable, {
        props: { file: 'settings.json', module: ['core.*'] },
      });
      expect(html).toContain('id="core.identity.sessions"');
      expect(html).toContain('id="core.audit.retentionDays"');
      expect(html).not.toContain('matomo');
    });
    it('filters registries by owner', async () => {
      generated('registries.json', [
        { name: 'kernel.authorizer', owner: 'kernel', contributors: [], entrySchema: null },
        {
          name: 'analytics.aggregate',
          owner: 'kpi.analytics',
          contributors: [],
          entrySchema: null,
        },
      ]);
      const html = await render(GeneratedTable, {
        props: { file: 'registries.json', module: 'kernel' },
      });
      expect(html).toContain('id="kernel.authorizer"');
      expect(html).not.toContain('analytics.aggregate');
    });
    it('says so when a module has no rows', async () => {
      generated('settings.json', rows);
      const html = await render(GeneratedTable, {
        props: { file: 'settings.json', module: 'core.authz' },
      });
      expect(html).toContain('<code>core.authz</code> has no settings in this release.');
      expect(html).not.toContain('<table');
    });
    it('fails for a module id that does not exist', async () => {
      generated('settings.json', rows);
      await expect(
        render(GeneratedTable, { props: { file: 'settings.json', module: 'core.identiy' } }),
      ).rejects.toThrow(/unknown module "core.identiy"/);
    });
  });

  it('gives every row a stable anchor and links the id cell to it', async () => {
    generated('cli.json', [
      { name: 'docs:export', module: 'server', usage: 'docs:export', flags: [], description: '' },
    ]);
    const html = await render(GeneratedTable, { props: { file: 'cli.json' } });
    expect(html).toContain('<tr id="docs-export">');
    expect(html).toContain(
      '<a class="kb-row-link" href="#docs-export"><code>docs:<wbr>export</code></a>',
    );
  });
  it('fails when two rows would share an anchor', async () => {
    generated('cli.json', [
      { name: 'a:b', module: 'server', usage: '', flags: [], description: '' },
      { name: 'a-b', module: 'server', usage: '', flags: [], description: '' },
    ]);
    await expect(render(GeneratedTable, { props: { file: 'cli.json' } })).rejects.toThrow(
      /two rows have the anchor #a-b/,
    );
  });
  it('chooses and labels columns', async () => {
    generated('permissions.json', [
      { id: 'core.x.read', module: 'core.identity', scope: null, description: 'Read `x`.' },
    ]);
    const html = await render(GeneratedTable, {
      props: {
        file: 'permissions.json',
        columns: ['id', { key: 'description', label: 'What it allows' }],
      },
    });
    expect(html).toContain('<th scope="col">Permission</th>');
    expect(html).toContain('<th scope="col">What it allows</th>');
    expect(html).not.toContain('<th scope="col">Scope</th>');
    expect(html).toContain(
      '<td data-label="What it allows"><div class="kb-cell">Read <code>x</code>.</div></td>',
    );
  });
  it('renders inline Markdown in descriptions and never raw HTML', async () => {
    generated('env.json', [
      {
        name: 'ORIGIN',
        module: 'kernel',
        required: false,
        secret: false,
        type: 'string',
        values: null,
        default: null,
        description:
          'Default: http://localhost:<PORT>. Run `scorpion worker`. <script>alert(1)</script>',
      },
    ]);
    const html = await render(GeneratedTable, { props: { file: 'env.json' } });
    expect(html).toContain('http://localhost:&lt;PORT&gt;.');
    expect(html).toContain('<code>scorpion worker</code>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });
  it('shows wide kinds as cards and permissions as a table, unless the page chooses', async () => {
    generated('settings.json', [setting('core.identity', 'sessions')]);
    generated('permissions.json', [
      { id: 'core.x.read', module: 'core.identity', scope: null, description: '' },
    ]);
    const cards = await render(GeneratedTable, { props: { file: 'settings.json' } });
    expect(cards).toContain('class="kb-generated kb-generated--cards"');
    expect(cards).toContain('<td class="kb-id-cell" data-label="Key">');
    expect(cards).toContain('class="kb-empty-cell" data-label="Description"');
    const table = await render(GeneratedTable, { props: { file: 'permissions.json' } });
    expect(table).toContain('class="kb-generated"');
    const chosen = await render(GeneratedTable, {
      props: { file: 'permissions.json', layout: 'cards' },
    });
    expect(chosen).toContain('kb-generated--cards');
  });
  it('renders defaults and JSON-Schema types readably', async () => {
    generated('settings.json', [
      setting('core.identity', 'sessions', {
        default: { absoluteDays: 30, inactivityDays: 7 },
        schema: {
          type: 'object',
          properties: {
            absoluteDays: { type: 'integer', minimum: 1, maximum: 365, title: 'Absolute limit' },
          },
        },
      }),
    ]);
    const html = await render(GeneratedTable, { props: { file: 'settings.json' } });
    expect(html).toContain('<li><code>absoluteDays</code>: <code>30</code></li>');
    expect(html).toContain('<code>absoluteDays</code> (Absolute limit): integer, 1 to 365');
  });
});
