// pnpm sync [--ref vX.Y.Z] [--check]
// Without --ref, syncs the release in scorpion.json. --check writes nothing and fails when the files
// on disk or the pinned SHA-256 differ from the release asset.
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { sync } from './lib/sync';

const root = fileURLToPath(new URL('..', import.meta.url));
const { values } = parseArgs({
  options: { ref: { type: 'string' }, check: { type: 'boolean', default: false } },
});

try {
  const result = await sync(root, { ref: values.ref, check: values.check });
  if (values.check) {
    if (result.problems.length > 0) {
      for (const p of result.problems) console.error(`  ${p}`);
      console.error(
        `\nGenerated data does not match the docs export of ${result.ref}. Run pnpm sync (never edit the files by hand).`,
      );
      process.exit(1);
    }
    console.log(`Generated data matches the docs export of ${result.ref} (${result.files} files).`);
  } else {
    console.log(
      `Synced the docs export of ${result.ref}: ${result.files} files, sha256 ${result.sha256}.\nReview the diff of src/data/generated/ to find the pages this release affects.`,
    );
  }
} catch (e) {
  console.error(`sync: ${(e as Error).message}`);
  process.exit(1);
}
