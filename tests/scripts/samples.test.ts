import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  collectSamples,
  parseFences,
  parseMeta,
  requiresSamples,
  runGroup,
  runSamples,
  workdirOf,
} from '../../scripts/lib/samples';

const fm = (extra = '') =>
  `---\ntitle: T\ndescription: d\npageType: how-to\naudience: developer\n${extra}---\n`;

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

function site(pages: Record<string, string>): string {
  const root = temp('kb-samples-');
  for (const [path, body] of Object.entries(pages)) {
    const file = join(root, 'src/content/docs', path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  return root;
}

/** A git repository with one commit and a tag, standing in for the Scorpion checkout. */
function checkout(tag = 'v0.19.0'): string {
  const dir = temp('kb-scorpion-');
  writeFileSync(join(dir, 'README.md'), 'tracked\n');
  const git = (...args: string[]) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
  git('init', '-q');
  git('-c', 'user.name=t', '-c', 'user.email=t@example.org', 'add', '.');
  git('-c', 'user.name=t', '-c', 'user.email=t@example.org', 'commit', '-qm', 'init');
  git('tag', tag);
  return dir;
}

/** The runner's background log folders (`kb-sample-…`) in the temporary directory. */
const logFolders = () => new Set(readdirSync(tmpdir()).filter((n) => n.startsWith('kb-sample-')));
const added = (before: Set<string>) => [...logFolders()].filter((n) => !before.has(n));

const fence = (lang: string, meta: string, code: string) =>
  `\`\`\`${lang} ${meta}\n${code}\n\`\`\`\n`;

describe('parseMeta and parseFences', () => {
  it('reads quoted, bare and unquoted attributes', () => {
    expect(parseMeta('title="a/b.ts" sample="x" background waitFor=http://h/')).toEqual({
      title: 'a/b.ts',
      sample: 'x',
      background: true,
      waitFor: 'http://h/',
    });
  });
  it('finds indented fences inside lists and strips the indentation', () => {
    const src =
      'Intro\n\n1. Step\n\n   ```ts title="a.ts" sample="g"\n   const a = 1;\n     nested();\n   ```\n';
    const [f] = parseFences(src);
    expect(f).toMatchObject({ lang: 'ts', line: 5, code: 'const a = 1;\n  nested();' });
  });
  it('does not treat a longer fence inside as the end', () => {
    const src = '````md\n```ts\nx\n```\n````\n';
    expect(parseFences(src)).toHaveLength(1);
  });
});

describe('collectSamples', () => {
  it('groups steps in page order and skips other sections and drafts', () => {
    const root = site({
      'developer/a.mdx':
        fm() +
        fence('ts', 'title="modules/x/a.ts" sample="g"', 'export {};') +
        fence('sh', 'sample="g"', 'node -e 1') +
        fence('text', '', 'output is not code'),
      'developer/draft.mdx': fm('draft: true\n') + fence('ts', '', 'ignored'),
      'user/b.mdx': fm() + fence('ts', '', 'not a developer page'),
    });
    const { groups, problems } = collectSamples(root);
    expect(problems).toEqual([]);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.steps.map((s) => s.kind)).toEqual(['file', 'command']);
  });
  it('rejects runnable code that is not a sample', () => {
    const root = site({ 'developer/a.mdx': fm() + fence('json', '', '{}') });
    expect(collectSamples(root).problems[0]!.message).toMatch(/must be a tested sample/);
  });
  it('rejects a file sample without a safe path, a group on two pages and a group that runs nothing', () => {
    const root = site({
      'developer/a.mdx':
        fm() +
        fence('ts', 'sample="g"', 'x') +
        fence('ts', 'title="../escape.ts" sample="g"', 'x') +
        fence('ts', 'title="ok.ts" sample="g"', 'x'),
      'developer/b.mdx': fm() + fence('sh', 'sample="g"', 'true'),
    });
    const messages = collectSamples(root).problems.map((p) => p.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/needs title=/),
        expect.stringMatching(/already used on/),
        expect.stringMatching(/runs nothing/),
      ]),
    );
  });
});

