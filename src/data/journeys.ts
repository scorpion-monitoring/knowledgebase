// Journey catalogue from docs/implementation.md §6.2. Each journey mirrors one Scorpion Playwright spec.
// `plannedSpec` is the spec name of Scorpion request R2, which shipped in v0.14.0. `specToday` lists the
// specs in scorpion@v0.19.0 apps/web/e2e/ that the journey mirrors: the `journeys/jNN-*.spec.ts` spec where
// it exists (j01 to j10 and j12, checked against the v0.19.0 docs export, journeys.json), otherwise none.
// K5a S1 checked the actors and roles of J09 to J12 against their specs at scorpion@v0.20.0 (J09 and J10: an
// approved member of the provider, newPerson('dsmem'); J12: a person with the role `user` and no provider; J11: no spec).

import type { ModuleId } from './modules';

export interface Journey {
  id: string;
  slug: string;
  title: string;
  actors: readonly string[];
  /**
   * Scorpion roles the actors need. Checked against the spec for J01 to J04 (K3), J05 to J08 (K4 S1) and
   * J09, J10 and J12 (K5a S1, scorpion@v0.20.0); J11 has no spec, so its role was checked against
   * scorpion@v0.20.0 CHANGELOG.md 0.12.0 (the role `user` holds `kpi.ingestion.v1.write`) in K5a S1. The
   * others list only the roles the journey names until their milestone checks them. Organisation roles
   * (member, manager) are not Scorpion roles: they are in `actors`.
   */
  roles: readonly string[];
  /** Optional modules the journey needs. */
  modules: readonly ModuleId[];
  plannedSpec: string;
  specToday: readonly string[];
  milestone: string;
}

function j(
  n: number,
  slug: string,
  title: string,
  actors: string[],
  modules: ModuleId[],
  specToday: string[],
  milestone: string,
  roles: string[] = [],
): Journey {
  const id = `j${String(n).padStart(2, '0')}`;
  return {
    id,
    slug,
    title,
    actors,
    roles,
    modules,
    plannedSpec: `apps/web/e2e/journeys/${id}-${slug}.spec.ts`,
    specToday,
    milestone,
  };
}

export const journeys: readonly Journey[] = [
  j(
    1,
    'register-and-get-approved',
    'Register an account and get approved',
    ['New user', 'Admin'],
    [],
    ['journeys/j01-register-and-get-approved.spec.ts'],
    'K3',
    ['Admin'],
  ),
  j(
    2,
    'sign-in-with-oidc',
    'Sign in with your institution (OIDC)',
    ['New user', 'Admin'],
    [],
    ['journeys/j02-sign-in-with-oidc.spec.ts'],
    'K3',
    ['Admin'],
  ),
  j(
    3,
    'set-up-profile',
    'Set up your profile',
    ['User'],
    [],
    ['journeys/j03-set-up-profile.spec.ts'],
    'K3',
    ['User'],
  ),
  j(
    4,
    'personal-access-token',
    'Create, use and rotate a personal access token',
    ['User'],
    [],
    ['journeys/j04-personal-access-token.spec.ts'],
    'K3',
    ['User'],
  ),
  j(
    5,
    'request-membership',
    'Request membership in a provider',
    ['User', 'Admin'],
    ['registry.organisations'],
    ['journeys/j05-request-membership.spec.ts'],
    'K4',
    ['User', 'Admin'],
  ),
  j(
    6,
    'create-service',
    'Create a service with the wizard',
    ['Provider member'],
    ['registry.services'],
    ['journeys/j06-create-service.spec.ts'],
    'K4',
    ['User'],
  ),
  j(
    7,
    'edit-service',
    'Edit a service and rename its slug',
    ['Provider member', 'Provider manager'],
    ['registry.services'],
    ['journeys/j07-edit-service.spec.ts'],
    'K4',
    ['User'],
  ),
  j(
    8,
    'find-services',
    'Find services in the catalogue',
    ['User'],
    ['registry.services'],
    ['journeys/j08-find-services.spec.ts'],
    'K4',
    ['User'],
  ),
  j(
    9,
    'submit-kpi-values-form',
    'Submit a month of KPI values with the form',
    ['Provider member'],
    ['kpi.ingestion'],
    ['journeys/j09-submit-kpi-values-form.spec.ts'],
    'K5a',
    ['User'],
  ),
  j(
    10,
    'import-kpi-values-file',
    'Import KPI values from a CSV or XLSX file',
    ['Provider member'],
    ['kpi.ingestion'],
    ['journeys/j10-import-kpi-values-file.spec.ts'],
    'K5a',
    ['User'],
  ),
  j(
    11,
    'submit-kpi-values-api',
    'Submit KPI values through the API',
    ['Provider member (script)'],
    ['kpi.ingestion', 'public-api'],
    [],
    'K5a',
    ['User'],
  ),
  j(
    12,
    'read-dashboard-and-export',
    'Read the dashboard and export the numbers (CSV or XLSX)',
    ['User'],
    ['kpi.analytics'],
    ['journeys/j12-read-dashboard-and-export.spec.ts'],
    'K5a',
    ['User'],
  ),
  j(
    13,
    'evaluate-consortium-impact',
    "Evaluate a consortium's impact",
    ['Reviewer'],
    ['kpi.impact'],
    [],
    'K5b',
    ['Reviewer'],
  ),
  j(
    14,
    'apply-to-onboard',
    'Apply to onboard a service',
    ['Applicant (anonymous)'],
    ['onboarding', 'maturity'],
    [],
    'K6',
  ),
  j(
    15,
    'review-application',
    'Review and decide an application',
    ['Reviewer', 'Applicant'],
    ['onboarding', 'maturity'],
    [],
    'K6',
    ['Reviewer'],
  ),
  j(
    16,
    'publications-and-citations',
    'Add publications and check citations',
    ['Provider member'],
    ['bibliometrics'],
    [],
    'K6',
  ),
  j(
    17,
    'explore-service-network',
    'Explore the service network',
    ['User'],
    ['network-graph'],
    [],
    'K6',
  ),
  j(
    18,
    'announcements',
    'Read and dismiss announcements',
    ['User', 'Admin'],
    ['announcements'],
    [],
    'K6',
    ['Admin'],
  ),
];

export const journeyIds = journeys.map((x) => x.id) as [string, ...string[]];

export function getJourney(id: string): Journey | undefined {
  return journeys.find((x) => x.id === id);
}

/** Path of a journey page relative to src/content/docs, without extension. */
export function journeyPagePath(x: Journey): string {
  return `user/journeys/${x.id}-${x.slug}`;
}
