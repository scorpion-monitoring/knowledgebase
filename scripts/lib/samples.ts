// Tested code samples (ADR-0007 and its amendments). A fenced code block on a page under
// `src/content/docs/developer/`, `src/content/docs/modules/<m>/developer/` or `src/content/docs/admin/` that
// carries `sample="<group>"` in its meta is part of a sample group:
//
//   ```ts title="modules/kb-notes/module.ts" sample="notes"   → write this file (path in the working directory)
//   ```sh sample="notes"                                       → run these commands (bash, in the working directory)
//   ```sh sample="notes" background waitFor="http://…"         → start in the background, wait for the URL
//   ```sh sample="notes" cleanup                               → run when the group ends, also after a failure
//   ```sh sample="api-x" instance                              → an instance group, on any page (see below)
//   ```sh sample="api-w" instance write                        → an instance group that also gets WRITE_TOKEN
//
// The steps of a group run in page order. A developer group's working directory (the developer guide and the
// module sections' developer pages) is a checkout of the Scorpion release in scorpion.json; an administrator
// group's is a new empty directory, because an operator follows the page on a machine without a checkout. An
// instance group (every block marked `instance`, amendment of K4 S5) runs in a new empty directory too, with
// `SCORPION_URL` and `TOKEN` set to a shared instance of the pinned release that the runner starts
// (scripts/lib/instance.ts). An instance group whose blocks are all marked `write` as well (amendment of
// K5a S1) also gets `WRITE_TOKEN`, a token that may write measurements. A later file step with the same path replaces the file, so a tutorial can grow a
// file step by step. Every fence in a runnable language on a page that requires samples (`requiresSamples`)
// must belong to a group.

import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, normalize, relative } from 'node:path';
import { parse } from 'yaml';
import { frontmatterOf, listPages } from '../../src/data/pages';
import type { Instance } from './instance';

/** Languages whose fences are file samples, and must be samples on a page that requires them. */
export const RUNNABLE = new Set([
  'ts',
  'tsx',
  'js',
  'mjs',
  'json',
  'jsonc',
  'svelte',
  'yaml',
  'yml',
  'python',
  'py',
]);
/** Languages that make a fence a command step. */
export const SHELL = new Set(['sh', 'bash', 'shell']);
const MUST_BE_SAMPLE = new Set([...RUNNABLE, ...SHELL]);

/**
 * Administrator pages whose runnable blocks must all be samples (ADR-0007, amendment of 2026-12-02: the
 * install page only). Other administrator pages may carry samples, but need not.
 */
export const ADMIN_SAMPLE_PAGES = new Set(['admin/operate/install']);

/**
 * Whether the page with this slug is a developer page: in the developer guide, or in the developer folder of a
 * module section (ADR-0007, amendment of 2026-12-04: `modules/<m>/developer/` is held to the same rule).
 */
export function isDeveloperPage(slug: string): boolean {
  return slug.startsWith('developer/') || /^modules\/[^/]+\/developer\//.test(slug);
}

/** Whether every runnable block on the page with this slug must be a sample. */
export function requiresSamples(slug: string): boolean {
  return isDeveloperPage(slug) || ADMIN_SAMPLE_PAGES.has(slug);
}

/**
 * Where a group of this page runs: in the Scorpion checkout, in a new empty directory, or (an instance
 * group, which any page may have) in a new empty directory with a started instance. Undefined: the page
 * may carry no other group.
 */
export function workdirOf(slug: string, instance = false): SampleGroup['workdir'] | undefined {
  if (instance) return 'instance';
  if (isDeveloperPage(slug)) return 'scorpion';
  if (slug.startsWith('admin/')) return 'empty';
  return undefined;
}

/** The two variables an instance group's commands get, and the only inputs a reader sets. */
export const INSTANCE_VARIABLES = ['SCORPION_URL', 'TOKEN'] as const;
/** The variable a write group (`instance write`) gets in addition to `INSTANCE_VARIABLES`. */
export const WRITE_VARIABLE = 'WRITE_TOKEN';

export interface Fence {
  lang: string;
  meta: Record<string, string | true>;
  code: string;
  /** 1-based line of the opening fence. */
  line: number;
}