describe('runGroup', () => {
  const page = 'src/content/docs/developer/a.mdx';
  it('writes files, runs commands and leaves the checkout clean', async () => {
    const dir = checkout();
    const result = await runGroup(
      {
        name: 'ok',
        page,
        workdir: 'scorpion',
        steps: [
          {
            kind: 'file',
            path: 'modules/kb-x/check.mjs',
            content: 'console.log("ran");\n',
            line: 1,
          },
          { kind: 'file', path: 'README.md', content: 'changed\n', line: 2 },
          {
            kind: 'command',
            script: 'node modules/kb-x/check.mjs\ngrep -q changed README.md',
            background: false,
            line: 3,
          },
        ],
      },
      { scorpion: dir },
    );
    expect(result).toEqual({ group: 'ok', ok: true });
    expect(existsSync(join(dir, 'modules'))).toBe(false);
    expect(readFileSync(join(dir, 'README.md'), 'utf8')).toBe('tracked\n');
  });
  it('removes a repository that a command cloned into the checkout', async () => {
    const dir = checkout();
    const result = await runGroup(
      {
        name: 'clone',
        page,
        workdir: 'scorpion',
        steps: [
          {
            kind: 'command',
            script: 'git init -q nested && touch nested/file',
            background: false,
            line: 1,
          },
        ],
      },
      { scorpion: dir },
    );
    expect(result.ok).toBe(true);
    expect(existsSync(join(dir, 'nested'))).toBe(false);
  });
  it('fails with the page line when a command fails', async () => {
    const dir = checkout();
    const result = await runGroup(
      {
        name: 'broken',
        page,
        workdir: 'scorpion',
        steps: [
          {
            kind: 'file',
            path: 'check.mjs',
            content: 'throw new Error("sample broke");\n',
            line: 7,
          },
          { kind: 'command', script: 'node check.mjs', background: false, line: 9 },
        ],
      },
      { scorpion: dir },
    );
    expect(result.ok).toBe(false);
    expect(result.failure).toMatch(/a\.mdx:9: exit code 1/);
    expect(result.failure).toMatch(/sample broke/);
    expect(existsSync(join(dir, 'check.mjs'))).toBe(false);
  });
  it('starts a background command, waits for its URL and stops it', async () => {
    const dir = checkout();
    const probe = createServer();
    await new Promise<void>((r) => probe.listen(0, r));
    const port = (probe.address() as { port: number }).port;
    probe.close();
    const server = `require("http").createServer((q,s)=>s.end("ok")).listen(${port})`;
    const before = logFolders();
    const result = await runGroup(
      {
        name: 'bg',
        page,
        workdir: 'scorpion',
        steps: [
          {
            kind: 'command',
            script: `node -e '${server}'`,
            background: true,
            waitFor: `http://127.0.0.1:${port}/`,
            line: 1,
          },
          {
            kind: 'command',
            script: `curl -fsS http://127.0.0.1:${port}/`,
            background: false,
            line: 2,
          },
        ],
      },
      { scorpion: dir, waitMs: 20_000 },
    );
    expect(result).toEqual({ group: 'bg', ok: true });
    expect(added(before), 'the folder of the background log is removed').toEqual([]);
  }, 30_000);
});

describe('runGroup with a background command that dies', () => {
  it('reports the command output and that it exited', async () => {
    const dir = checkout();
    const before = logFolders();
    const result = await runGroup(
      {
        name: 'dies',
        page: 'src/content/docs/developer/a.mdx',
        workdir: 'scorpion',
        steps: [
          {
            kind: 'command',
            script: 'echo "port 3000 is already in use" >&2; exit 3',
            background: true,
            waitFor: 'http://127.0.0.1:9/',
            line: 4,
          },
          { kind: 'command', script: 'true', background: false, line: 5 },
        ],
      },
      { scorpion: dir, waitMs: 10_000 },
    );
    expect(result.ok).toBe(false);
    expect(result.failure).toMatch(
      /a\.mdx:4: http:\/\/127\.0\.0\.1:9\/ did not answer \(the command exited with 3\)/,
    );
    expect(result.failure).toMatch(/port 3000 is already in use/);
    // The failure quotes the log, so the log's folder goes too.
    expect(added(before)).toEqual([]);
  }, 20_000);
});

