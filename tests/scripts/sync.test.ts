import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zipSync, strToU8 } from 'fflate';
import { afterAll, describe, expect, it } from 'vitest';
import { releaseUrl, sha256, sync, targetOf, unpackExport } from '../../scripts/lib/sync';

type Files = Record<string, Uint8Array>;

function exportZip(version = '0.19.0', extra: Files = {}, listed?: string[]): Uint8Array {
  const files: Files = {
    'modules.json': strToU8('[{"id":"core.authz"}]'),
    'openapi/full.json': strToU8('{}'),
    'screenshots/j01/01-account-pending.light.png': new Uint8Array([1, 2, 3]),
    ...extra,
  };
  const manifest = {
    files: listed ?? Object.keys(files),
    profiles: ['full'],
    schemaVersion: 1,
    scorpionVersion: version,
  };
  return zipSync({ ...files, 'docs-export.json': strToU8(JSON.stringify(manifest)) });
}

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

function site(pin: object = { documents: 'v0.19.0' }): string {
  const root = temp('kb-sync-');
  mkdirSync(join(root, 'src/data/generated'), { recursive: true });
  writeFileSync(join(root, 'src/data/generated/README.md'), 'note');
  writeFileSync(join(root, 'scorpion.json'), JSON.stringify(pin));
  return root;
}

const serve = (zip: Uint8Array) => async (url: string) => {
  expect(url).toBe(releaseUrl('v0.19.0'));
  return zip;
};

describe('targetOf', () => {
  it('puts JSON in src/data/generated and screenshots in src/assets', () => {
    expect(targetOf('env.schema.json')).toBe('src/data/generated/env.schema.json');
    expect(targetOf('openapi/denbi.json')).toBe('src/data/generated/openapi/denbi.json');
    expect(targetOf('screenshots/j09/02-form-with-problem.dark.png')).toBe(
      'src/assets/screenshots/j09/02-form-with-problem.dark.png',
    );
    expect(targetOf('screenshots/j09/evil.svg')).toBeUndefined();
    expect(targetOf('README.md')).toBeUndefined();
  });
});

describe('unpackExport', () => {
  it('returns the listed files at their KB paths', () => {
    const files = unpackExport(exportZip(), 'v0.19.0');
    expect([...files.keys()].sort()).toEqual([
      'src/assets/screenshots/j01/01-account-pending.light.png',
      'src/data/generated/docs-export.json',
      'src/data/generated/modules.json',
      'src/data/generated/openapi/full.json',
    ]);
  });
  it('refuses an export of another release', () => {
    expect(() => unpackExport(exportZip('0.18.0'), 'v0.19.0')).toThrow(/for v0.18.0, not v0.19.0/);
  });
  it('refuses a file the manifest does not list', () => {
    const zip = exportZip('0.19.0', { 'cli.json': strToU8('[]') }, [
      'modules.json',
      'openapi/full.json',
      'screenshots/j01/01-account-pending.light.png',
    ]);
    expect(() => unpackExport(zip, 'v0.19.0')).toThrow(/cli.json is not in docs-export.json/);
  });
  it('refuses a path outside the export', () => {
    const zip = exportZip('0.19.0', { '../escape.json': strToU8('{}') });
    expect(() => unpackExport(zip, 'v0.19.0')).toThrow(/unsafe path/);
  });
  it('refuses JSON that does not parse', () => {
    const zip = exportZip('0.19.0', { 'jobs.json': strToU8('{') });
    expect(() => unpackExport(zip, 'v0.19.0')).toThrow();
  });
});

describe('sync', () => {
  it('writes the export and pins the release with its SHA-256', async () => {
    const root = site();
    const zip = exportZip();
    const result = await sync(root, { fetcher: serve(zip) });
    expect(result.files).toBe(4);
    expect(JSON.parse(readFileSync(join(root, 'scorpion.json'), 'utf8'))).toEqual({
      documents: 'v0.19.0',
      exportSha256: sha256(zip),
    });
    expect(existsSync(join(root, 'src/data/generated/openapi/full.json'))).toBe(true);
    expect(existsSync(join(root, 'src/data/generated/README.md'))).toBe(true);
  });
  it('removes files that the new export no longer has', async () => {
    const root = site();
    writeFileSync(join(root, 'src/data/generated/gone.json'), '[]');
    await sync(root, { fetcher: serve(exportZip()) });
    expect(existsSync(join(root, 'src/data/generated/gone.json'))).toBe(false);
  });
  it('passes --check when nothing changed and fails on a hand edit', async () => {
    const root = site();
    const zip = exportZip();
    await sync(root, { fetcher: serve(zip) });
    expect((await sync(root, { check: true, fetcher: serve(zip) })).problems).toEqual([]);

    writeFileSync(join(root, 'src/data/generated/modules.json'), '[]');
    writeFileSync(join(root, 'src/data/generated/extra.json'), '[]');
    expect((await sync(root, { check: true, fetcher: serve(zip) })).problems).toEqual([
      'changed: src/data/generated/modules.json',
      'extra: src/data/generated/extra.json',
    ]);
  });
  it('fails --check when the release asset is not the pinned one', async () => {
    const root = site({ documents: 'v0.19.0', exportSha256: 'old' });
    const result = await sync(root, { check: true, fetcher: serve(exportZip()) });
    expect(result.problems[0]).toMatch(/exportSha256 is old/);
  });
});