export type Step =
  | { kind: 'file'; path: string; content: string; line: number }
  | {
      kind: 'command';
      script: string;
      background: boolean;
      /** Runs when the group ends, whether it passed or not (for example `docker compose down`). */
      cleanup?: boolean;
      waitFor?: string;
      line: number;
    };

export interface SampleGroup {
  name: string;
  /** Page file, relative to the KB root. */
  page: string;
  /**
   * `scorpion`: the Scorpion checkout (developer pages, also in module sections); `empty`: a new empty
   * directory (administrator pages); `instance`: a new empty directory with `SCORPION_URL` and `TOKEN` of a
   * started instance (instance groups, on any page).
   */
  workdir: 'scorpion' | 'empty' | 'instance';
  /** An instance group whose blocks are marked `write`: its commands also get `WRITE_TOKEN`. */
  write?: boolean;
  steps: Step[];
}

export interface SampleProblem {
  file: string;
  message: string;
}

/** Parses `key="value"` and bare `key` pairs of a fence's meta string. */
export function parseMeta(meta: string): Record<string, string | true> {
  const out: Record<string, string | true> = {};
  for (const m of meta.matchAll(/([A-Za-z][\w-]*)(?:=(?:"([^"]*)"|'([^']*)'|(\S+)))?/g)) {
    out[m[1]!] = m[2] ?? m[3] ?? m[4] ?? true;
  }
  return out;
}

/** The fenced code blocks of a Markdown or MDX source, including indented ones (in lists, <Steps>). */
export function parseFences(source: string): Fence[] {
  const lines = source.split('\n');
  const fences: Fence[] = [];
  for (let i = 0; i < lines.length; i++) {
    const open = /^(\s*)(`{3,}|~{3,})([\w+-]*)\s*(.*)$/.exec(lines[i]!);
    if (!open) continue;
    const [, indent, marker, lang, meta] = open as unknown as [
      string,
      string,
      string,
      string,
      string,
    ];
    const body: string[] = [];
    let j = i + 1;
    const close = new RegExp(`^\\s*${marker[0] === '`' ? '`' : '~'}{${marker.length},}\\s*$`);
    while (j < lines.length && !close.test(lines[j]!)) {
      const l = lines[j]!;
      body.push(l.startsWith(indent) ? l.slice(indent.length) : l.trimStart());
      j++;
    }
    fences.push({
      lang: lang.toLowerCase(),
      meta: parseMeta(meta),
      code: body.join('\n'),
      line: i + 1,
    });
    i = j;
  }
  return fences;
}

function safePath(path: string): boolean {
  return !isAbsolute(path) && !normalize(path).startsWith('..') && normalize(path) === path;
}

/**
 * Sample groups of the published pages (developer and administrator groups, and instance groups on any
 * page), and every rule they break. Drafts are skipped: they describe unreleased behaviour and cannot run
 * against the pinned release.
 */
export function collectSamples(root: string): { groups: SampleGroup[]; problems: SampleProblem[] } {
  const docs = join(root, 'src/content/docs');
  const groups = new Map<string, SampleGroup>();
  const problems: SampleProblem[] = [];
  for (const p of listPages(docs)) {
    const source = readFileSync(p.file, 'utf8');
    const data = (parse(frontmatterOf(source)) ?? {}) as Record<string, unknown>;
    if (data.draft === true) continue;
    const file = relative(root, p.file);
    for (const f of parseFences(source)) {
      const at = `${file}:${f.line}`;
      const name = f.meta.sample;
      if (name === undefined) {
        if (MUST_BE_SAMPLE.has(f.lang) && requiresSamples(p.slug)) {
          problems.push({
            file: at,
            message: `a \`${f.lang}\` code block on this page must be a tested sample: add sample="<group>" (see CONTRIBUTING.md, "Code samples")`,
          });
        }
        continue;
      }
      if (name === true || !/^[a-z][a-z0-9-]*$/.test(name)) {
        problems.push({
          file: at,
          message: 'sample="…" needs a group name in lower-case kebab case',
        });
        continue;
      }
      const workdir = workdirOf(p.slug, f.meta.instance === true);
      if (!workdir) {
        problems.push({
          file: at,
          message:
            'a sample on this page must be an instance group: add instance (only developer and administrator pages run other groups)',
        });
        continue;
      }
      const write = f.meta.write === true;
      if (write && workdir !== 'instance') {
        problems.push({
          file: at,
          message: 'write is for instance groups only: add instance, or drop write',
        });
        continue;
      }
      let group = groups.get(name);
      if (!group) groups.set(name, (group = { name, page: file, workdir, write, steps: [] }));
      if (group.page !== file) {
        problems.push({
          file: at,
          message: `sample group "${name}" is already used on ${group.page}`,
        });
        continue;
      }
      if (group.workdir !== workdir) {
        problems.push({
          file: at,
          message: `sample group "${name}" mixes blocks with and without instance: mark every block of an instance group`,
        });
        continue;
      }
      if (group.write !== write) {
        problems.push({
          file: at,
          message: `sample group "${name}" mixes blocks with and without write: mark every block of a write group`,
        });
        continue;
      }
      if (SHELL.has(f.lang)) {
        const waitFor = typeof f.meta.waitFor === 'string' ? f.meta.waitFor : undefined;
        const cleanup = f.meta.cleanup === true;
        if (cleanup && (f.meta.background === true || waitFor)) {
          problems.push({
            file: at,
            message: 'a cleanup step runs in the foreground: drop background and waitFor',
          });
          continue;
        }
        group.steps.push({
          kind: 'command',
          script: f.code,
          background: f.meta.background === true,
          cleanup,
          waitFor,
          line: f.line,
        });
      } else {
        const path = f.meta.title;
        if (typeof path !== 'string' || !safePath(path)) {
          problems.push({
            file: at,
            message: 'a file sample needs title="<path relative to the working directory>"',
          });
          continue;
        }
        group.steps.push({ kind: 'file', path, content: `${f.code}\n`, line: f.line });
      }
    }
  }
  for (const g of groups.values()) {
    if (!g.steps.some((s) => s.kind === 'command' && !s.background && !s.cleanup)) {
      problems.push({
        file: g.page,
        message: `sample group "${g.name}" runs nothing: add a sh block that builds or tests it`,
      });
    }
  }
  return { groups: [...groups.values()], problems };
}

