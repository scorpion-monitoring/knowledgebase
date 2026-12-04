import { describe, expect, it } from 'vitest';
import Setting from '../../src/components/Setting.astro';
import { render } from './helpers';

describe('Setting', () => {
  it('renders the qualified key linked to its row on the settings page', async () => {
    const html = await render(Setting, { props: { module: 'core.identity', key: 'sessions' } });
    expect(html).toContain('href="/admin/reference/settings/#core.identity.sessions"');
    expect(html).toContain('<code>core.identity.sessions</code>');
    expect(html).toContain('title="Sessions"');
  });
  it('accepts a path into an object setting and links to the setting', async () => {
    const html = await render(Setting, {
      props: { module: 'core.notifications', key: 'smtp.host' },
    });
    expect(html).toContain('href="/admin/reference/settings/#core.notifications.smtp"');
    expect(html).toContain('<code>core.notifications.smtp.host</code>');
  });
  it('renders an optional module setting without a link while its reference page is missing', async () => {
    const html = await render(Setting, { props: { module: 'bibliometrics', key: 'enabled' } });
    expect(html).not.toContain('<a');
    expect(html).toContain('bibliometrics.enabled');
  });
  it('links a KPI module setting, and a path into it, to its row on the module reference page', async () => {
    const html = await render(Setting, {
      props: { module: 'kpi.analytics', key: 'volatility.thresholds.low' },
    });
    expect(html).toContain('href="/modules/kpi-analytics/reference/#kpi.analytics.volatility"');
    expect(html).toContain('<code>kpi.analytics.volatility.thresholds.low</code>');
    const ingestion = await render(Setting, {
      props: { module: 'kpi.ingestion', key: 'reminders' },
    });
    expect(ingestion).toContain('href="/modules/kpi-ingestion/reference/#kpi.ingestion.reminders"');
  });
  it('fails for a key the generated data does not have', async () => {
    await expect(
      render(Setting, { props: { module: 'core.identity', key: 'lockout' } }),
    ).rejects.toThrow(/not in the generated settings/);
  });
  it('fails for a setting of another module', async () => {
    await expect(
      render(Setting, { props: { module: 'core.audit', key: 'sessions' } }),
    ).rejects.toThrow(/not in the generated settings/);
  });
  it('fails for a path the setting does not have', async () => {
    await expect(
      render(Setting, { props: { module: 'core.notifications', key: 'smtp.password' } }),
    ).rejects.toThrow(/has no property "password"/);
  });
});
