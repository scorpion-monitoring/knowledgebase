import { describe, expect, it } from 'vitest';
import JourneyShot from '../../src/components/JourneyShot.astro';
import { render } from './helpers';

const alt = 'The page says the account waits for approval.';

describe('JourneyShot', () => {
  it('shows the light and the dark picture of the export with the alt text', async () => {
    const html = await render(JourneyShot, {
      props: { journey: 'j01', name: 'account-pending', alt, caption: 'After registration' },
    });
    expect(html).toMatch(/class="kb-screenshot__light" src="[^"]*01-account-pending\.light\.png/);
    expect(html).toMatch(/class="kb-screenshot__dark" src="[^"]*01-account-pending\.dark\.png/);
    expect(html.match(new RegExp(`alt="${alt.replaceAll('.', '\\.')}"`, 'g'))?.length).toBe(2);
    expect(html).toContain('<figcaption>After registration</figcaption>');
  });
  it('fails for a picture the export does not have, and names the ones it has', async () => {
    await expect(
      render(JourneyShot, { props: { journey: 'j01', name: 'no-such-step', alt } }),
    ).rejects.toThrow(/no such screenshot\. Pictures of j01: .*account-pending/);
  });
  it('fails for a journey without pictures', async () => {
    await expect(
      render(JourneyShot, { props: { journey: 'j11', name: 'anything', alt } }),
    ).rejects.toThrow(/no pictures of j11/);
  });
  it('fails for empty alt text', async () => {
    await expect(
      render(JourneyShot, { props: { journey: 'j01', name: 'account-pending', alt: '  ' } }),
    ).rejects.toThrow(/alt text is required/);
  });
});
