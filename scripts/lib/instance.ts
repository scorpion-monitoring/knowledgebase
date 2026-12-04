// The shared instance of the instance sample groups (ADR-0007, amendment of K4 S5).
//
// It starts the published `full` image of the release in scorpion.json the way the install page does: the
// Compose file and the command line of the server's CLI come from the install page's sample group
// (`admin/operate/install`), so a change there changes this instance too. Then it fills the instance with
// `scorpion seed --demo` and a random `SCORPION_DEMO_PASSWORD`, signs in as `demo-user` through the internal
// routes and creates two tokens: one with the v1 read scopes (`TOKEN`) and one with the v1 write scopes and
// the read scope of their modules (`WRITE_TOKEN`, amendment of K5a S1, for the groups marked `write`). Who
// may write is still checked at every call: `demo-user` is an approved member of one demo provider, so the
// write token can write the values of that provider's services only. The instance runs in its own Compose project with no
// published database port and the web server on a free loopback port, so it can run next to other stacks.
//
// The internal routes used here (sign-in and token creation) are no contract of Scorpion. A release that
// changes them fails the samples job of the pull request that moves scorpion.json to it, where this file is
// fixed.

import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse, stringify } from 'yaml';
import { readGenerated } from '../../src/lib/generated';
import { collectSamples } from './samples';

export interface Instance {
  /** The address of the instance, without a trailing slash (`http://localhost:41234`). */
  url: string;
  /** A personal access token of `demo-user` with the v1 read scopes. */
  token: string;
  /** A personal access token of `demo-user` with the v1 write scopes (see `v1WriteScopes`). */
  writeToken: string;
  /** Stops the instance and removes its volumes. */
  stop(): Promise<void>;
}

export const INSTANCE_PROJECT = 'kb-samples-api';
const INSTALL_PAGE = 'src/content/docs/admin/operate/install.mdx';
const INSTALL_GROUP = 'install';

/** How the instance is started, taken from the install page's sample group. */
export interface InstallRecipe {
  /** The install page's Compose file, as on the page. */
  compose: string;
  /** The Compose service that runs Scorpion. */
  service: string;
  /** The command line of the server's CLI inside the container (`node apps/server/src/cli.ts`). */
  cli: string;
}

/** Reads the Compose file and the CLI command line of the install page's sample group. */
export function installRecipe(root: string): InstallRecipe {
  const group = collectSamples(root).groups.find(
    (g) => g.name === INSTALL_GROUP && g.page === INSTALL_PAGE,
  );
  if (!group) throw new Error(`${INSTALL_PAGE} has no sample group "${INSTALL_GROUP}"`);
  const file = group.steps.find((s) => s.kind === 'file' && s.path === 'compose.yaml');
  if (!file || file.kind !== 'file') throw new Error(`${INSTALL_PAGE}: no compose.yaml sample`);
  // The first administrator is created with the server's CLI inside the container.
  for (const s of group.steps) {
    if (s.kind !== 'command') continue;
    const m = /docker compose exec -T (\S+) (.+?) create-admin\b/.exec(s.script);
    if (m) return { compose: file.content, service: m[1]!, cli: m[2]! };
  }
  throw new Error(
    `${INSTALL_PAGE}: no "docker compose exec -T <service> <cli> create-admin" command`,
  );
}

/**
 * The install page's Compose file for the instance fixture: the Scorpion service publishes its web server on
 * `127.0.0.1:<port>` instead of the install page's fixed port, and no other service publishes a port.
 */
export function instanceCompose(recipe: InstallRecipe, port: number): string {
  const doc = parse(recipe.compose) as { services?: Record<string, Record<string, unknown>> };
  const services = doc.services ?? {};
  const scorpion = services[recipe.service];
  if (!scorpion) throw new Error(`the install Compose file has no service "${recipe.service}"`);
  const published = (scorpion.ports as string[] | undefined) ?? [];
  if (published.length !== 1) {
    throw new Error(
      `the service "${recipe.service}" must publish exactly one port on the install page`,
    );
  }
  const containerPort = String(published[0]).split(':').at(-1);
  for (const [name, service] of Object.entries(services)) {
    if (name !== recipe.service) delete service.ports;
  }
  scorpion.ports = [`127.0.0.1:${port}:${containerPort}`];
  return stringify(doc);
}

