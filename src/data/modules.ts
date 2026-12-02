// HAND-MAINTAINED. Source: scorpion@v0.19.0 each module's manifest (`id`, `displayName`, dependencies) and
// docs/architecture.md ("Core modules", "Plugin modules"), cross-checked against the v0.19.0 docs export
// (modules.json: `firstRelease`, `dependencies`). `name` is the manifest's `displayName`, which the About page shows.
// `dependsOn` lists only the other modules a module needs among those named here; core dependencies
// of optional modules are implied. For modules not yet released, `dependsOn` follows the "Listens to"
// column of architecture.md and is marked `released: false`.
// To be replaced by generated data (`pnpm sync`) in the pull request after the v0.19.0 bump.

export type ModuleKind = 'core' | 'optional';

export interface ScorpionModule {
  id: string;
  name: string;
  kind: ModuleKind;
  /** Module ids this module needs (core modules only list other core modules). */
  dependsOn: readonly string[];
  /** Directory under `src/content/docs/modules/` (dots become dashes). */
  dir: string;
  /** KB milestone that fills the module's section (docs/implementation.md §6.3). */
  milestone: string;
  /** Release that introduced the module, or undefined while it is planned. */
  since?: string;
  released: boolean;
}

const dir = (id: string) => id.replaceAll('.', '-');

function milestoneOf(id: string, kind: ModuleKind): string {
  if (kind === 'core') return 'K3';
  if (id.startsWith('registry.') || id === 'public-api') return 'K4';
  if (id === 'kpi.impact') return 'K5b';
  if (id.startsWith('kpi.')) return 'K5a';
  return 'K6';
}

function mod(
  id: string,
  name: string,
  kind: ModuleKind,
  dependsOn: string[],
  since?: string,
): ScorpionModule {
  return {
    id,
    name,
    kind,
    dependsOn,
    dir: dir(id),
    milestone: milestoneOf(id, kind),
    since,
    released: since !== undefined,
  };
}

export const modules = [
  mod('core.authz', 'Authorisation', 'core', [], 'v0.4.0'),
  mod('core.settings', 'Settings', 'core', ['core.authz'], 'v0.4.0'),
  mod('core.blob', 'Blob store', 'core', ['core.authz', 'core.settings'], 'v0.4.0'),
  mod('core.notifications', 'Notifications', 'core', ['core.authz', 'core.settings'], 'v0.5.0'),
  mod(
    'core.identity',
    'Identity',
    'core',
    ['core.authz', 'core.blob', 'core.notifications', 'core.settings'],
    'v0.3.0',
  ),
  mod(
    'core.audit',
    'Audit log',
    'core',
    ['core.authz', 'core.identity', 'core.settings'],
    'v0.5.0',
  ),
  mod('core.ui-shell', 'Web shell', 'core', ['core.authz', 'core.settings'], 'v0.7.0'),
  mod('registry.organisations', 'Organisations', 'optional', [], 'v0.8.0'),
  mod('registry.services', 'Services', 'optional', ['registry.organisations'], 'v0.9.0'),
  mod('public-api', 'Public API', 'optional', [], 'v0.10.0'),
  mod('kpi.framework', 'KPI framework', 'optional', ['registry.services'], 'v0.11.0'),
  mod(
    'kpi.ingestion',
    'KPI data submission',
    'optional',
    ['kpi.framework', 'registry.organisations', 'registry.services'],
    'v0.12.0',
  ),
  mod(
    'kpi.analytics',
    'KPI analytics',
    'optional',
    ['kpi.framework', 'kpi.ingestion', 'registry.services'],
    'v0.13.0',
  ),
  mod(
    'kpi.impact',
    'KPI impact',
    'optional',
    [
      'kpi.analytics',
      'kpi.framework',
      'kpi.ingestion',
      'registry.organisations',
      'registry.services',
    ],
    'v0.15.0',
  ),
  mod('matomo', 'Usage statistics (Matomo)', 'optional', [], 'v0.17.0'),
  mod(
    'bibliometrics',
    'Publications and citations',
    'optional',
    ['kpi.framework', 'kpi.ingestion', 'registry.services'],
    'v0.19.0',
  ),
  mod('maturity', 'Maturity', 'optional', []),
  mod('onboarding', 'Onboarding', 'optional', ['registry.services', 'maturity']),
  mod('network-graph', 'Network graph', 'optional', []),
  mod('announcements', 'Announcements', 'optional', []),
  mod('backup', 'Backup', 'optional', []),
] as const satisfies readonly ScorpionModule[];

export type ModuleId = (typeof modules)[number]['id'];

export const moduleIds = modules.map((m) => m.id) as [ModuleId, ...ModuleId[]];
export const coreModules = modules.filter((m) => m.kind === 'core');
export const optionalModules = modules.filter((m) => m.kind === 'optional');

export function getModule(id: string): ScorpionModule | undefined {
  return modules.find((m) => m.id === id);
}

export function isModuleId(id: string): id is ModuleId {
  return modules.some((m) => m.id === id);
}
