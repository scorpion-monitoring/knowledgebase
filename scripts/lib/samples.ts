// Developer-guide code samples (ADR-0007). A fenced code block on a page under
// `src/content/docs/developer/` that carries `sample="<group>"` in its meta is part of a sample group:
//
//   ```ts title="modules/kb-notes/module.ts" sample="notes"   → write this file (path in the Scorpion checkout)
//   ```sh sample="notes"                                       → run these commands (bash, in the checkout root)
//   ```sh sample="notes" background waitFor="http://…"         → start in the background, wait for the URL
//
// The steps of a group run in page order against a checkout of the Scorpion release in scorpion.json.
// A later file step with the same path replaces the file, so a tutorial can grow a file step by step.
// Every fence in a runnable language on a developer page must belong to a group (`checkSamples`).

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

/** Languages whose fences must be samples on developer pages. */
export const RUNNABLE = new Set(['ts', 'tsx', 'js', 'mjs', 'json', 'jsonc', 'svelte']);
/** Languages that make a fence a command step. */
export const SHELL = new Set(['sh', 'bash', 'shell']);
const MUST_BE_SAMPLE = new Set([...RUNNABLE, ...SHELL]);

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
      waitFor?: string;
      line: number;
    };

export interface SampleGroup {
  name: string;
  /** Page file, relative to the KB root. */
  page: string;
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
 * Sample groups of the published developer pages, and every rule they break. Drafts are skipped:
 * they describe unreleased behaviour and cannot run against the pinned release.
 */
export function collectSamples(root: string): { groups: SampleGroup[]; problems: SampleProblem[] } {
  const docs = join(root, 'src/content/docs');
  const groups = new Map<string, SampleGroup>();
  const problems: SampleProblem[] = [];
  for (const p of listPages(docs)) {
    if (!p.slug.startsWith('developer/')) continue;
    const source = readFileSync(p.file, 'utf8');
    const data = (parse(frontmatterOf(source)) ?? {}) as Record<string, unknown>;
    if (data.draft === true) continue;
    const file = relative(root, p.file);
    for (const f of parseFences(source)) {
      const at = `${file}:${f.line}`;
      const name = f.meta.sample;
      if (name === undefined) {
        if (MUST_BE_SAMPLE.has(f.lang)) {
          problems.push({
            file: at,
            message: `a \`${f.lang}\` code block on a developer page must be a tested sample: add sample="<group>" (see CONTRIBUTING.md, "Code samples")`,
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
      let group = groups.get(name);
      if (!group) groups.set(name, (group = { name, page: file, steps: [] }));
      if (group.page !== file) {
        problems.push({
          file: at,
          message: `sample group "${name}" is already used on ${group.page}`,
        });
        continue;
      }
      if (SHELL.has(f.lang)) {
        const waitFor = typeof f.meta.waitFor === 'string' ? f.meta.waitFor : undefined;
        group.steps.push({
          kind: 'command',
          script: f.code,
          background: f.meta.background === true,
          waitFor,
          line: f.line,
        });
      } else {
        const path = f.meta.title;
        if (typeof path !== 'string' || !safePath(path)) {
          problems.push({
            file: at,
            message: 'a file sample needs title="<path relative to the Scorpion checkout>"',
          });
          continue;
        }
        group.steps.push({ kind: 'file', path, content: `${f.code}\n`, line: f.line });
      }
    }
  }
  for (const g of groups.values()) {
    if (!g.steps.some((s) => s.kind === 'command' && !s.background)) {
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
  /** The Scorpion checkout. */
  scorpion: string;
  /** Release the checkout must be at (`git describe --tags --exact-match`); undefined skips the check. */
  expectRef?: string;
  log?: (line: string) => void;
  /** Per command step; default 20 minutes. */
  timeoutMs?: number;
  /** For `waitFor`; default 5 minutes. */
  waitMs?: number;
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

function runCommand(dir: string, script: string, timeoutMs: number, log: (l: string) => void) {
  return new Promise<{ code: number | null; output: string }>((resolveRun) => {
    const child = spawn('bash', ['-euo', 'pipefail', '-c', script], { cwd: dir, detached: true });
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
  const { scorpion: dir } = options;
  const log = options.log ?? (() => {});
  const created = new Set<string>();
  const background: ChildProcess[] = [];
  const fail = (line: number, why: string): GroupResult => ({
    group: group.name,
    ok: false,
    failure: `${group.page}:${line}: ${why}`,
  });
  reset(dir, created);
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
      log(`  $ ${step.script.split('\n').join('\n  $ ')}`);
      if (step.background) {
        // The output goes to a file, so a failure can show what the command said.
        const logFile = join(mkdtempSync(join(tmpdir(), 'kb-sample-')), 'background.log');
        const out = openSync(logFile, 'a');
        const child = spawn('bash', ['-euo', 'pipefail', '-c', step.script], {
          cwd: dir,
          detached: true,
          stdio: ['ignore', out, out],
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
      const r = await runCommand(dir, step.script, options.timeoutMs ?? 1_200_000, log);
      if (r.code !== 0) {
        return fail(
          step.line,
          `exit code ${r.code}\n${r.output.split('\n').slice(-30).join('\n')}`,
        );
      }
    }
    return { group: group.name, ok: true };
  } finally {
    // Wait until every background process has gone, so that the next group finds its ports free.
    await Promise.all(background.map((child) => stopGroup(child)));
    reset(dir, created);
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
  for (const g of groups) {
    options.log?.(`sample group "${g.name}" (${g.page})`);
    results.push(await runGroup(g, options));
  }
  return results;
}

export function readDocumentedRef(root: string): string {
  return (JSON.parse(readFileSync(join(root, 'scorpion.json'), 'utf8')) as { documents: string })
    .documents;
}
