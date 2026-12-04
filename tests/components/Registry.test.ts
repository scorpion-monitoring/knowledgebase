import { describe, expect, it } from 'vitest';
import Registry from '../../src/components/Registry.astro';
import { render } from './helpers';

describe('Registry', () => {
  it('renders a core registry as code linked to its row on the developer reference', async () => {
    const html = await render(Registry, { props: { id: 'authz.resourcePolicy' } });
    expect(html).toContain('href="/developer/reference/registries/#authz.resourcePolicy"');
    expect(html).toContain('<code>authz.resourcePolicy</code>');
    expect(html).toContain('kb-registry');
  });
  it('links an optional module registry to its row on the module reference page', async () => {
    const html = await render(Registry, { props: { id: 'service.facet' } });
    expect(html).toContain('href="/modules/registry-services/reference/#service.facet"');
  });
  it('fails for a registry the generated data does not have', async () => {
    await expect(render(Registry, { props: { id: 'service.widget' } })).rejects.toThrow(
      /not in the generated registries/,
    );
  });
});
