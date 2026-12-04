// The public API's OpenAPI description in the docs export (`src/data/generated/openapi/<profile>.json`):
// its operations as rows for <GeneratedTable file="openapi/full.json">, and where the generated
// reference (starlight-openapi, ADR-0008) puts each operation's page.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generatedRoot } from './generated';

/** Where the generated API reference lives in the site (astro.config.mjs passes it to the plugin). */
export const API_REFERENCE_BASE = 'developer/api/v1';
/** The profile whose spec the generated reference renders: every published image's routes are in it. */
export const API_REFERENCE_PROFILE = 'full';

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const;

interface OpenApiOperation {
  summary?: string;
  operationId?: string;
  'x-permission'?: string;
}
interface OpenApiDocument {
  paths?: Record<string, Partial<Record<(typeof METHODS)[number], OpenApiOperation>>>;
}

export interface Operation {
  /** Upper case, as the reference shows it (`GET`). */
  method: string;
  /** As in the spec, relative to the API's base address (`/services/{id}`). */
  path: string;
  summary: string;
  /** The permission a token needs (`x-permission`), or null for a route that needs none. */
  permission: string | null;
  /** The page of the operation, relative to `API_REFERENCE_BASE` (`operations/servicesid`). */
  slug: string;
}

/** Whether `file` names a spec of the docs export (`openapi/<profile>.json`). */
export function isOpenApiFile(file: string): boolean {
  return /^openapi\/[a-z][a-z0-9-]*\.json$/.test(file);
}

export function readOpenApi(
  file: string,
  root: string = generatedRoot(),
): OpenApiDocument | undefined {
  if (!isOpenApiFile(file)) throw new Error(`${file}: expected openapi/<profile>.json.`);
  const path = join(root, file);
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as OpenApiDocument) : undefined;
}

/**
 * github-slugger's slug, which starlight-openapi uses for page paths: lower case, every character other
 * than a letter, mark, digit, connector, hyphen or space dropped, spaces made hyphens.
 */
export function slugOf(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

/** The operations of a spec in document order, with the page starlight-openapi 0.27 gives each. */
export function operationsOf(doc: OpenApiDocument): Operation[] {
  const out: Operation[] = [];
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    const present = METHODS.filter((m) => item[m] !== undefined);
    // Without an operationId the plugin names the page after the path; a path with more than one
    // method gets one page per method below it.
    const ids = present.map((m) => item[m]!.operationId ?? path);
    for (const [i, m] of present.entries()) {
      const op = item[m]!;
      const id = ids[i]!;
      const duplicate = ids.filter((x) => x === id).length > 1;
      out.push({
        method: m.toUpperCase(),
        path,
        summary: op.summary ?? id,
        permission: op['x-permission'] ?? null,
        slug: duplicate ? `operations/${slugOf(id)}/${m}` : `operations/${slugOf(id)}`,
      });
    }
  }
  return out;
}

/**
 * Rows for <GeneratedTable file="openapi/<profile>.json">: one per operation, with the module whose
 * permission it needs (`public-api` for a route that needs none), so the table can be filtered by module.
 */
export function routeRows(
  file: string,
  permissionModule: (id: string) => string | undefined,
  root?: string,
): Record<string, unknown>[] | undefined {
  const doc = readOpenApi(file, root);
  if (!doc) return undefined;
  return operationsOf(doc).map((op) => ({
    ...op,
    module: (op.permission && permissionModule(op.permission)) ?? 'public-api',
  }));
}

/**
 * Site paths (without the base path, with a trailing slash) of the pages the generated reference has
 * for a spec: its overview and one page per operation.
 */
export function referencePagePaths(
  file = `openapi/${API_REFERENCE_PROFILE}.json`,
  root?: string,
): Set<string> {
  const doc = readOpenApi(file, root);
  const base = `/${API_REFERENCE_BASE}/`;
  return new Set([base, ...operationsOf(doc ?? {}).map((op) => `${base}${op.slug}/`)]);
}