describe('administrator samples (ADR-0007 amendment)', () => {
  it('requires samples on the install page only, and collects samples on other admin pages', () => {
    const root = site({
      'admin/operate/install.mdx':
        fm() +
        fence('yaml', 'title="compose.yaml" sample="install"', 'services: {}') +
        fence('sh', 'sample="install"', 'docker compose config') +
        fence('sh', 'sample="install" cleanup', 'docker compose down') +
        fence('sh', '', 'echo not a sample'),
      'admin/operate/proxy.mdx': fm() + fence('sh', '', 'echo checked by hand'),
      'admin/operate/worker.mdx':
        fm() + fence('sh', 'sample="worker"', 'true') + fence('yaml', '', 'a: 1'),
    });
    const { groups, problems } = collectSamples(root);
    expect(problems.map((p) => p.file)).toEqual(['src/content/docs/admin/operate/install.mdx:16']);
    expect(problems[0]!.message).toMatch(/must be a tested sample/);
    const install = groups.find((g) => g.name === 'install')!;
    expect(install.workdir).toBe('empty');
    expect(install.steps.map((s) => s.kind === 'command' && s.cleanup)).toEqual([
      false,
      false,
      true,
    ]);
    expect(groups.find((g) => g.name === 'worker')!.workdir).toBe('empty');
  });
  it('does not count a cleanup step as the command that tests the group', () => {
    const root = site({
      'admin/operate/install.mdx': fm() + fence('sh', 'sample="install" cleanup', 'true'),
    });
    expect(collectSamples(root).problems[0]!.message).toMatch(/runs nothing/);
  });
  it('runs in a new empty directory, runs cleanup after a failure and removes the directory', async () => {
    const marker = join(temp('kb-cleanup-'), 'ran');
    const result = await runGroup(
      {
        name: 'admin',
        page: 'src/content/docs/admin/operate/install.mdx',
        workdir: 'empty',
        steps: [
          { kind: 'file', path: 'compose.yaml', content: 'services: {}\n', line: 1 },
          {
            kind: 'command',
            script: `test "$(ls)" = compose.yaml\npwd > ${JSON.stringify(marker)}`,
            background: false,
            line: 2,
          },
          {
            kind: 'command',
            script: `echo cleaned >> ${JSON.stringify(marker)}`,
            background: false,
            cleanup: true,
            line: 3,
          },
          { kind: 'command', script: 'exit 4', background: false, line: 4 },
        ],
      },
      { scorpion: '/nonexistent' },
    );
    expect(result.ok).toBe(false);
    expect(result.failure).toMatch(/install\.mdx:4: exit code 4/);
    const [workdir, cleaned] = readFileSync(marker, 'utf8').trim().split('\n');
    expect(cleaned).toBe('cleaned');
    expect(existsSync(workdir!)).toBe(false);
  });
  it('fails a group that passed when its cleanup fails', async () => {
    const result = await runGroup(
      {
        name: 'admin',
        page: 'src/content/docs/admin/operate/install.mdx',
        workdir: 'empty',
        steps: [
          { kind: 'command', script: 'exit 5', background: false, cleanup: true, line: 7 },
          { kind: 'command', script: 'true', background: false, line: 8 },
        ],
      },
      { scorpion: '/nonexistent' },
    );
    expect(result.ok).toBe(false);
    expect(result.failure).toMatch(/install\.mdx:7: cleanup exit code 5/);
  });
});

describe('runSamples', () => {
  it('refuses a checkout that is not at the pinned release', async () => {
    const dir = checkout('v0.18.0');
    await expect(runSamples([], { scorpion: dir, expectRef: 'v0.19.0' })).rejects.toThrow(
      /at v0.18.0, not v0.19.0/,
    );
  });
});

describe('module developer samples (ADR-0007 amendment of 2026-12-04)', () => {
  it('treats a page under modules/<m>/developer/ as a developer page', () => {
    expect(requiresSamples('modules/registry-services/developer/contribute-a-facet')).toBe(true);
    expect(workdirOf('modules/registry-services/developer/contribute-a-facet')).toBe('scorpion');
    // The other folders of a module section are not developer pages.
    expect(requiresSamples('modules/registry-services/admin/service-form')).toBe(false);
    expect(workdirOf('modules/registry-services/user/publish-a-service')).toBeUndefined();
    expect(requiresSamples('modules/registry-services/index')).toBe(false);
    // A folder that only ends in "developer" is not one.
    expect(requiresSamples('modules/x/not-developer/page')).toBe(false);
  });
  it('collects a group of a module developer page in the Scorpion checkout and requires every block', () => {
    const root = site({
      'modules/registry-services/developer/a.mdx':
        fm() +
        fence('ts', 'title="modules/howto-x/module.ts" sample="howto-x"', 'export {};') +
        fence('sh', 'sample="howto-x"', 'pnpm test --filter @scorpion/howto-x') +
        fence('json', '', '{}'),
      'modules/registry-services/user/b.mdx': fm() + fence('sh', '', 'echo a user page'),
    });
    const { groups, problems } = collectSamples(root);
    expect(groups.map((g) => [g.name, g.workdir])).toEqual([['howto-x', 'scorpion']]);
    expect(problems.map((p) => p.file)).toEqual([
      'src/content/docs/modules/registry-services/developer/a.mdx:13',
    ]);
    expect(problems[0]!.message).toMatch(/must be a tested sample/);
  });
});