// ---------------------------------------------------------------------------------------------
// Runner

export interface RunOptions {
  /** The Scorpion checkout (the working directory of developer groups). */
  scorpion: string;
  /** Release the checkout must be at (`git describe --tags --exact-match`); undefined skips the check. */
  expectRef?: string;
  log?: (line: string) => void;
  /** Per command step; default 20 minutes. */
  timeoutMs?: number;
  /** For `waitFor`; default 5 minutes. */
  waitMs?: number;
  /**
   * Starts the shared instance of the instance groups (scripts/lib/instance.ts). Called once, before the
   * first instance group; the instance is stopped when the run ends, also after a failure.
   */
  startInstance?: () => Promise<Instance>;
  /** The started instance, for `runGroup` (set by `runSamples`). */
  instance?: Pick<Instance, 'url' | 'token' | 'writeToken'>;
}

export interface GroupResult {
  group: string;
  ok: boolean;
  /** Where it failed: page and line, and why. */
  failure?: string;
}

function git(dir: string, args: string[]) {
  return spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
}

export function checkoutRef(dir: string): string | undefined {
  const r = git(dir, ['describe', '--tags', '--exact-match', 'HEAD']);
  return r.status === 0 ? r.stdout.trim() : undefined;
}

/** Puts the checkout back as it was: tracked files restored, the paths the group created removed. */
function reset(dir: string, created: Set<string>): void {
  for (const p of created) rmSync(join(dir, p), { recursive: true, force: true });
  created.clear();
  if (existsSync(join(dir, '.git'))) {
    git(dir, ['checkout', '--', '.']);
    // -ff also removes a nested repository, such as a clone a sample made.
    git(dir, ['clean', '-ffdq']);
  }
}