/** The v1 read scopes: every `*.v1.read` permission of the generated permissions. */
export function v1ReadScopes(root?: string): string[] {
  const rows = readGenerated('permissions.json', root);
  if (!rows) throw new Error('src/data/generated/permissions.json does not exist. Run pnpm sync.');
  return rows.map((r) => String(r.id)).filter((id) => /\.v1\.read$/.test(id));
}

/**
 * The scopes of the write token: every `*.v1.write` permission of the generated permissions, and the
 * `*.v1.read` permission of the same module, so that a sample can read back what it wrote. In `v0.20.0`
 * these are `kpi.ingestion.v1.write` and `kpi.ingestion.v1.read` (K5a plan, Q1).
 */
export function v1WriteScopes(root?: string): string[] {
  const rows = readGenerated('permissions.json', root);
  if (!rows) throw new Error('src/data/generated/permissions.json does not exist. Run pnpm sync.');
  const ids = new Set(rows.map((r) => String(r.id)));
  const writes = [...ids].filter((id) => /\.v1\.write$/.test(id));
  if (writes.length === 0) throw new Error('the generated permissions have no *.v1.write scope');
  const reads = writes
    .map((id) => id.replace(/\.v1\.write$/, '.v1.read'))
    .filter((id) => ids.has(id));
  return [...writes, ...reads];
}

/** A free TCP port on the loopback address, chosen by the system. */
export function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolvePort(port));
    });
  });
}

export type Docker = (
  args: string[],
  options: { cwd: string; env?: NodeJS.ProcessEnv; input?: string },
) => Promise<{ code: number | null; output: string }>;

/** Runs `docker <args>` and collects its output. */
export const docker: Docker = (args, { cwd, env }) =>
  new Promise((resolveRun) => {
    const child = spawn('docker', args, { cwd, env: env ?? process.env });
    let output = '';
    child.stdout.on('data', (b: Buffer) => (output += b.toString()));
    child.stderr.on('data', (b: Buffer) => (output += b.toString()));
    child.on('error', (e) => resolveRun({ code: 127, output: String(e) }));
    child.on('close', (code) => resolveRun({ code, output }));
  });

export interface StartOptions {
  /** The KB root (for the install page and the generated permissions). */
  root: string;
  project?: string;
  log?: (line: string) => void;
  /** For tests: replaces the docker CLI. */
  docker?: Docker;
  /** For tests: the port of the web server; default a free port. */
  port?: number;
  /** For `/readyz`; default 3 minutes. */
  readyMs?: number;
}

async function waitReady(url: string, ms: number): Promise<void> {
  const end = Date.now() + ms;
  let last = '';
  while (Date.now() < end) {
    try {
      const res = await fetch(`${url}/readyz`, { signal: AbortSignal.timeout(5_000) });
      if (res.ok) return;
      last = `${res.status} ${await res.text()}`;
    } catch (e) {
      last = String(e);
    }
    await new Promise((r) => setTimeout(r, 1_000));
  }
  throw new Error(`${url}/readyz did not answer 200 (${last})`);
}

/** Signs in as `user` through the internal routes and creates a token with `scopes`. */
export async function createToken(
  url: string,
  user: { username: string; password: string },
  scopes: string[],
): Promise<string> {
  const [token] = await createTokens(url, user, [{ name: 'kb-samples', scopes }]);
  return token!;
}

/**
 * Signs in as `user` once and creates one token per entry, in order. Token names must differ: the token
 * form refuses a name the owner already uses (409), and a scope the owner does not hold.
 */