describe('instance samples (ADR-0007 amendment of K4 S5)', () => {
  it('collects instance groups on any page, with Python as a file language', () => {
    const root = site({
      'modules/public-api/user/call.mdx':
        fm() + fence('sh', 'sample="call" instance', 'curl -f "$SCORPION_URL/api/v1/services"'),
      'developer/api/a.mdx':
        fm() +
        fence('python', 'title="list.py" sample="api-list" instance', 'print(1)') +
        fence('sh', 'sample="api-list" instance', 'python3 list.py'),
    });
    const { groups, problems } = collectSamples(root);
    expect(problems).toEqual([]);
    expect(groups.map((g) => [g.name, g.workdir, g.steps.map((s) => s.kind)])).toEqual([
      ['api-list', 'instance', ['file', 'command']],
      ['call', 'instance', ['command']],
    ]);
    expect(workdirOf('user/how-to/inbox', true)).toBe('instance');
    expect(workdirOf('user/how-to/inbox')).toBeUndefined();
  });
  it('requires Python and shell blocks on a developer page to be samples', () => {
    const root = site({
      'developer/api/a.mdx':
        fm() +
        fence('python', '', 'print(1)') +
        fence('py', '', 'print(2)') +
        fence('sh', '', 'curl x'),
    });
    expect(collectSamples(root).problems.map((p) => p.message)).toEqual([
      expect.stringMatching(/`python` code block on this page must be a tested sample/),
      expect.stringMatching(/`py` code block on this page must be a tested sample/),
      expect.stringMatching(/`sh` code block on this page must be a tested sample/),
    ]);
  });
  it('refuses a sample that is not an instance group on a page outside developer and admin', () => {
    const root = site({ 'user/a.mdx': fm() + fence('sh', 'sample="x"', 'true') });
    expect(collectSamples(root).problems[0]!.message).toMatch(/must be an instance group/);
  });
  it('refuses a group that mixes blocks with and without instance', () => {
    const root = site({
      'developer/api/a.mdx':
        fm() +
        fence('sh', 'sample="api-x" instance', 'true') +
        fence('sh', 'sample="api-x"', 'true'),
    });
    expect(collectSamples(root).problems[0]!.message).toMatch(
      /mixes blocks with and without instance/,
    );
  });
  it('runs an instance group in a new empty directory with SCORPION_URL and TOKEN', async () => {
    const marker = join(temp('kb-instance-'), 'seen');
    const result = await runGroup(
      {
        name: 'api',
        page: 'src/content/docs/developer/api/a.mdx',
        workdir: 'instance',
        steps: [
          { kind: 'file', path: 'show.py', content: 'print("py")\n', line: 1 },
          {
            kind: 'command',
            script: `test "$(ls)" = show.py\necho "$SCORPION_URL $TOKEN $(pwd)" > ${JSON.stringify(marker)}`,
            background: false,
            line: 2,
          },
        ],
      },
      {
        scorpion: '/nonexistent',
        instance: { url: 'http://localhost:9', token: 'scp_x', writeToken: 'scp_w' },
      },
    );
    expect(result).toEqual({ group: 'api', ok: true });
    const [url, token, dir] = readFileSync(marker, 'utf8').trim().split(' ');
    expect([url, token]).toEqual(['http://localhost:9', 'scp_x']);
    expect(existsSync(dir!)).toBe(false);
  });
  it('gives WRITE_TOKEN to a write group only (ADR-0007 amendment of K5a S1)', async () => {
    const out = mkdtempSync(join(tmpdir(), 'kb-instance-'));
    try {
      const group = (name: string, write: boolean) => ({
        name,
        page: 'src/content/docs/developer/api/a.mdx',
        workdir: 'instance' as const,
        write,
        steps: [
          {
            kind: 'command' as const,
            script: `echo "\${WRITE_TOKEN-unset} $TOKEN" > ${JSON.stringify(join(out, name))}`,
            background: false,
            line: 1,
          },
        ],
      });
      const instance = { url: 'http://localhost:9', token: 'scp_x', writeToken: 'scp_w' };
      for (const [name, write] of [
        ['read', false],
        ['write', true],
      ] as const) {
        expect(await runGroup(group(name, write), { scorpion: '/nonexistent', instance })).toEqual({
          group: name,
          ok: true,
        });
      }
      expect(readFileSync(join(out, 'read'), 'utf8').trim()).toBe('unset scp_x');
      expect(readFileSync(join(out, 'write'), 'utf8').trim()).toBe('scp_w scp_x');
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
  it('collects a write group and refuses write without instance or on some blocks only', () => {
    const roots = [
      site({
        'developer/api/a.mdx':
          fm() +
          fence('sh', 'sample="api-w" instance write', 'true') +
          fence('sh', 'sample="api-r" instance', 'true'),
      }),
      site({ 'developer/api/a.mdx': fm() + fence('sh', 'sample="api-w" write', 'true') }),
      site({
        'developer/api/a.mdx':
          fm() +
          fence('sh', 'sample="api-w" instance write', 'true') +
          fence('sh', 'sample="api-w" instance', 'true'),
      }),
    ];
    try {
      const ok = collectSamples(roots[0]!);
      expect(ok.problems).toEqual([]);
      expect(ok.groups.map((g) => [g.name, g.write])).toEqual([
        ['api-w', true],
        ['api-r', false],
      ]);
      expect(collectSamples(roots[1]!).problems[0]!.message).toMatch(
        /write is for instance groups only/,
      );
      expect(collectSamples(roots[2]!).problems[0]!.message).toMatch(
        /mixes blocks with and without write/,
      );
    } finally {
      for (const r of roots) rmSync(r, { recursive: true, force: true });
    }
  });
  it('fails an instance group when no instance was started', async () => {
    const result = await runGroup(
      { name: 'api', page: 'p.mdx', workdir: 'instance', steps: [] },
      { scorpion: '/nonexistent' },
    );
    expect(result.failure).toMatch(/no instance was started/);
  });
  it('starts one instance before the first instance group and stops it after the run', async () => {
    const events: string[] = [];
    const cmd = (script: string) => ({
      kind: 'command' as const,
      script,
      background: false,
      line: 1,
    });
    const groups: Parameters<typeof runSamples>[0] = [
      { name: 'admin', page: 'a.mdx', workdir: 'empty', steps: [cmd('true')] },
      { name: 'one', page: 'b.mdx', workdir: 'instance', steps: [cmd('test -n "$TOKEN"')] },
      { name: 'two', page: 'c.mdx', workdir: 'instance', steps: [cmd('exit 3')] },
    ];
    const results = await runSamples(groups, {
      scorpion: '/nonexistent',
      log: (l) => l.startsWith('sample group') && events.push(l.split('"')[1]!),
      startInstance: async () => {
        events.push('start');
        return {
          url: 'http://localhost:9',
          token: 'scp_x',
          writeToken: 'scp_w',
          stop: async () => void events.push('stop'),
        };
      },
    });
    expect(results.map((r) => r.ok)).toEqual([true, true, false]);
    expect(events).toEqual(['admin', 'one', 'start', 'two', 'stop']);
  });
  it('fails only the instance groups when the instance does not start', async () => {
    const cmd = { kind: 'command' as const, script: 'true', background: false, line: 1 };
    const results = await runSamples(
      [
        { name: 'one', page: 'b.mdx', workdir: 'instance', steps: [cmd] },
        { name: 'admin', page: 'a.mdx', workdir: 'empty', steps: [cmd] },
      ],
      {
        scorpion: '/nonexistent',
        startInstance: async () => {
          throw new Error('pull denied');
        },
      },
    );
    expect(results.map((r) => [r.group, r.ok])).toEqual([
      ['one', false],
      ['admin', true],
    ]);
    expect(results[0]!.failure).toMatch(/the instance did not start: pull denied/);
  });
});
