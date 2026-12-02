// Deployment profiles. The profiles, their status and their modules come from the Scorpion docs export
// (`pnpm sync`, src/data/generated/profiles.json): a `defined` profile lists exactly the modules of its
// profiles/<name>.ts, a `planned` one the plan of Scorpion's docs/architecture.md. Never edit the
// generated file; fix the data in Scorpion.
//
// HAND-MAINTAINED: the column order below, and which profiles have a published image, which the export
// does not carry. Source: scorpion@v0.19.0 docs/adr/0058-denbi-and-nfdi-profiles.md (CI publishes
// `full`, `denbi`, `nfdi` and `core-only`; `registry` is no longer published).

import exported from './generated/profiles.json' with { type: 'json' };
import { getModule } from './modules';

/** ● included, ○ optional. A missing entry means the module is not part of the profile. */
export type Inclusion = 'included' | 'optional';

export interface Profile {
  id: string;
  name: string;
  /** `exists` profiles have profiles/<id>.ts; `planned` ones do not. */
  status: 'exists' | 'planned';
  /** Scorpion CI publishes an image `scorpion:<version>-<id>` for this profile. */
  publishedImage: boolean;
  modules: Partial<Record<string, Inclusion>>;
}

interface ExportedProfile {
  name: string;
  status: string;
  modules: { id: string; inclusion: string }[];
}

/** Column order in the profile matrix. Every exported profile must be listed (tests check it). */
export const profileOrder = [
  'full',
  'denbi',
  'nfdi',
  'registry',
  'core-only',
  'nfdi-onboarding',
  'kpi-tracker',
] as const;

/** Profiles whose image Scorpion's CI publishes (HAND-MAINTAINED, see the header). */
export const publishedImages: readonly string[] = ['full', 'denbi', 'nfdi', 'core-only'];

function fromExport(p: ExportedProfile): Profile {
  if (p.status !== 'defined' && p.status !== 'planned') {
    throw new Error(`profiles.json: ${p.name} has an unknown status "${p.status}"`);
  }
  const modules: Partial<Record<string, Inclusion>> = {};
  for (const m of p.modules) {
    if (m.inclusion !== 'included' && m.inclusion !== 'optional') {
      throw new Error(`profiles.json: ${p.name} has an unknown inclusion "${m.inclusion}"`);
    }
    if (!getModule(m.id)) {
      throw new Error(
        `profiles.json: ${p.name} names ${m.id}, which src/data/modules.ts does not know. Add it to \`planned\` there.`,
      );
    }
    modules[m.id] = m.inclusion;
  }
  return {
    id: p.name,
    name: p.name,
    status: p.status === 'defined' ? 'exists' : 'planned',
    publishedImage: p.status === 'defined' && publishedImages.includes(p.name),
    modules,
  };
}

const rank = (id: string) => {
  const i = (profileOrder as readonly string[]).indexOf(id);
  return i === -1 ? profileOrder.length : i;
};

export const profiles: readonly Profile[] = (exported as ExportedProfile[])
  .map(fromExport)
  .sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));

export function getProfile(id: string): Profile | undefined {
  return profiles.find((p) => p.id === id);
}
