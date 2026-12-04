// The sidebar definition. astro.config.mjs builds Starlight's sidebar from `buildSidebar()`.
// Add every page that should appear in the sidebar here, in the same commit as the page.
// Pages that are missing, or drafts in a production build, are left out automatically, and so are
// groups that end up empty.

import { journeyPagePath, journeys } from './journeys';
import { optionalModules } from './modules';
import { docsRoot, listPages } from './pages';
import { termGroups, terms } from './terms';

export type NavEntry =
  | { slug: string; label?: string }
  | { label: string; items: NavEntry[]; collapsed?: boolean }
  | { generated: GeneratedGroup };

/**
 * Sidebar groups whose pages a Starlight plugin generates outside the docs collection (ADR-0008). Their
 * position is decided here; astro.config.mjs passes the plugin's placeholder group to `buildSidebar()`.
 */
export type GeneratedGroup = 'api-reference';

/** User how-to pages for core features (`pnpm new` adds to these lists). */
export const userHowTo: string[] = [
  'user/how-to/connect-a-sign-in-provider',
  'user/how-to/sessions',
  'user/how-to/inbox',
  'user/how-to/notification-settings',
  'user/how-to/theme-and-language',
  'user/how-to/dashboard',
  'user/how-to/about',
];
/** Administrator guide pages by section. */
export const adminPages = {
  operate: [
    'admin/operate/deployment',
    'admin/operate/install',
    'admin/operate/configuration',
    'admin/operate/reverse-proxy',
    'admin/operate/first-administrator',
    'admin/operate/worker',
    'admin/operate/health-and-metrics',
    'admin/operate/logs',
    'admin/operate/secrets',
    'admin/operate/migrations',
    'admin/operate/upgrade',
  ] as string[],
  administer: [
    'admin/administer/roles-and-permissions',
    'admin/administer/registrations',
    'admin/administer/manage-roles',
    'admin/administer/end-sessions',
    'admin/administer/sign-in-methods',
    'admin/administer/sign-in-protection',
    'admin/administer/sign-in-rules',
    'admin/administer/settings',
    'admin/administer/rate-limits',
    'admin/administer/branding',
    'admin/administer/vocabularies',
    'admin/administer/email',
    'admin/administer/mail-delivery',
    'admin/administer/audit-trail',
    'admin/administer/audit-log',
    'admin/administer/system',
  ] as string[],
  reference: [
    'admin/reference/environment',
    'admin/reference/cli',
    'admin/reference/settings',
    'admin/reference/permissions',
  ] as string[],
};
/** Developer guide pages by section. */
export const developerPages = {
  'get-started': [
    'developer/get-started/dev-environment',
    'developer/get-started/repository-tour',
    'developer/get-started/process',
  ] as string[],
  architecture: [
    'developer/architecture/build-time-composition',
    'developer/architecture/module-layers',
    'developer/architecture/public-ts',
    'developer/architecture/core-modules',
    'developer/architecture/deny-by-default',
    'developer/architecture/trusted-calls',
    'developer/architecture/events-and-outbox',
    'developer/architecture/jobs',
    'developer/architecture/web-shell',
    'developer/architecture/ui-kit',
  ] as string[],
  'module-authoring': [
    'developer/module-authoring/build-a-module',
    'developer/module-authoring/declare-dependencies',
    'developer/module-authoring/use-ctx',
    'developer/module-authoring/migrations',
    'developer/module-authoring/routes',
    'developer/module-authoring/events',
    'developer/module-authoring/jobs',
    'developer/module-authoring/registries',
    'developer/module-authoring/permissions',
    'developer/module-authoring/settings',
    'developer/module-authoring/secrets',
    'developer/module-authoring/vocabularies',
    'developer/module-authoring/ui',
    'developer/module-authoring/generate-a-profile',
    'developer/module-authoring/test-a-module',
  ] as string[],
  api: [
    'developer/api/how-it-works',
    'developer/api/read-providers-and-services',
    'developer/api/page-and-filter',
    'developer/api/handle-errors',
    'developer/api/reference',
  ] as string[],
  reference: [
    'developer/reference/events',
    'developer/reference/jobs',
    'developer/reference/registries',
  ] as string[],
};
/** Extra pages per module directory, besides `index` and `reference` (relative to modules/<dir>/). */
export const modulePages: Record<string, string[]> = {
  'public-api': ['user/call-the-api', 'admin/origins-and-description'],
  'registry-organisations': [
    'user/manage-members',
    'user/edit-organisation',
    'admin/organisation-types',
    'admin/manage-organisations',
    'admin/memberships',
    'admin/membership-settings',
    'developer/extend-organisations',
    'developer/member-policy',
    'developer/schema-org-profile',
  ],
  'registry-services': [
    'user/publish-a-service',
    'admin/publication',
    'admin/catalogue-and-contact',
    'admin/licence-data',
    'admin/service-form',
    'developer/add-a-wizard-step',
    'developer/add-a-facet',
    'developer/change-the-service-form',
    'developer/member-policy',
    'developer/schema-org-profile',
  ],
};

