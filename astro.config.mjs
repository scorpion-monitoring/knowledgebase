// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import mdx from '@astrojs/mdx';
import starlightLinksValidator from 'starlight-links-validator';
import starlightOpenAPI, { createOpenAPISidebarGroup } from 'starlight-openapi';
import { unified } from '@astrojs/markdown-remark';
import rehypeMermaid from 'rehype-mermaid';
import rehypeBaseLinks from './src/plugins/rehype-base-links.mjs';
import { buildSidebar } from './src/data/navigation.ts';
import { API_REFERENCE_BASE, referencePagePaths } from './src/lib/openapi.ts';

const site = process.env.KB_SITE ?? 'https://scorpion-monitoring.github.io';
const base = process.env.KB_BASE ?? '/knowledgebase';
const production = process.env.NODE_ENV === 'production' || process.argv.includes('build');

// The generated API reference (ADR-0008): one page per operation of the full profile's v1 spec at the
// pinned release. navigation.ts decides where its sidebar group goes.
const apiReference = createOpenAPISidebarGroup();
// The links validator knows only the docs collection, not the plugin's pages. It skips a link to a page
// the plugin generates for the pinned spec, and nothing else: a link to an operation that the spec does
// not have still fails. The anchors on those pages are not checked; the e2e test opens every such link.
const apiReferencePages = referencePagePaths();
const isApiReferenceLink = (/** @type {string} */ link) => {
  const path = link.split('#')[0] ?? '';
  const withoutBase = path.startsWith(`${base}/`) ? path.slice(base.length) : path;
  return apiReferencePages.has(withoutBase);
};

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  markdown: {
    syntaxHighlight: { type: 'shiki', excludeLangs: ['mermaid'] },
    // Mermaid diagrams become inline SVG at build time; nothing runs in the browser.
    processor: unified({
      rehypePlugins: [
        [rehypeBaseLinks, { base }],
        [rehypeMermaid, { strategy: 'inline-svg' }],
      ],
    }),
  },
  integrations: [
    starlight({
      title: 'Scorpion Knowledge Base',
      description:
        'Documentation for Scorpion, the service registry and KPI tracker for research infrastructures.',
      social: [
        {
          icon: 'github',
          label: 'Scorpion on GitHub',
          href: 'https://github.com/scorpion-monitoring/scorpion',
        },
      ],
      editLink: {
        baseUrl: 'https://github.com/scorpion-monitoring/knowledgebase/edit/main/',
      },
      sidebar: /** @type {any} */ (
        buildSidebar(production, undefined, { 'api-reference': /** @type {any} */ (apiReference) })
      ),
      customCss: ['./src/styles/kb.css'],
      components: {
        PageTitle: './src/components/overrides/PageTitle.astro',
        Footer: './src/components/overrides/Footer.astro',
      },
      plugins: [
        starlightOpenAPI([
          {
            base: API_REFERENCE_BASE,
            schema: './src/data/generated/openapi/full.json',
            sidebar: {
              label: 'API reference (v1)',
              group: apiReference,
              operations: { badges: true, labels: 'summary' },
            },
            // The spec has no `servers` (an instance fills them per request), so a generated snippet
            // would call https://example.com without /api/v1. The guide's tested samples show the calls.
            snippets: { operation: false },
          },
        ]),
        starlightLinksValidator({ exclude: ({ link }) => isApiReferenceLink(link) }),
      ],
    }),
    // Registered here so that Starlight does not add mdx({ optimize: true }). The optimisation
    // serialises static subtrees after @astrojs/markdown-remark has moved every <style> body into a
    // `set:html` property, so the inline SVG of a Mermaid diagram ends up with an empty <style> and
    // its shapes render black (@astrojs/markdown-remark 7.3.5). Remove when that is fixed upstream.
    mdx({ optimize: false }),
  ],
});
