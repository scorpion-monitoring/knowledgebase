import { describe, expect, it } from 'vitest';
import CliCommand from '../../src/components/CliCommand.astro';
import { render } from './helpers';

describe('CliCommand', () => {
  it('renders the command as code linked to its row on the CLI page', async () => {
    const html = await render(CliCommand, { props: { name: 'create-admin' } });
    expect(html).toContain('href="/admin/reference/cli/#create-admin"');
    expect(html).toContain('<code>create-admin</code>');
  });
  it('turns characters that are not valid in an anchor into dashes', async () => {
    const html = await render(CliCommand, { props: { name: 'docs:export' } });
    expect(html).toContain('href="/admin/reference/cli/#docs-export"');
    expect(html).toContain('<code>docs:export</code>');
  });
  it('fails for a command the generated data does not have', async () => {
    await expect(render(CliCommand, { props: { name: 'restore' } })).rejects.toThrow(
      /<CliCommand name="restore">: not in the generated commands/,
    );
  });
});
