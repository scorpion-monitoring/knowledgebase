// pnpm samples --scorpion <dir> [--group <name>]... [--list] [--any-ref]
// Runs the code samples of the developer guide against a Scorpion checkout (ADR-0007). The checkout must
// be at the release in scorpion.json unless --any-ref is given. It is reset before and after each group.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { collectSamples, readDocumentedRef, runSamples } from './lib/samples';

const root = fileURLToPath(new URL('..', import.meta.url));
const { values } = parseArgs({
  options: {
    scorpion: { type: 'string' },
    group: { type: 'string', multiple: true },
    list: { type: 'boolean', default: false },
    'any-ref': { type: 'boolean', default: false },
  },
});

const { groups, problems } = collectSamples(root);
if (problems.length > 0) {
  for (const p of problems) console.error(`error: ${p.file}: ${p.message}`);
  process.exit(1);
}
const chosen = values.group ? groups.filter((g) => values.group!.includes(g.name)) : groups;
if (values.group && chosen.length !== values.group.length) {
  console.error(`samples: unknown group in ${values.group.join(', ')}`);
  process.exit(1);
}

if (values.list) {
  for (const g of chosen) console.log(`${g.name}\t${g.page}\t${g.steps.length} steps`);
  process.exit(0);
}
if (!values.scorpion) {
  console.error('samples: --scorpion <dir> is required (a checkout of the Scorpion release)');
  process.exit(2);
}
if (chosen.length === 0) {
  console.log('samples: the developer guide has no code samples yet.');
  process.exit(0);
}

try {
  const results = await runSamples(chosen, {
    scorpion: resolve(values.scorpion),
    expectRef: values['any-ref'] ? undefined : readDocumentedRef(root),
    log: (line) => console.log(line),
  });
  const failed = results.filter((r) => !r.ok);
  for (const r of failed) console.error(`\nsample group "${r.group}" failed at ${r.failure}`);
  console.log(`\n${results.length - failed.length} of ${results.length} sample groups passed.`);
  process.exit(failed.length > 0 ? 1 : 0);
} catch (e) {
  console.error(`samples: ${(e as Error).message}`);
  process.exit(1);
}
