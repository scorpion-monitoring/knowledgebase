// pnpm exec tsx scripts/check-api-reference.ts [--dist <dir>]
// Fails if an operation of src/data/generated/openapi/full.json has no page in the built site (ADR-0008).
// Run after `pnpm build`; the e2e test runs the same check on the build it serves.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { missingOperations } from './lib/api-reference';

const root = fileURLToPath(new URL('..', import.meta.url));
const { values } = parseArgs({ options: { dist: { type: 'string', default: 'dist' } } });

const missing = missingOperations(resolve(values.dist), root);
for (const op of missing) {
  console.error(`error: ${op} has no page in the generated API reference (${values.dist})`);
}
if (missing.length > 0) process.exit(1);
console.log('Every operation of openapi/full.json has a page in the generated API reference.');
