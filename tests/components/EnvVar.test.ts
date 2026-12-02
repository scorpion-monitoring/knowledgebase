import { describe, expect, it } from 'vitest';
import EnvVar from '../../src/components/EnvVar.astro';
import { render } from './helpers';

describe('EnvVar', () => {
  it('renders the name as code linked to its row on the environment page', async () => {
    const html = await render(EnvVar, { props: { name: 'SECRETS_KEY' } });
    expect(html).toContain('href="/admin/reference/environment/#SECRETS_KEY"');
    expect(html).toContain('<code>SECRETS_KEY</code>');
  });
  it('fails for a name the generated data does not have', async () => {
    await expect(render(EnvVar, { props: { name: 'NO_SUCH_VARIABLE' } })).rejects.toThrow(
      /<EnvVar name="NO_SUCH_VARIABLE">: not in the generated environment variables/,
    );
  });
});
