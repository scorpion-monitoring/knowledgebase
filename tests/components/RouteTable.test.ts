import { describe, expect, it } from 'vitest';
import GeneratedTable from '../../src/components/GeneratedTable.astro';
import { render } from './helpers';

// The route table of developer/api/reference, from the real generated spec. Its permission cells link to
// the permission's row on the module reference page once that page exists (K5a S1 for the KPI modules).
describe('the route table of the public API', () => {
  it('links the permissions of the KPI routes to the KPI module reference pages', async () => {
    const html = await render(GeneratedTable, { props: { file: 'openapi/full.json' } });
    for (const [id, dir] of [
      ['kpi.framework.v1.read', 'kpi-framework'],
      ['kpi.ingestion.v1.read', 'kpi-ingestion'],
      ['kpi.ingestion.v1.write', 'kpi-ingestion'],
    ]) {
      expect(html).toContain(`href="/modules/${dir}/reference/#${id}"`);
    }
  });
});
