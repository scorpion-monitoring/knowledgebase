import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { journeys } from '../../src/data/journeys';
import { coreModules, modules, optionalModules } from '../../src/data/modules';
import { profileOrder, profiles, publishedImages } from '../../src/data/profiles';
import exportedModules from '../../src/data/generated/modules.json' with { type: 'json' };
import exportedProfiles from '../../src/data/generated/profiles.json' with { type: 'json' };
import exportedJourneys from '../../src/data/generated/journeys.json' with { type: 'json' };
import { compareVersions, documentedRelease } from '../../src/data/scorpion';
import { terms } from '../../src/data/terms';
import { buildSidebar } from '../../src/data/navigation';

const unique = (xs: string[]) => new Set(xs).size === xs.length;

describe('modules', () => {
  it('has seven core and fourteen optional modules', () => {
    expect(coreModules).toHaveLength(7);
    expect(optionalModules).toHaveLength(14);
  });
  it('takes every released module from the export and keeps planned ones out of it', () => {
    const exported = new Set(exportedModules.map((m) => m.id));
    for (const m of modules) expect(exported.has(m.id), m.id).toBe(m.released);
    expect(modules.filter((m) => m.released)).toHaveLength(exported.size);
  });
  it('has unique ids and directories derived from the id', () => {
    expect(unique(modules.map((m) => m.id))).toBe(true);
    for (const m of modules) expect(m.dir).toBe(m.id.replaceAll('.', '-'));
  });
  it('only depends on known modules, and core never on optional', () => {
    const ids = new Set<string>(modules.map((m) => m.id));
    for (const m of modules) {
      for (const d of m.dependsOn) {
        expect(ids.has(d), `${m.id} -> ${d}`).toBe(true);
        if (m.kind === 'core') expect(modules.find((x) => x.id === d)?.kind).toBe('core');
      }
    }
  });
});

describe('profiles', () => {
  it('has five existing and two planned profiles', () => {
    expect(profiles.filter((p) => p.status === 'exists').map((p) => p.id)).toEqual([
      'full',
      'denbi',
      'nfdi',
      'registry',
      'core-only',
    ]);
    expect(profiles.filter((p) => p.status === 'planned').map((p) => p.id)).toEqual([
      'nfdi-onboarding',
      'kpi-tracker',
    ]);
  });
  it('has denbi and nfdi as full without bibliometrics (ADR-0058)', () => {
    const full = profiles.find((p) => p.id === 'full')!;
    const { bibliometrics, ...rest } = full.modules;
    expect(bibliometrics).toBe('included');
    for (const id of ['denbi', 'nfdi']) {
      expect(profiles.find((p) => p.id === id)!.modules).toEqual(rest);
    }
  });
  it('lists only released modules in existing profiles', () => {
    for (const p of profiles.filter((x) => x.status === 'exists')) {
      for (const id of Object.keys(p.modules)) {
        expect(modules.find((m) => m.id === id)?.released, `${p.id} ${id}`).toBe(true);
      }
    }
  });
  it('orders every exported profile and names only exported profiles', () => {
    const names = exportedProfiles.map((p) => p.name).sort();
    expect([...profileOrder].sort()).toEqual(names);
    for (const id of publishedImages) {
      expect(profiles.find((p) => p.id === id)?.status, id).toBe('exists');
    }
  });
  it('publishes no image for planned profiles', () => {
    for (const p of profiles.filter((x) => x.status === 'planned')) {
      expect(p.publishedImage, p.id).toBe(false);
    }
  });
  it('includes every core module in every profile', () => {
    for (const p of profiles) {
      for (const m of coreModules) expect(p.modules[m.id], `${p.id} ${m.id}`).toBe('included');
    }
  });
  it('has every dependency of an included module included or optional in the same profile', () => {
    // A failure here points at the source matrix: report it, do not "fix" it.
    for (const p of profiles) {
      for (const m of modules) {
        if (p.modules[m.id] !== 'included') continue;
        for (const d of m.dependsOn) {
          expect(
            p.modules[d as keyof typeof p.modules],
            `${p.id}: ${m.id} needs ${d}`,
          ).toBeDefined();
        }
      }
    }
  });
});

describe('journeys', () => {
  it('has J01 to J18 with unique ids', () => {
    expect(journeys.map((j) => j.id)).toEqual(
      Array.from({ length: 18 }, (_, i) => `j${String(i + 1).padStart(2, '0')}`),
    );
  });
  it('mirrors the journey specs of the export', () => {
    for (const e of exportedJourneys) {
      const j = journeys.find((x) => x.id === e.id);
      expect(j, e.id).toBeDefined();
      expect(j!.specToday).toEqual([`journeys/${e.file}`]);
    }
    const withSpec = journeys.filter((j) => j.specToday.length > 0).map((j) => j.id);
    expect(withSpec).toEqual(exportedJourneys.map((e) => e.id));
  });
  it('only names known modules', () => {
    const ids = new Set<string>(modules.map((m) => m.id));
    for (const j of journeys) for (const m of j.modules) expect(ids.has(m)).toBe(true);
  });
});

describe('terms', () => {
  it('has unique ids', () => {
    expect(unique(terms.map((t) => t.id))).toBe(true);
  });
});

describe('scorpion.json', () => {
  it('is a release tag', () => {
    expect(documentedRelease).toMatch(/^v\d+\.\d+\.\d+$/);
  });
  it('compares versions numerically', () => {
    expect(compareVersions('v0.10.0', 'v0.9.0')).toBeGreaterThan(0);
    expect(compareVersions('v0.13.0', 'v0.13.0')).toBe(0);
  });
});

describe('navigation', () => {
  const root = mkdtempSync(join(tmpdir(), 'kb-nav-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  const write = (slug: string, draft: boolean) => {
    const file = join(root, `${slug}.mdx`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `---\ntitle: T\ndraft: ${draft}\n---\n`);
  };
  write('start/index', false);
  write('start/profiles', true);
  write('modules/index', false);

  it('keeps drafts in development and drops them in production', () => {
    const slugs = (p: boolean) =>
      buildSidebar(p, root).flatMap((g) => g.items?.map((i) => i.slug) ?? []);
    expect(slugs(false)).toContain('start/profiles');
    expect(slugs(true)).not.toContain('start/profiles');
  });
  it('drops missing pages and groups that end up empty', () => {
    expect(buildSidebar(true, root).map((g) => g.label)).toEqual(['Start here', 'Modules']);
  });
  it('puts a generated group (ADR-0008) where navigation.ts says, and only when it is given', () => {
    const generated = { label: 'API reference (v1)', items: [], collapsed: true };
    const developer = buildSidebar(true, root, { 'api-reference': generated }).find(
      (g) => g.label === 'Developer guide',
    );
    expect(developer?.items).toEqual([
      { label: 'Public API', items: [generated], collapsed: false },
    ]);
    expect(buildSidebar(true, root).map((g) => g.label)).not.toContain('Developer guide');
  });
});
