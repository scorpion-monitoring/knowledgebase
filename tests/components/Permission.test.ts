import { describe, expect, it } from 'vitest';
import Permission from '../../src/components/Permission.astro';
import { assertKnownPermission } from '../../src/lib/permissions';
import { render } from './helpers';

describe('Permission', () => {
  it('renders a core permission as code linked to its row on the permissions page', async () => {
    const html = await render(Permission, { props: { id: 'core.ui-shell.about.read' } });
    expect(html).toContain('href="/admin/reference/permissions/#core.ui-shell.about.read"');
    expect(html).toContain('<code>core.ui-shell.about.read</code>');
    expect(html).toContain('kb-permission');
  });
  it('renders an optional module permission without a link while its reference page is missing', async () => {
    const html = await render(Permission, { props: { id: 'kpi.impact.read' } });
    expect(html).not.toContain('<a');
    expect(html).toContain('<code class="kb-ref kb-permission"');
  });
  it('links an optional module permission to its row once the module has a reference page', async () => {
    const html = await render(Permission, { props: { id: 'registry.services.service.publish' } });
    expect(html).toContain(
      'href="/modules/registry-services/reference/#registry.services.service.publish"',
    );
  });
  it('links the permissions of the three KPI modules to their reference pages (K5a S1)', async () => {
    for (const [id, dir] of [
      ['kpi.framework.v1.read', 'kpi-framework'],
      ['kpi.ingestion.measurement.submit', 'kpi-ingestion'],
      ['kpi.analytics.export', 'kpi-analytics'],
    ]) {
      const html = await render(Permission, { props: { id } });
      expect(html).toContain(`href="/modules/${dir}/reference/#${id}"`);
    }
  });
  it('fails on something that is not a permission id', async () => {
    await expect(render(Permission, { props: { id: 'not an id' } })).rejects.toThrow(
      /not a permission id/,
    );
  });
  it('fails for an id the generated data does not have', async () => {
    await expect(
      render(Permission, { props: { id: 'core.identity.user.delete' } }),
    ).rejects.toThrow(/not in the generated permissions/);
  });
  it('checks only the shape when there is no generated data', () => {
    expect(assertKnownPermission('a.b.c', null)).toBe(false);
    expect(() => assertKnownPermission('a.b.c', new Set(['x.y.z']))).toThrow(
      /not in the generated/,
    );
    expect(assertKnownPermission('x.y.z', new Set(['x.y.z']))).toBe(true);
  });
});
