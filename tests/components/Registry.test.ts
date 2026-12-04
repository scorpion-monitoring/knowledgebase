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
  it('links the registries of the KPI modules to their module reference pages (K5a S1)', async () => {
    for (const [id, dir] of [
      ['kpi.valueType', 'kpi-framework'],
      ['kpi.indicatorLock', 'kpi-ingestion'],
      ['analytics.exporter', 'kpi-analytics'],
    ]) {
      const html = await render(Registry, { props: { id } });
      expect(html).toContain(`href="/modules/${dir}/reference/#${id}"`);
    }
  });
  it('fails for a registry the generated data does not have', async () => {
    await expect(render(Registry, { props: { id: 'service.widget' } })).rejects.toThrow(
      /not in the generated registries/,
    );
  });
});