const group = (label: string, items: NavEntry[], collapsed = false): NavEntry => ({
  label,
  items,
  collapsed,
});
const page = (slug: string, label?: string): NavEntry => ({ slug, label });
const pages = (slugs: string[]): NavEntry[] => slugs.map((s) => page(s));

function moduleGroup(m: (typeof optionalModules)[number]): NavEntry {
  const base = `modules/${m.dir}`;
  return group(
    m.name,
    [
      page(base, 'Overview'),
      ...(modulePages[m.dir] ?? []).map((p) => page(`${base}/${p}`)),
      page(`${base}/reference`, 'Reference'),
    ],
    true,
  );
}

export function navigationTree(): NavEntry[] {
  return [
    group('Start here', [
      page('start', 'Overview'),
      page('start/how-to-use-this-kb'),
      page('start/what-is-scorpion'),
      page('start/profiles'),
      page('start/which-modules'),
      page('start/scorpion-terms'),
      page('start/whats-new'),
    ]),
    group('Terminology', [
      page('terminology', 'Overview'),
      ...termGroups.map((g) =>
        group(
          g,
          terms.filter((t) => t.group === g).map((t) => page(`terminology/${t.id}`)),
          true,
        ),
      ),
    ]),
    group('User guide', [
      page('user', 'Overview'),
      group(
        'Journeys',
        journeys.map((j) => page(journeyPagePath(j), `${j.id.toUpperCase()}: ${j.title}`)),
        true,
      ),
      group('How-to', pages(userHowTo)),
    ]),
    group('Administrator guide', [
      page('admin', 'Overview'),
      group('Operate', pages(adminPages.operate)),
      group('Administer', pages(adminPages.administer)),
      group('Reference', pages(adminPages.reference)),
    ]),
    group('Developer guide', [
      page('developer', 'Overview'),
      group('Get started', pages(developerPages['get-started'])),
      group('Architecture', pages(developerPages.architecture)),
      group('Module authoring', pages(developerPages['module-authoring'])),
      group('Public API', [...pages(developerPages.api), { generated: 'api-reference' }]),
      group('Reference', pages(developerPages.reference)),
    ]),
    group('Modules', [page('modules', 'Overview'), ...optionalModules.map(moduleGroup)]),
  ];
}

export interface StarlightSidebarItem {
  label: string;
  slug?: string;
  items?: StarlightSidebarItem[];
  collapsed?: boolean;
}

/**
 * Prunes missing pages, drafts (in production) and empty groups. A generated group is kept as given in
 * `generated` (the plugin fills it at build time) and left out when it is not given.
 */
export function buildSidebar(
  production: boolean,
  root: string = docsRoot(),
  generated: Partial<Record<GeneratedGroup, StarlightSidebarItem>> = {},
): StarlightSidebarItem[] {
  const available = new Map(listPages(root).map((p) => [p.slug, p]));
  const keep = (slug: string) => {
    const p = available.get(slug);
    return p !== undefined && !(production && p.draft);
  };
  const walk = (entries: NavEntry[]): StarlightSidebarItem[] => {
    const out: StarlightSidebarItem[] = [];
    for (const e of entries) {
      if ('generated' in e) {
        const g = generated[e.generated];
        if (g) out.push(g);
      } else if ('slug' in e) {
        if (keep(e.slug))
          out.push(
            e.label ? { label: e.label, slug: e.slug } : ({ slug: e.slug } as StarlightSidebarItem),
          );
      } else {
        const items = walk(e.items);
        if (items.length > 0) out.push({ label: e.label, items, collapsed: e.collapsed });
      }
    }
    return out;
  };
  return walk(navigationTree());
}
