import { readGenerated } from './generated';

export interface JourneyScreenshot {
  journey: string;
  slug: string;
  number: number;
  /** Paths relative to the export root, for example `screenshots/j01/01-account-pending.light.png`. */
  light: string;
  dark: string;
}

/** The export's entry for one journey screenshot, or an error that says what exists. */
export function findJourneyScreenshot(
  journey: string,
  name: string,
  root?: string,
): JourneyScreenshot {
  const where = `<JourneyShot journey="${journey}" name="${name}">`;
  const rows = readGenerated('screenshots.json', root) as JourneyScreenshot[] | undefined;
  if (!rows)
    throw new Error(`${where}: src/data/generated/screenshots.json does not exist. Run pnpm sync.`);
  const shot = rows.find((r) => r.journey === journey && r.slug === name);
  if (!shot) {
    const names = rows.filter((r) => r.journey === journey).map((r) => r.slug);
    throw new Error(
      `${where}: the docs export has no such screenshot. ${
        names.length
          ? `Pictures of ${journey}: ${names.join(', ')}.`
          : `It has no pictures of ${journey}.`
      }`,
    );
  }
  return shot;
}
