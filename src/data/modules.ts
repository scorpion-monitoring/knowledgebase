// Module catalogue. Released modules come from the Scorpion docs export (`pnpm sync`,
// src/data/generated/modules.json): id, `displayName` (the name the About page shows), kind, first
// release and dependencies. Never edit the generated file; fix the data in Scorpion.
//
// HAND-MAINTAINED: only `planned` below, the modules that are not built yet and so are not in the
// export. Source: scorpion@v0.19.0 docs/architecture.md ("Plugin modules", "Listens to" column for
// `dependsOn`). Move a module out of `planned` when the export of a release lists it.
import exported from './generated/modules.json' with { type: 'json' };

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

/** The fields of an entry of modules.json that the KB reads. */
interface ExportedModule {
  id: string;
  displayName: string | null;
  kind: string;
  firstRelease: string | null;
  dependencies: string[];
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

function fromExport(m: ExportedModule): ScorpionModule {
  if (m.kind !== 'core' && m.kind !== 'optional') {
    throw new Error(`modules.json: ${m.id} has an unknown kind "${m.kind}"`);
  }
  if (!m.displayName || !m.firstRelease) {
    throw new Error(`modules.json: ${m.id} has no displayName or firstRelease`);
  }
  const kindOf = (id: string) => (exported as ExportedModule[]).find((x) => x.id === id)?.kind;
  // Core dependencies of optional modules are implied, so only core modules list them.
  const deps = m.dependencies.filter((d) => m.kind === 'core' || kindOf(d) !== 'core');
  return mod(m.id, m.displayName, m.kind, deps, `v${m.firstRelease}`);
}

const versionKey = (v?: string) =>
  (v ?? 'v9999.0.0')
    .slice(1)
    .split('.')
    .map((n) => n.padStart(5, '0'))
    .join('.');

/** Released modules: core first, then by first release, then by id. */
const released = (exported as ExportedModule[])
  .map(fromExport)
  .sort(
    (a, b) =>
      Number(a.kind === 'optional') - Number(b.kind === 'optional') ||
      versionKey(a.since).localeCompare(versionKey(b.since)) ||
      a.id.localeCompare(b.id),
  );

/** Not built yet (HAND-MAINTAINED, see the header). */
const planned: ScorpionModule[] = [
  mod('maturity', 'Maturity', 'optional', []),
  mod('onboarding', 'Onboarding', 'optional', ['registry.services', 'maturity']),
  mod('network-graph', 'Network graph', 'optional', []),
  mod('announcements', 'Announcements', 'optional', []),
  mod('backup', 'Backup', 'optional', []),
];

export const modules: readonly ScorpionModule[] = [
  ...released,
  ...planned.filter((p) => !released.some((r) => r.id === p.id)),
];

export type ModuleId = string;

export const moduleIds = modules.map((m) => m.id) as [ModuleId, ...ModuleId[]];
export const coreModules = modules.filter((m) => m.kind === 'core');
export const optionalModules = modules.filter((m) => m.kind === 'optional');

export function getModule(id: string): ScorpionModule | undefined {
  return modules.find((m) => m.id === id);
}

export function isModuleId(id: string): id is ModuleId {
  return modules.some((m) => m.id === id);
}
