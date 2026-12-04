import { createServer, type IncomingMessage } from 'node:http';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import scorpion from '../../scorpion.json' with { type: 'json' };
import {
  createToken,
  installRecipe,
  instanceCompose,
  startInstance,
  v1ReadScopes,
  type Docker,
} from '../../scripts/lib/instance';

const root = fileURLToPath(new URL('../..', import.meta.url));

describe('the instance fixture follows the install page', () => {
  it('takes the Compose file and the CLI from the install group', () => {
    const recipe = installRecipe(root);
    expect(recipe.service).toBe('scorpion');
    expect(recipe.cli).toBe('node apps/server/src/cli.ts');
    const image = (parse(recipe.compose) as { services: Record<string, { image: string }> })
      .services.scorpion!.image;
    // The published full image of the pinned release.
    expect(image).toBe(`ghcr.io/scorpion-monitoring/scorpion:${scorpion.documents.slice(1)}-full`);
  });
  it('publishes only the web server, on the chosen loopback port', () => {
    const doc = parse(instanceCompose(installRecipe(root), 41234)) as {
      services: Record<string, { ports?: string[] }>;
    };
    expect(doc.services.scorpion!.ports).toEqual(['127.0.0.1:41234:3000']);
    for (const [name, service] of Object.entries(doc.services)) {
      if (name !== 'scorpion') expect(service.ports, name).toBeUndefined();
    }
  });
  it('asks for every v1 read scope of the export', () => {
    const scopes = v1ReadScopes(`${root}src/data/generated`);
    expect(scopes).toContain('registry.services.v1.read');
    expect(scopes.every((s) => s.endsWith('.v1.read'))).toBe(true);
  });
});

/** A stand-in for the instance's web server: readyz, the sign-in and the token route. */
async function stubInstance() {
  const seen: { path: string; headers: IncomingMessage['headers']; body: string }[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen.push({ path: req.url!, headers: req.headers, body });
      if (req.url === '/readyz') return res.end('{"status":"ready"}');
      if (req.url === '/api/internal/auth/login') {
        const { password } = JSON.parse(body) as { password: string };
        if (password !== 'right') return ((res.statusCode = 401), res.end('{}'));
        res.setHeader('set-cookie', '__Host-session=s1; Path=/; Secure; HttpOnly');
        return res.end(JSON.stringify({ user: {}, csrfToken: 'c1' }));
      }
      if (req.url === '/api/internal/tokens') {
        const ok =
          req.headers.cookie === '__Host-session=s1' && req.headers['x-csrf-token'] === 'c1';
        res.statusCode = ok ? 201 : 403;
        return res.end(JSON.stringify(ok ? { token: 'scp_abc' } : {}));
      }
      res.statusCode = 404;
      res.end();
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  return { port, url: `http://localhost:${port}`, seen, close: () => server.close() };
}

describe('startInstance', () => {
  it('starts, seeds, signs in as demo-user and stops with the volumes', async () => {
    const stub = await stubInstance();
    const calls: { args: string[]; demoPassword?: string }[] = [];
    let demoPassword = '';
    const docker: Docker = async (args, { env }) => {
      calls.push({ args, demoPassword: env?.SCORPION_DEMO_PASSWORD });
      if (args.includes('seed')) demoPassword = env!.SCORPION_DEMO_PASSWORD!;
      return { code: 0, output: '' };
    };
    // The stub accepts only "right"; make the fixture's random password the right one.
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (input, init) => {
      if (String(input).endsWith('/auth/login') && init?.body) {
        const body = JSON.parse(String(init.body)) as { username: string; password: string };
        expect(body).toEqual({ username: 'demo-user', password: demoPassword });
        init = { ...init, body: JSON.stringify({ ...body, password: 'right' }) };
      }
      return originalFetch(input, init);
    };
    try {
      const instance = await startInstance({ root, docker, port: stub.port });
      expect(instance).toMatchObject({ url: stub.url, token: 'scp_abc' });
      await instance.stop();
    } finally {
      globalThis.fetch = originalFetch;
      stub.close();
    }
    const project = ['compose', '--project-name', 'kb-samples-api'];
    expect(calls.map((c) => c.args)).toEqual([
      [...project, 'up', '--detach', '--wait'],
      [
        ...project,
        'exec',
        '-T',
        '-e',
        'SCORPION_DEMO_PASSWORD',
        'scorpion',
        'node',
        'apps/server/src/cli.ts',
        'seed',
        '--demo',
      ],
      [...project, 'down', '--volumes'],
    ]);
    // A random password, given to the container through the environment, never on the command line.
    expect(demoPassword.length).toBeGreaterThanOrEqual(24);
    expect(calls.flatMap((c) => c.args).join(' ')).not.toContain(demoPassword);
    const tokenCall = stub.seen.find((s) => s.path === '/api/internal/tokens')!;
    expect(JSON.parse(tokenCall.body)).toEqual({
      name: 'kb-samples',
      scopes: v1ReadScopes(`${root}src/data/generated`),
    });
  });
  it('stops the instance when a step fails', async () => {
    const calls: string[][] = [];
    const docker: Docker = async (args) => {
      calls.push(args);
      return args.includes('up')
        ? { code: 1, output: 'pull access denied' }
        : { code: 0, output: '' };
    };
    await expect(startInstance({ root, docker, port: 9 })).rejects.toThrow(/pull access denied/);
    expect(calls.at(-1)).toEqual([
      'compose',
      '--project-name',
      'kb-samples-api',
      'down',
      '--volumes',
    ]);
  });
  it('names the refusal of a wrong sign-in', async () => {
    const stub = await stubInstance();
    try {
      await expect(
        createToken(stub.url, { username: 'demo-user', password: 'wrong' }, []),
      ).rejects.toThrow(/sign-in as demo-user: 401/);
    } finally {
      stub.close();
    }
  });
});