export async function createTokens(
  url: string,
  user: { username: string; password: string },
  tokens: { name: string; scopes: string[] }[],
): Promise<string[]> {
  const login = await fetch(`${url}/api/internal/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(user),
  });
  if (login.status !== 200) {
    throw new Error(`sign-in as ${user.username}: ${login.status} ${await login.text()}`);
  }
  const { csrfToken } = (await login.json()) as { csrfToken?: string };
  // The session cookie is Secure; a script on plain HTTP sends it back by hand.
  const cookie = login.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  if (!csrfToken || !cookie)
    throw new Error(`sign-in as ${user.username}: no session in the answer`);
  const out: string[] = [];
  for (const { name, scopes } of tokens) {
    const created = await fetch(`${url}/api/internal/tokens`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie, 'x-csrf-token': csrfToken },
      body: JSON.stringify({ name, scopes }),
    });
    if (created.status !== 201) {
      throw new Error(
        `token ${name} for ${user.username}: ${created.status} ${await created.text()}`,
      );
    }
    const { token } = (await created.json()) as { token?: string };
    if (!token) throw new Error(`token ${name} for ${user.username}: no token in the answer`);
    out.push(token);
  }
  return out;
}

/** Starts the shared instance; see the header of this file. Stops it again if a step fails. */
export async function startInstance(options: StartOptions): Promise<Instance> {
  const run = options.docker ?? docker;
  const log = options.log ?? (() => {});
  const project = options.project ?? INSTANCE_PROJECT;
  const recipe = installRecipe(options.root);
  const port = options.port ?? (await freePort());
  const url = `http://localhost:${port}`;
  const dir = mkdtempSync(join(tmpdir(), 'kb-instance-'));
  const demoPassword = randomBytes(24).toString('base64url');
  // The same variables as the install page's .env, with random values and this instance's address.
  writeFileSync(join(dir, 'compose.yaml'), instanceCompose(recipe, port));
  writeFileSync(
    join(dir, '.env'),
    [
      `ORIGIN=${url}`,
      `POSTGRES_PASSWORD=${randomBytes(24).toString('hex')}`,
      `SECRETS_KEY=${randomBytes(32).toString('base64')}`,
      '',
    ].join('\n'),
    { mode: 0o600 },
  );
  const compose = (...args: string[]) => ['compose', '--project-name', project, ...args];

  let stopped = false;
  const stopSync = () => {
    if (stopped) return;
    stopped = true;
    spawnSync('docker', compose('down', '--volumes'), { cwd: dir, stdio: 'ignore' });
    rmSync(dir, { recursive: true, force: true });
  };
  // Ctrl+C or a cancelled CI job must not leave the instance running.
  const onSignal = (signal: NodeJS.Signals) => {
    stopSync();
    process.kill(process.pid, signal);
  };
  if (!options.docker) {
    process.once('SIGINT', onSignal);
    process.once('SIGTERM', onSignal);
  }
  const stop = async () => {
    if (stopped) return;
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
    log(`instance: docker compose --project-name ${project} down --volumes`);
    const r = await run(compose('down', '--volumes'), { cwd: dir });
    stopped = true;
    rmSync(dir, { recursive: true, force: true });
    if (r.code !== 0) throw new Error(`docker compose down failed: ${r.output}`);
  };

  try {
    log(`instance: starting ${project} on ${url}`);
    const up = await run(compose('up', '--detach', '--wait'), { cwd: dir });
    if (up.code !== 0) throw new Error(`docker compose up failed:\n${up.output}`);
    await waitReady(url, options.readyMs ?? 180_000);
    log('instance: scorpion seed --demo');
    const seed = await run(
      compose(
        'exec',
        '-T',
        '-e',
        'SCORPION_DEMO_PASSWORD',
        recipe.service,
        ...recipe.cli.split(' '),
        'seed',
        '--demo',
      ),
      { cwd: dir, env: { ...process.env, SCORPION_DEMO_PASSWORD: demoPassword } },
    );
    if (seed.code !== 0) throw new Error(`scorpion seed --demo failed:\n${seed.output}`);
    const generated = join(options.root, 'src/data/generated');
    const scopes = v1ReadScopes(generated);
    const writeScopes = v1WriteScopes(generated);
    log(`instance: a token of demo-user with ${scopes.join(', ')}`);
    log(`instance: a write token of demo-user with ${writeScopes.join(', ')}`);
    const [token, writeToken] = await createTokens(
      url,
      { username: 'demo-user', password: demoPassword },
      [
        { name: 'kb-samples', scopes },
        { name: 'kb-samples-write', scopes: writeScopes },
      ],
    );
    return { url, token: token!, writeToken: writeToken!, stop };
  } catch (e) {
    await stop().catch(() => {});
    throw e;
  }
}
