import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { builtOperations, operationOfPage } from '../../scripts/lib/api-reference';
import { operationsOf, readOpenApi, referencePagePaths, slugOf } from '../../src/lib/openapi';
import { readRows } from '../../src/lib/reference';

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

describe('operations of a spec', () => {
  it('names pages as starlight-openapi does without operationId', () => {
    expect(slugOf('/services/{id}/schema-org')).toBe('servicesidschema-org');
    expect(slugOf('/kpi/rimo.jsonld')).toBe('kpirimojsonld');
    const ops = operationsOf({
      paths: {
        '/a/{id}': { get: { summary: 'One', 'x-permission': 'm.v1.read' } },
        '/b': { get: { summary: 'List' }, post: { summary: 'Write' } },
        '/c': { get: { operationId: 'readC' } },
      },
    });
    expect(ops.map((o) => [o.method, o.path, o.slug, o.permission, o.summary])).toEqual([
      ['GET', '/a/{id}', 'operations/aid', 'm.v1.read', 'One'],
      ['GET', '/b', 'operations/b/get', null, 'List'],
      ['POST', '/b', 'operations/b/post', null, 'Write'],
      ['GET', '/c', 'operations/readc', null, 'readC'],
    ]);
  });
  it('reads the operations of the pinned full profile, with unique pages', () => {
    const ops = operationsOf(readOpenApi('openapi/full.json')!);
    expect(ops.length).toBeGreaterThan(0);
    expect(new Set(ops.map((o) => o.slug)).size).toBe(ops.length);
    expect(referencePagePaths().size).toBe(ops.length + 1);
  });
  it('gives each route row the module of its permission', () => {
    const rows = readRows('openapi/full.json')!;
    const services = rows.find((r) => r.method === 'GET' && r.path === '/services');
    expect(services?.module).toBe('registry.services');
    // The route of the spec itself needs no permission and belongs to public-api.
    const spec = rows.find((r) => r.path === '/openapi.json');
    expect([spec?.permission, spec?.module]).toEqual([null, 'public-api']);
  });
  it('refuses a file that is not a spec of the export', () => {
    expect(() => readOpenApi('../openapi.json')).toThrow(/openapi\/<profile>\.json/);
  });
});

describe('built operation pages', () => {
  const page = (method: string, path: string) =>
    `<div class="sl-openapi-operation-method x"><div class="sl-openapi-operation-method-badge ${method} y">${method.toUpperCase()}</div><div class="sl-openapi-operation-method-path z">${path}</div></div>`;
  it('reads the method and path a page shows', () => {
    expect(operationOfPage(page('get', '/services/{id}'))).toBe('GET /services/{id}');
    expect(operationOfPage(page('post', '/a&amp;b'))).toBe('POST /a&b');
    expect(operationOfPage('<h1>Overview</h1>')).toBeUndefined();
  });
  it('collects the operations of a built site below the reference', () => {
    const dist = temp('kb-api-');
    const write = (rel: string, html: string) => {
      mkdirSync(dirname(join(dist, rel)), { recursive: true });
      writeFileSync(join(dist, rel), html);
    };
    write('developer/api/v1/operations/b/get/index.html', page('get', '/b'));
    write('developer/api/v1/index.html', '<h1>Overview</h1>');
    write('elsewhere/index.html', page('get', '/not-counted'));
    expect([...builtOperations(dist).keys()]).toEqual(['GET /b']);
  });
});
