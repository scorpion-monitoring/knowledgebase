// `pnpm sync`: the Scorpion docs export (ADR-0003) into the KB.
//
// The export is `docs-export.zip`, a release asset of every Scorpion release since v0.14.0 (Scorpion
// ADR-0047). Its JSON files go to `src/data/generated/`, its journey screenshots to
// `src/assets/screenshots/<journey>/`. The archive is untrusted input: only the files its manifest
// (`docs-export.json`) lists are written, every path is checked, and the manifest must name the
// release that was asked for. The SHA-256 of the archive is kept in `scorpion.json`, so
// `pnpm sync --check` notices a hand edit or a replaced release asset.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { unzipSync } from 'fflate';

export const EXPORT_REPOSITORY = 'scorpion-monitoring/scorpion';
export const EXPORT_ASSET = 'docs-export.zip';
/** The export format this script reads (`schemaVersion` in `docs-export.json`). */
export const SUPPORTED_SCHEMA = 1;

export const GENERATED_DIR = 'src/data/generated';
export const SCREENSHOT_DIR = 'src/assets/screenshots';
/** Files in GENERATED_DIR that sync does not own. */
const KEEP = new Set(['README.md', '.gitkeep']);

export interface ExportManifest {
  files: string[];
  profiles: string[];
  schemaVersion: number;
  scorpionVersion: string;
}

export interface ScorpionPin {
  documents: string;
  exportSha256?: string;
}

/** Where a file of the export goes, relative to the KB root; undefined for files the KB does not use. */
export function targetOf(file: string): string | undefined {
  if (/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)*\.json$/.test(file)) return `${GENERATED_DIR}/${file}`;
  if (/^openapi\/[a-z][a-z0-9-]*\.json$/.test(file)) return `${GENERATED_DIR}/${file}`;
  const shot = /^screenshots\/(j\d\d)\/(\d\d-[a-z0-9-]+\.(?:light|dark)\.png)$/.exec(file);
  if (shot) return `${SCREENSHOT_DIR}/${shot[1]}/${shot[2]}`;
  return undefined;
}

export function sha256(data: Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

export function releaseUrl(ref: string): string {
  return `https://github.com/${EXPORT_REPOSITORY}/releases/download/${ref}/${EXPORT_ASSET}`;
}

/**
 * Reads the archive and returns the files to write, keyed by their path in the KB.
 * Throws on anything unexpected rather than writing part of it.
 */
export function unpackExport(zip: Uint8Array, ref: string): Map<string, Uint8Array> {
  const entries = unzipSync(zip);
  const manifestBytes = entries['docs-export.json'];
  if (!manifestBytes) throw new Error(`${EXPORT_ASSET}: docs-export.json is missing.`);
  const manifest = JSON.parse(new TextDecoder().decode(manifestBytes)) as ExportManifest;

  if (manifest.schemaVersion !== SUPPORTED_SCHEMA) {
    throw new Error(
      `${EXPORT_ASSET}: schemaVersion ${manifest.schemaVersion} is not supported (expected ${SUPPORTED_SCHEMA}). Update scripts/lib/sync.ts.`,
    );
  }
  if (`v${manifest.scorpionVersion}` !== ref) {
    throw new Error(`${EXPORT_ASSET}: the export is for v${manifest.scorpionVersion}, not ${ref}.`);
  }

  const listed = new Set([...manifest.files, 'docs-export.json']);
  for (const name of Object.keys(entries)) {
    if (name.endsWith('/')) continue; // directory entries
    if (!listed.has(name)) throw new Error(`${EXPORT_ASSET}: ${name} is not in docs-export.json.`);
  }

  const out = new Map<string, Uint8Array>();
  for (const file of listed) {
    if (posix.normalize(file) !== file || file.startsWith('/') || file.includes('..')) {
      throw new Error(`${EXPORT_ASSET}: unsafe path ${JSON.stringify(file)}.`);
    }
    const data = entries[file];
    if (!data) throw new Error(`${EXPORT_ASSET}: ${file} is listed but missing.`);
    const target = targetOf(file);
    if (target === undefined) {
      throw new Error(
        `${EXPORT_ASSET}: ${file} has no place in the KB. Update targetOf() in scripts/lib/sync.ts.`,
      );
    }
    if (file.endsWith('.json')) JSON.parse(new TextDecoder().decode(data)); // must parse
    out.set(target, data);
  }
  return out;
}

function listFiles(dir: string, base = dir): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory()
      ? listFiles(join(dir, d.name), base)
      : [
          posix.join(
            ...join(dir, d.name)
              .slice(base.length + 1)
              .split(/[\\/]/),
          ),
        ],
  );
}

