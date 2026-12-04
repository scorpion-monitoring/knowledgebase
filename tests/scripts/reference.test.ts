import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  anchorOf,
  kinds,
  moduleOfRow,
  type ReferenceKind,
  qualifiedSettingKeys,
  renderInlineMarkdown,
  renderValue,
  rowsOf,
  schemaType,
} from '../../src/lib/reference';
import { optionalModules } from '../../src/data/modules';
import { listPages } from '../../src/data/pages';

describe('reference rendering', () => {
  it('makes anchors from ids', () => {
    expect(anchorOf('core.identity.sessions')).toBe('core.identity.sessions');
    expect(anchorOf('docs:export')).toBe('docs-export');
    expect(anchorOf('authz.role.assigned@1')).toBe('authz.role.assigned-1');
  });
  it('renders inline Markdown safely', () => {
    expect(renderInlineMarkdown('Use `a<b>` and **this**.')).toBe(
      'Use <code>a&lt;b&gt;</code> and <strong>this</strong>.',
    );
    expect(renderInlineMarkdown('[docs](https://example.org/x)')).toBe(
      '<a href="https://example.org/x">docs</a>',
    );
    expect(renderInlineMarkdown('[x](javascript:alert(1))')).not.toContain('<a');
    expect(renderInlineMarkdown('[x](//evil.example)')).not.toContain('<a');
    expect(renderInlineMarkdown('<img src=x onerror=alert(1)>')).toBe(
      '&lt;img src=x onerror=alert(1)&gt;',
    );
    expect(renderInlineMarkdown('an unmatched ` stays')).toBe('an unmatched ` stays');
  });
  it('lets ids wrap only between their parts', () => {
    expect(renderValue('core.identity.sessions')).toBe(
      '<code>core.<wbr>identity.<wbr>sessions</code>',
    );
  });
  it('renders values for people', () => {
    expect(renderValue(null)).toContain('none');
    expect(renderValue('')).toBe('empty text');
    expect(renderValue([])).toBe('empty list');
    expect(renderValue({})).toBe('empty object');
    expect(renderValue(3000)).toBe('<code>3000</code>');
    expect(renderValue(['a', 'b'])).toBe('<code>a</code>, <code>b</code>');
    expect(renderValue({ perUser: { burst: 5 } })).toBe(
      '<ul class="kb-value"><li><code>perUser</code>: <ul class="kb-value"><li><code>burst</code>: <code>5</code></li></ul></li></ul>',
    );
  });
  it('describes JSON-Schema types in one line', () => {
    expect(schemaType({ type: 'integer', minimum: 1, maximum: 3650 })).toBe('integer, 1 to 3650');
    expect(schemaType({ type: ['string', 'null'] })).toBe('string or null');
    expect(schemaType({ type: 'string', enum: ['smtp', 'none'] })).toBe(
      'one of <code>smtp</code>, <code>none</code>',
    );
    expect(schemaType({ type: 'string', format: 'uuid', pattern: '^x$' })).toBe('string (uuid)');
    expect(schemaType({ type: 'string', pattern: '^[a-z]+$', maxLength: 32 })).toBe(
      'string (matching <code class="kb-pattern">^[a-z]+$</code>, at most 32 characters)',
    );
    expect(schemaType({ type: 'array', items: { type: 'string' }, maxItems: 10 })).toBe(
      'list of string (at most 10 items)',
    );
    expect(schemaType({ type: 'object', additionalProperties: { type: 'boolean' } })).toBe(
      'map of string to boolean',
    );
    expect(schemaType({})).toBe('any value');
  });
});

describe('generated reference data', () => {
  it('has rows for every reference page of K3', () => {
    for (const k of ['env', 'cli', 'setting', 'permission', 'event', 'job', 'registry'] as const) {
      expect(rowsOf(k)?.length, k).toBeGreaterThan(0);
    }
  });
  it('lists qualified setting keys with the paths into object settings', () => {
    const keys = qualifiedSettingKeys();
    expect(keys.get('core.identity.sessions')).toEqual({
      module: 'core.identity',
      key: 'sessions',
    });
    expect(keys.has('core.notifications.smtp.host')).toBe(true);
  });
  it('no qualified setting key equals an id of another kind (the hand-typed check stays exact)', () => {
    const keys = qualifiedSettingKeys();
    for (const k of ['env', 'cli', 'permission', 'event', 'job', 'registry'] as const) {
      for (const r of rowsOf(k) ?? []) {
        const id = String(r.id ?? r.name);
        expect(keys.has(id), `${k} ${id}`).toBe(false);
      }
    }
  });
});

describe('reference pages', () => {
  // The links validator reads anchors from the MDX source, so it sees neither the row ids that
  // <GeneratedTable> renders nor the links that <EnvVar>, <Setting>, <CliCommand> and <Permission>
  // render. This test is their guarantee: every entry whose reference page exists is a row on it.
  const docs = fileURLToPath(new URL('../../src/content/docs/', import.meta.url));
  const tablesOn = (slug: string) => {
    const file = [`${docs}${slug}.mdx`, `${docs}${slug}.md`].find((f) => existsSync(f));
    if (!file) return undefined;
    const source = readFileSync(file, 'utf8');
    return [...source.matchAll(/<GeneratedTable\b([^>]*)\/>/g)].map((m) => ({
      file: /\bfile="([^"]+)"/.exec(m[1]!)?.[1],
      module: /\bmodule="([^"]+)"/.exec(m[1]!)?.[1],
    }));
  };
  for (const kind of Object.keys(kinds) as ReferenceKind[]) {
    it(`shows every ${kind} on its reference page`, () => {
      for (const row of rowsOf(kind) ?? []) {
        const slug = kinds[kind].pageOf(moduleOfRow(row));
        const tables = slug ? tablesOn(slug) : undefined;
        if (!tables) continue; // no page yet (an optional module's reference page)
        const shown = tables.some(
          (t) =>
            t.file === kinds[kind].file &&
            (t.module === undefined ||
              t.module === moduleOfRow(row) ||
              (t.module === 'core.*' && moduleOfRow(row).startsWith('core.'))),
        );
        expect(shown, `${kinds[kind].idOf(row)} is not in a table on ${slug}`).toBe(true);
      }
    });
  }
  it('has a reference page for every optional module whose router is published', () => {
    // The row test above skips a module without a page; a published router must not be skipped.
    const published = new Set(
      listPages(docs.replace(/\/$/, ''))
        .filter((p) => !p.draft)
        .map((p) => p.slug),
    );
    const routed = optionalModules.filter((m) => published.has(`modules/${m.dir}`));
    expect(routed.map((m) => m.id)).toEqual(
      expect.arrayContaining([
        'public-api',
        'registry.organisations',
        'registry.services',
        'kpi.framework',
        'kpi.ingestion',
        'kpi.analytics',
      ]),
    );
    for (const m of routed) {
      expect(tablesOn(`modules/${m.dir}/reference`), `modules/${m.dir}/reference`).toBeTruthy();
    }
  });
  it('has a page for every core and kernel entry', () => {
    for (const kind of Object.keys(kinds) as ReferenceKind[]) {
      for (const row of rowsOf(kind) ?? []) {
        const m = moduleOfRow(row);
        if (!m.startsWith('core.') && m !== 'kernel' && m !== 'server') continue;
        const slug = kinds[kind].pageOf(m);
        expect(slug && tablesOn(slug), `${kind} ${kinds[kind].idOf(row)}`).toBeTruthy();
      }
    }
  });
});
