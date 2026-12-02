// HAND-MAINTAINED. Source: scorpion@v0.19.0 profiles/{full,denbi,nfdi,registry,core-only}.ts for the five
// profiles that exist, and docs/architecture.md ("Deployment profiles and operations") for the two planned ones.
// An existing profile lists exactly the modules of its profile file, so `full` has no unreleased module; the
// planned profiles show the architecture's plan. Cross-checked against the v0.19.0 docs export (profiles.json).
// Published images: scorpion@v0.19.0 docs/adr/0058-denbi-and-nfdi-profiles.md.
// To be replaced by generated data (`pnpm sync`) in the pull request after the v0.19.0 bump.

import { modules, type ModuleId } from './modules';

/** ● included, ○ optional. A missing entry means the module is not part of the profile. */
export type Inclusion = 'included' | 'optional';

export interface Profile {
  id: string;
  name: string;
  /** `exists` profiles have profiles/<id>.ts; `planned` ones do not. */
  status: 'exists' | 'planned';
  /** Scorpion CI publishes an image `scorpion:<version>-<id>` for this profile. */
  publishedImage: boolean;
  modules: Partial<Record<ModuleId, Inclusion>>;
}

const I = 'included' as const;
const O = 'optional' as const;

const core = Object.fromEntries(
  modules.filter((m) => m.kind === 'core').map((m) => [m.id, I]),
) as Partial<Record<ModuleId, Inclusion>>;

const kpi = {
  'kpi.framework': I,
  'kpi.ingestion': I,
  'kpi.analytics': I,
  'kpi.impact': I,
} as const;

/** `denbi` and `nfdi`: every module of `full` except `bibliometrics` (ADR-0058). */
const fullWithoutBibliometrics = {
  ...core,
  'registry.organisations': I,
  'registry.services': I,
  ...kpi,
  'public-api': I,
  matomo: I,
} as const;

export const profiles: readonly Profile[] = [
  {
    id: 'full',
    name: 'full',
    status: 'exists',
    publishedImage: true,
    modules: { ...fullWithoutBibliometrics, bibliometrics: I },
  },
  {
    id: 'denbi',
    name: 'denbi',
    status: 'exists',
    publishedImage: true,
    modules: { ...fullWithoutBibliometrics },
  },
  {
    id: 'nfdi',
    name: 'nfdi',
    status: 'exists',
    publishedImage: true,
    modules: { ...fullWithoutBibliometrics },
  },
  {
    id: 'registry',
    name: 'registry',
    status: 'exists',
    publishedImage: false,
    modules: {
      ...core,
      'registry.organisations': I,
      'registry.services': I,
      'public-api': I,
    },
  },
  {
    id: 'core-only',
    name: 'core-only',
    status: 'exists',
    publishedImage: true,
    modules: { ...core },
  },
  {
    id: 'nfdi-onboarding',
    name: 'nfdi-onboarding',
    status: 'planned',
    publishedImage: false,
    modules: {
      ...core,
      'registry.organisations': I,
      'registry.services': I,
      'kpi.framework': O,
      'kpi.ingestion': O,
      'kpi.analytics': O,
      maturity: I,
      onboarding: I,
      announcements: O,
      backup: I,
      'public-api': O,
    },
  },
  {
    id: 'kpi-tracker',
    name: 'kpi-tracker',
    status: 'planned',
    publishedImage: false,
    modules: {
      ...core,
      'registry.organisations': I,
      'registry.services': I,
      'kpi.framework': I,
      'kpi.ingestion': I,
      'kpi.analytics': I,
      'kpi.impact': O,
      bibliometrics: O,
      announcements: O,
      backup: I,
      'public-api': I,
    },
  },
];

export function getProfile(id: string): Profile | undefined {
  return profiles.find((p) => p.id === id);
}