/** What sync owns on disk now, keyed by path relative to the KB root. */
export function ownedFiles(root: string): string[] {
  const generated = listFiles(join(root, GENERATED_DIR))
    .filter((f) => !KEEP.has(f))
    .map((f) => `${GENERATED_DIR}/${f}`);
  const shots = listFiles(join(root, SCREENSHOT_DIR)).map((f) => `${SCREENSHOT_DIR}/${f}`);
  return [...generated, ...shots];
}

/** Paths that differ between the unpacked export and the disk (missing, changed or extra). */
export function diffExport(root: string, files: Map<string, Uint8Array>): string[] {
  const problems: string[] = [];
  for (const [path, data] of files) {
    const abs = join(root, path);
    if (!existsSync(abs)) problems.push(`missing: ${path}`);
    else if (sha256(readFileSync(abs)) !== sha256(data)) problems.push(`changed: ${path}`);
  }
  for (const path of ownedFiles(root)) if (!files.has(path)) problems.push(`extra: ${path}`);
  return problems.sort();
}

/** Replaces everything sync owns with the unpacked export. */
export function writeExport(root: string, files: Map<string, Uint8Array>): void {
  for (const path of ownedFiles(root)) rmSync(join(root, path));
  for (const [path, data] of files) {
    const abs = join(root, path);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, data);
  }
}

export function readPin(root: string): ScorpionPin {
  return JSON.parse(readFileSync(join(root, 'scorpion.json'), 'utf8')) as ScorpionPin;
}

export function writePin(root: string, pin: ScorpionPin): void {
  writeFileSync(join(root, 'scorpion.json'), `${JSON.stringify(pin, null, 2)}\n`);
}

export type Fetcher = (url: string) => Promise<Uint8Array>;

export const httpFetch: Fetcher = async (url) => {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`GET ${url}: ${res.status} ${res.statusText}`);
  return new Uint8Array(await res.arrayBuffer());
};

export interface SyncResult {
  ref: string;
  sha256: string;
  files: number;
  /** Only with `check`: what differs. Empty means in sync. */
  problems: string[];
}

/**
 * `ref` defaults to the release in scorpion.json. With `check`, nothing is written: the result lists
 * what differs, including a SHA-256 that does not match the one in scorpion.json.
 */
export async function sync(
  root: string,
  options: { ref?: string; check?: boolean; fetcher?: Fetcher } = {},
): Promise<SyncResult> {
  const pin = readPin(root);
  const ref = options.ref ?? pin.documents;
  if (!/^v\d+\.\d+\.\d+$/.test(ref)) throw new Error(`--ref must be a release tag like v0.19.0`);
  const zip = await (options.fetcher ?? httpFetch)(releaseUrl(ref));
  const digest = sha256(zip);
  const files = unpackExport(zip, ref);

  if (options.check) {
    const problems = diffExport(root, files);
    if (ref !== pin.documents)
      problems.unshift(`scorpion.json documents ${pin.documents}, not ${ref}`);
    if (pin.exportSha256 !== digest) {
      problems.unshift(
        `scorpion.json exportSha256 is ${pin.exportSha256 ?? 'missing'}, the release asset is ${digest}`,
      );
    }
    return { ref, sha256: digest, files: files.size, problems };
  }

  writeExport(root, files);
  writePin(root, { documents: ref, exportSha256: digest });
  return { ref, sha256: digest, files: files.size, problems: [] };
}
