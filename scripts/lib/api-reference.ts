// The generated API reference matches the spec (ADR-0008): every operation (method and path) of
// `src/data/generated/openapi/full.json` has a page in the built site. The pages come from
// starlight-openapi; this check reads the method and path that each built page shows, so it does not
// depend on how the plugin names its pages.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  API_REFERENCE_BASE,
  API_REFERENCE_PROFILE,
  operationsOf,
  readOpenApi,
} from '../../src/lib/openapi';

function htmlFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? htmlFiles(path) : name.endsWith('.html') ? [path] : [];
  });
}

const decode = (s: string) =>
  s
    .replaceAll('&#123;', '{')
    .replaceAll('&#125;', '}')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
    .trim();

/** `METHOD /path` of the operation a built page shows, or undefined for a page that shows none. */
export function operationOfPage(html: string): string | undefined {
  const m =
    /class="sl-openapi-operation-method-badge[^"]*"[^>]*>\s*([A-Za-z]+)\s*<\/div>\s*<div class="sl-openapi-operation-method-path[^"]*"[^>]*>([^<]+)<\/div>/.exec(
      html,
    );
  return m ? `${m[1]!.toUpperCase()} ${decode(m[2]!)}` : undefined;
}

/** Every operation shown by a page of the generated reference in a built site, with its file. */
export function builtOperations(dist: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const file of htmlFiles(join(dist, API_REFERENCE_BASE))) {
    const op = operationOfPage(readFileSync(file, 'utf8'));
    if (op && !out.has(op)) out.set(op, file);
  }
  return out;
}

/** The operations of the spec that have no page in the built site at `dist`. */
export function missingOperations(
  dist: string,
  root: string,
  file = `openapi/${API_REFERENCE_PROFILE}.json`,
): string[] {
  const doc = readOpenApi(file, join(root, 'src/data/generated'));
  if (!doc) throw new Error(`src/data/generated/${file} does not exist. Run pnpm sync.`);
  const built = builtOperations(dist);
  return operationsOf(doc)
    .map((op) => `${op.method} ${op.path}`)
    .filter((op) => !built.has(op));
}
