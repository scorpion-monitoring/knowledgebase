import { readGenerated } from './generated';

/** Permission ids from the generated `permissions.json`, or undefined before `pnpm sync` wrote it. */
export function knownPermissionIds(root?: string): Set<string> | undefined {
  const rows = readGenerated('permissions.json', root);
  return rows ? new Set(rows.map((r) => String(r.id))) : undefined;
}

/**
 * Checks a permission id. Returns true when it was checked against the generated permissions, false
 * when only its shape could be checked (no generated data).
 */
export function assertKnownPermission(
  id: string,
  /** The known ids; `null` means there is no generated data. Default: read it. */
  known: Set<string> | null = knownPermissionIds() ?? null,
): boolean {
  if (!/^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/i.test(id)) {
    throw new Error(`<Permission id="${id}">: not a permission id (expected dotted segments).`);
  }
  if (known && !known.has(id)) {
    throw new Error(`<Permission id="${id}">: not in the generated permissions. Check the id.`);
  }
  return known !== null;
}