/** The first path segment(s) of `path` that did not exist before, so a reset removes them. */
function firstMissing(dir: string, path: string): string | undefined {
  const parts = path.split('/');
  for (let i = 1; i <= parts.length; i++) {
    const prefix = parts.slice(0, i).join('/');
    if (!existsSync(join(dir, prefix))) return prefix;
  }
  return undefined;
}

function runCommand(
  dir: string,
  script: string,
  timeoutMs: number,
  log: (l: string) => void,
  env?: NodeJS.ProcessEnv,
) {
  return new Promise<{ code: number | null; output: string }>((resolveRun) => {
    const child = spawn('bash', ['-euo', 'pipefail', '-c', script], {
      cwd: dir,
      detached: true,
      env,
    });
    let output = '';
    const onData = (b: Buffer) => {
      const s = b.toString();
      output += s;
      for (const l of s.split('\n')) if (l) log(`    ${l}`);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    const timer = setTimeout(() => {
      output += `\n(timed out after ${timeoutMs / 1000} s)`;
      killGroup(child);
    }, timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolveRun({ code, output });
    });
  });
}

const groupAlive = (pid: number) => {
  try {
    process.kill(-pid, 0);
    return true;
  } catch {
    return false;
  }
};

function signalGroup(child: ChildProcess, signal: NodeJS.Signals): void {
  if (child.pid === undefined) return;
  try {
    process.kill(-child.pid, signal);
  } catch {
    /* already gone */
  }
}

/** Stops a command's whole process group and waits until it is gone (SIGKILL after `graceMs`). */
async function stopGroup(child: ChildProcess, graceMs = 15_000): Promise<void> {
  if (child.pid === undefined) return;
  const pid = child.pid;
  signalGroup(child, 'SIGTERM');
  const end = Date.now() + graceMs;
  while (groupAlive(pid) && Date.now() < end) await new Promise((r) => setTimeout(r, 250));
  if (!groupAlive(pid)) return;
  signalGroup(child, 'SIGKILL');
  const hardEnd = Date.now() + 5_000;
  while (groupAlive(pid) && Date.now() < hardEnd) await new Promise((r) => setTimeout(r, 250));
}

function killGroup(child: ChildProcess): void {
  signalGroup(child, 'SIGTERM');
  setTimeout(() => signalGroup(child, 'SIGKILL'), 10_000).unref();
}

async function waitForUrl(url: string, ms: number, alive: () => boolean): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (!alive()) return false;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5_000) });
      if (res.ok) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 1_000));
  }
  return false;
}

