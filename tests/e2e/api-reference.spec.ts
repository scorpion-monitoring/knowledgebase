// The generated API reference (ADR-0008). Its pages are outside the docs collection, so the content
// checks, Vale and the links validator do not see them; this test does, on the build it serves.
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { missingOperations, operationOfPage } from '../../scripts/lib/api-reference';
import { API_REFERENCE_BASE } from '../../src/lib/openapi';

const base = '/knowledgebase';
const root = fileURLToPath(new URL('../..', import.meta.url));

test('every operation of the spec has a page in the build', () => {
  expect(missingOperations(`${root}dist`, root)).toEqual([]);
});

test('every route of the routes table opens its generated page', async ({ page, request }) => {
  await page.goto(`${base}/developer/api/reference/`);
  const rows = page.locator('table.kb-generated tbody tr');
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    const method = (await row.locator('td').nth(0).innerText()).trim();
    const link = row.locator('td').nth(1).locator('a');
    const path = (await link.innerText()).trim();
    const href = await link.getAttribute('href');
    expect(href, `${method} ${path}`).toMatch(new RegExp(`^${base}/${API_REFERENCE_BASE}/`));
    const response = await request.get(href!);
    expect(response.status(), href!).toBe(200);
    expect(operationOfPage(await response.text()), href!).toBe(`${method} ${path}`);
  }
});

test('the generated pages are in the sidebar and use the base path', async ({ page }) => {
  await page.goto(`${base}/${API_REFERENCE_BASE}/operations/services/`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('List the services');
  const sidebarLinks = page.locator(`nav[aria-label="Main"] a[href*="/${API_REFERENCE_BASE}/"]`);
  expect(await sidebarLinks.count()).toBeGreaterThanOrEqual(12);
  for (const href of await sidebarLinks.evaluateAll((as) =>
    as.map((a) => a.getAttribute('href')),
  )) {
    expect(href).toMatch(new RegExp(`^${base}/`));
  }
});

test('search finds a generated operation page', async ({ page }) => {
  await page.goto(`${base}/`);
  await page.locator('site-search button').first().click();
  await page.locator('dialog input').first().fill('Schema.org');
  await expect(
    page
      .locator(`dialog .pagefind-ui__result a[href*="/${API_REFERENCE_BASE}/operations/"]`)
      .first(),
  ).toBeVisible({ timeout: 15_000 });
});

test('the generated pages request no other origin', async ({ page, baseURL }) => {
  const foreign: string[] = [];
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith('data:') && !url.startsWith(baseURL!)) foreign.push(url);
  });
  for (const path of ['/', '/operations/measurements/post/', '/operations/servicesid/']) {
    await page.goto(`${base}/${API_REFERENCE_BASE}${path}`, { waitUntil: 'networkidle' });
  }
  expect(foreign).toEqual([]);
});