export async function runGroup(group: SampleGroup, options: RunOptions): Promise<GroupResult> {
  const log = options.log ?? (() => {});
  if (group.workdir === 'instance' && !options.instance) {
    return { group: group.name, ok: false, failure: `${group.page}: no instance was started` };
  }
  // An administrator or instance group starts in a new empty directory, which is removed when the group ends.
  const fresh = group.workdir !== 'scorpion';
  const dir = fresh ? mkdtempSync(join(tmpdir(), `kb-${group.workdir}-sample-`)) : options.scorpion;
  // An instance group's commands get the instance's address and a token, and nothing else from the runner;
  // a write group also gets the write token. A read group never sees it, so it cannot change the demo data
  // that other groups read.
  const env =
    group.workdir === 'instance'
      ? {
          ...process.env,
          SCORPION_URL: options.instance!.url,
          TOKEN: options.instance!.token,
          ...(group.write ? { [WRITE_VARIABLE]: options.instance!.writeToken } : {}),
        }
      : undefined;
  const timeoutMs = options.timeoutMs ?? 1_200_000;
  const created = new Set<string>();
  const background: ChildProcess[] = [];
  // The folders of the background logs; removed when the group ends (a failure quotes the log's tail).
  const logDirs: string[] = [];
  const cleanups: Extract<Step, { kind: 'command' }>[] = [];
  let result: GroupResult | undefined;
  const fail = (line: number, why: string): GroupResult => ({
    group: group.name,
    ok: false,
    failure: `${group.page}:${line}: ${why}`,
  });
  if (group.workdir === 'scorpion') reset(dir, created);
  try {
    for (const step of group.steps) {
      if (step.kind === 'file') {
        log(`  write ${step.path}`);
        const missing = firstMissing(dir, step.path);
        if (missing) created.add(missing);
        mkdirSync(dirname(join(dir, step.path)), { recursive: true });
        writeFileSync(join(dir, step.path), step.content);
        continue;
      }
      if (step.cleanup) {
        cleanups.push(step);
        continue;
      }
      log(`  $ ${step.script.split('\n').join('\n  $ ')}`);
      if (step.background) {
        // The output goes to a file, so a failure can show what the command said.
        const logDir = mkdtempSync(join(tmpdir(), 'kb-sample-'));
        logDirs.push(logDir);
        const logFile = join(logDir, 'background.log');
        const out = openSync(logFile, 'a');
        const child = spawn('bash', ['-euo', 'pipefail', '-c', step.script], {
          cwd: dir,
          detached: true,
          stdio: ['ignore', out, out],
          env,
        });
        closeSync(out);
        background.push(child);
        if (step.waitFor) {
          const up = await waitForUrl(
            step.waitFor,
            options.waitMs ?? 300_000,
            () => child.exitCode === null,
          );
          if (!up) {
            const tail = readFileSync(logFile, 'utf8').split('\n').slice(-40).join('\n');
            const state =
              child.exitCode === null ? 'still running' : `exited with ${child.exitCode}`;
            return fail(
              step.line,
              `${step.waitFor} did not answer (the command ${state})\n${tail}`,
            );
          }
        }
        continue;
      }
      const r = await runCommand(dir, step.script, timeoutMs, log, env);
      if (r.code !== 0) {
        return fail(
          step.line,
          `exit code ${r.code}\n${r.output.split('\n').slice(-30).join('\n')}`,
        );
      }
    }
    return (result = { group: group.name, ok: true });
  } finally {
    // Wait until every background process has gone, so that the next group finds its ports free.
    await Promise.all(background.map((child) => stopGroup(child)));
    for (const d of logDirs) rmSync(d, { recursive: true, force: true });
    // Cleanup steps run in page order, after a failure too; a failing one fails a group that passed.
    for (const step of cleanups) {
      log(`  (cleanup) $ ${step.script.split('\n').join('\n  $ ')}`);
      const r = await runCommand(dir, step.script, timeoutMs, log, env);
      if (r.code !== 0 && result?.ok) {
        result.ok = false;
        result.failure = `${group.page}:${step.line}: cleanup exit code ${r.code}\n${r.output.split('\n').slice(-30).join('\n')}`;
      }
    }
    if (fresh) rmSync(dir, { recursive: true, force: true });
    else reset(dir, created);
  }
}

export async function runSamples(
  groups: SampleGroup[],
  options: RunOptions,
): Promise<GroupResult[]> {
  if (options.expectRef !== undefined) {
    const ref = checkoutRef(options.scorpion);
    if (ref !== options.expectRef) {
      throw new Error(
        `${options.scorpion} is at ${ref ?? 'no release tag'}, not ${options.expectRef} (scorpion.json). Check out the pinned release.`,
      );
    }
  }
  const results: GroupResult[] = [];
  let instance: Instance | undefined;
  let instanceError: string | undefined;
  try {
    for (const g of groups) {
      options.log?.(`sample group "${g.name}" (${g.page})`);
      if (g.workdir === 'instance' && !instance && !instanceError) {
        if (!options.startInstance) {
          instanceError = 'no instance fixture was given (RunOptions.startInstance)';
        } else {
          try {
            instance = await options.startInstance();
          } catch (e) {
            instanceError = `the instance did not start: ${(e as Error).message}`;
          }
        }
      }
      if (g.workdir === 'instance' && instanceError) {
        results.push({ group: g.name, ok: false, failure: `${g.page}: ${instanceError}` });
        continue;
      }
      results.push(await runGroup(g, { ...options, instance }));
    }
  } finally {
    await instance?.stop();
  }
  return results;
}

export function readDocumentedRef(root: string): string {
  return (JSON.parse(readFileSync(join(root, 'scorpion.json'), 'utf8')) as { documents: string })
    .documents;
}
