// The generated reference tables: which file holds which kind of entry, how a row is identified,
// which page shows it, and how its cells are rendered. Used by <GeneratedTable>, the components that
// link to one entry (<EnvVar>, <Setting>, <CliCommand>, <Permission>) and the content checks.
//
// Everything here reads `src/data/generated/` (written by `pnpm sync`); nothing is typed by hand.

import { modules } from '../data/modules';
import { readGenerated } from './generated';
import { isOpenApiFile, routeRows } from './openapi';

export type Row = Record<string, unknown>;

export type ReferenceKind =
  'env' | 'cli' | 'setting' | 'permission' | 'event' | 'job' | 'registry' | 'route';

/** Rows whose module is not a module id: the kernel, and the server app (CLI commands). */
const NON_MODULES = ['kernel', 'server'] as const;

export interface Column {
  key: string;
  label: string;
  /** Name of a formatter in `formatters`. Default: `text`. */
  format?: FormatName;
}

interface KindDef {
  file: string;
  /** Plural noun for messages and empty tables. */
  noun: string;
  idOf(row: Row): string;
  /** The column that shows the id; its cell links to the row's own anchor. */
  idColumn: string;
  /** Slug of the page that shows the entries of `module`, or undefined if none does. */
  pageOf(module: string): string | undefined;
  columns: Column[];
  /** `cards` shows each row as a box with labelled lines; `table` as a table row. */
  layout: Layout;
}

export type Layout = 'table' | 'cards';

const isCore = (m: string) => m.startsWith('core.');
const moduleDir = (m: string) => modules.find((x) => x.id === m)?.dir;
/** Optional modules show their own entries on `modules/<dir>/reference` (K4 and later). */
const modulePage = (m: string) => {
  const dir = moduleDir(m);
  return dir ? `modules/${dir}/reference` : undefined;
};
const coreOr = (slug: string) => (m: string) => (isCore(m) ? slug : modulePage(m));
const coreKernelOr = (slug: string) => (m: string) =>
  isCore(m) || m === 'kernel' ? slug : modulePage(m);

export const kinds: Record<ReferenceKind, KindDef> = {
  env: {
    file: 'env.json',
    noun: 'environment variables',
    idOf: (r) => String(r.name),
    idColumn: 'name',
    pageOf: () => 'admin/reference/environment',
    layout: 'cards',
    columns: [
      { key: 'name', label: 'Variable', format: 'code' },
      { key: 'required', label: 'Required', format: 'yesno' },
      { key: 'secret', label: 'Secret', format: 'yesno' },
      { key: 'type', label: 'Type', format: 'env-type' },
      { key: 'default', label: 'Default', format: 'value' },
      { key: 'module', label: 'Read by', format: 'code' },
      { key: 'description', label: 'Description', format: 'markdown' },
    ],
  },
  cli: {
    file: 'cli.json',
    noun: 'commands',
    idOf: (r) => String(r.name),
    idColumn: 'name',
    pageOf: () => 'admin/reference/cli',
    layout: 'cards',
    columns: [
      { key: 'name', label: 'Command', format: 'code' },
      { key: 'usage', label: 'Usage', format: 'code' },
      { key: 'flags', label: 'Flags', format: 'flags' },
      { key: 'module', label: 'Module', format: 'code' },
      { key: 'description', label: 'Description', format: 'markdown' },
    ],
  },
  setting: {
    file: 'settings.json',
    noun: 'settings',
    idOf: (r) => `${String(r.module)}.${String(r.key)}`,
    idColumn: 'key',
    pageOf: coreOr('admin/reference/settings'),
    layout: 'cards',
    columns: [
      { key: 'key', label: 'Key', format: 'code' },
      { key: 'title', label: 'Title' },
      { key: 'schema', label: 'Type', format: 'schema' },
      { key: 'default', label: 'Default', format: 'value' },
      { key: 'description', label: 'Description', format: 'markdown' },
    ],
  },
  permission: {
    file: 'permissions.json',
    noun: 'permissions',
    idOf: (r) => String(r.id),
    idColumn: 'id',
    pageOf: coreOr('admin/reference/permissions'),
    layout: 'table',
    columns: [
      { key: 'id', label: 'Permission', format: 'code' },
      { key: 'scope', label: 'Scope', format: 'scope' },
      { key: 'description', label: 'Description', format: 'markdown' },
    ],
  },
  event: {
    file: 'events.json',
    noun: 'events',
    idOf: (r) => String(r.name),
    idColumn: 'name',
    pageOf: coreKernelOr('developer/reference/events'),
    layout: 'cards',
    columns: [
      { key: 'name', label: 'Event', format: 'code' },
      { key: 'payloadSchema', label: 'Payload', format: 'schema' },
      { key: 'subscribers', label: 'Subscribers', format: 'code-list' },
    ],
  },
  job: {
    file: 'jobs.json',
    noun: 'jobs',
    idOf: (r) => String(r.name),
    idColumn: 'name',
    pageOf: coreKernelOr('developer/reference/jobs'),
    layout: 'cards',
    columns: [
      { key: 'name', label: 'Job', format: 'code' },
      { key: 'schedule', label: 'Schedule (cron)', format: 'code' },
      { key: 'retryLimit', label: 'Retries' },
      { key: 'retryDelaySeconds', label: 'Retry delay', format: 'seconds' },
      { key: 'retryBackoff', label: 'Backoff', format: 'yesno' },
      { key: 'timeoutSeconds', label: 'Timeout', format: 'seconds' },
      { key: 'dataSchema', label: 'Data', format: 'schema' },
    ],
  },
  registry: {
    file: 'registries.json',
    noun: 'registries',
    idOf: (r) => String(r.name),
    idColumn: 'name',
    pageOf: coreKernelOr('developer/reference/registries'),
    layout: 'cards',
    columns: [
      { key: 'name', label: 'Registry', format: 'code' },
      { key: 'contributors', label: 'Contributors', format: 'contributors' },
      { key: 'entrySchema', label: 'Entry', format: 'schema' },
    ],
  },
  // The operations of the public API (src/lib/openapi.ts), from the spec of the profile the generated
  // reference renders. The path links to the operation's generated page, the permission to its row.
  route: {
    file: 'openapi/full.json',
    noun: 'routes',
    idOf: (r) => `${String(r.method)} ${String(r.path)}`,
    idColumn: 'method',
    pageOf: () => 'developer/api/reference',
    layout: 'table',
    columns: [
      { key: 'method', label: 'Method', format: 'code' },
      { key: 'path', label: 'Path', format: 'operation' },
      { key: 'permission', label: 'Permission', format: 'permission' },
      { key: 'summary', label: 'What it does' },
    ],
  },
};

export function kindOfFile(file: string): ReferenceKind | undefined {
  return (Object.keys(kinds) as ReferenceKind[]).find((k) => kinds[k].file === file);
}

/** The module a row belongs to: `module`, or `owner` for registries. */
export function moduleOfRow(row: Row): string {
  return String(row.module ?? row.owner ?? '');
}

/**
 * A stable HTML id for a row: the entry's id, with every character other than letters, digits,
 * `.`, `_` and `-` replaced by `-` (`docs:export` → `docs-export`, `system.ready@1` → `system.ready-1`).
 */
export function anchorOf(id: string): string {
  return id.replace(/[^A-Za-z0-9._-]/g, '-');
}

// ---------------------------------------------------------------------------------------------
// Module filters

/**
 * Checks a module filter and returns a predicate. Each entry is a module id, `kernel`, `server`, or
 * `core.*` for the seven core modules. An unknown entry fails the build, so a typo never hides rows.
 */
export function moduleFilter(
  filter: string | string[] | undefined,
  where: string,
): (row: Row) => boolean {
  if (filter === undefined) return () => true;
  const entries = Array.isArray(filter) ? filter : [filter];
  const known = new Set<string>([...modules.map((m) => m.id), ...NON_MODULES]);
  for (const e of entries) {
    if (e !== 'core.*' && !known.has(e)) {
      throw new Error(
        `${where}: unknown module "${e}" in the module filter. Use a module id, kernel, server or core.*.`,
      );
    }
  }
  return (row) => {
    const m = moduleOfRow(row);
    return entries.some((e) => (e === 'core.*' ? isCore(m) : e === m));
  };
}

// ---------------------------------------------------------------------------------------------
// Lookups for the components

export interface Entry {
  kind: ReferenceKind;
  id: string;
  row: Row;
  /** Slug of the reference page that shows this row, if one is defined. */
  page: string | undefined;
  anchor: string;
}

export function rowsOf(kind: ReferenceKind, root?: string): Row[] | undefined {
  return readRows(kinds[kind].file, root);
}

/** Rows of a generated file: a JSON array, or the operations of a spec (`openapi/<profile>.json`). */
export function readRows(file: string, root?: string): Row[] | undefined {
  if (!isOpenApiFile(file)) return readGenerated(file, root);
  const permissions = readGenerated(kinds.permission.file, root) ?? [];
  const moduleOf = (id: string) => {
    const row = permissions.find((r) => String(r.id) === id);
    return row ? moduleOfRow(row) : undefined;
  };
  return routeRows(file, moduleOf, root);
}

function entryOf(kind: ReferenceKind, row: Row): Entry {
  const id = kinds[kind].idOf(row);
  return { kind, id, row, page: kinds[kind].pageOf(moduleOfRow(row)), anchor: anchorOf(id) };
}

/** Finds one entry by its id, or fails with a message that names the component. */
export function lookup(kind: ReferenceKind, id: string, where: string, root?: string): Entry {
  const rows = rowsOf(kind, root);
  const { file, noun } = kinds[kind];
  if (!rows) {
    throw new Error(`${where}: src/data/generated/${file} does not exist. Run pnpm sync.`);
  }
  const row = rows.find((r) => kinds[kind].idOf(r) === id);
  if (!row) throw new Error(`${where}: not in the generated ${noun} (${file}). Check the id.`);
  return entryOf(kind, row);
}

/** Setting by module and key; `key` may be a path into the setting's object (`smtp.host`). */
export function lookupSetting(module: string, key: string, where: string, root?: string): Entry {
  const [top, ...path] = key.split('.');
  const entry = lookup('setting', `${module}.${top}`, where, root);
  let schema = entry.row.schema as Schema | undefined;
  for (const part of path) {
    schema = schema?.properties?.[part];
    if (!schema) {
      throw new Error(
        `${where}: the setting ${module}.${top} has no property "${path.join('.')}" in its schema.`,
      );
    }
  }
  return entry;
}

/** Every qualified setting key, with the paths into object settings (`core.notifications.smtp.host`). */
export function qualifiedSettingKeys(root?: string): Map<string, { module: string; key: string }> {
  const out = new Map<string, { module: string; key: string }>();
  const walk = (module: string, key: string, schema: Schema | undefined) => {
    out.set(`${module}.${key}`, { module, key });
    for (const [name, sub] of Object.entries(schema?.properties ?? {})) {
      walk(module, `${key}.${name}`, sub);
    }
  };
  for (const r of rowsOf('setting', root) ?? []) {
    walk(String(r.module), String(r.key), r.schema as Schema | undefined);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Rendering. Every function returns HTML in which all text from the export is escaped.

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Code, with line-break opportunities after `.`, `_`, `@` and `:` so ids wrap between their parts. */
const code = (text: string) =>
  `<code>${escapeHtml(text).replace(/([._@:])(?=[^\s])/g, '$1<wbr>')}</code>`;
/** A regular expression has no parts; it may wrap anywhere. */
const pattern = (text: string) => `<code class="kb-pattern">${escapeHtml(text)}</code>`;
const none = '<span class="kb-none">none</span>';

/**
 * Inline Markdown for descriptions: code spans, `**strong**` and links to http(s), site-relative or
 * in-page targets. Everything else, raw HTML included, is shown as text.
 */
export function renderInlineMarkdown(text: string): string {
  const parts = text.split(/(`+)([\s\S]*?)\1/);
  let html = '';
  for (let i = 0; i < parts.length; i += 3) {
    html += inlineText(parts[i]!);
    if (i + 2 < parts.length) html += code(parts[i + 2]!.trim() || parts[i + 2]!);
  }
  return html;
}

function inlineText(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
    .replace(
      /\[([^\]]+)\]\(((?:https?:\/\/|\/(?!\/)|#)[^)\s]*)\)/g,
      (_, label: string, href: string) => `<a href="${href}">${label}</a>`,
    );
}

/** A JSON value from the export (a default), in a form people read rather than JSON. */
export function renderValue(value: unknown): string {
  if (value === null || value === undefined) return none;
  if (typeof value === 'string') return value === '' ? 'empty text' : code(value);
  if (typeof value === 'number' || typeof value === 'boolean') return code(String(value));
  if (Array.isArray(value)) {
    if (value.length === 0) return 'empty list';
    if (value.every((v) => v === null || typeof v !== 'object')) {
      return value.map((v) => renderValue(v)).join(', ');
    }
    return `<ol class="kb-value">${value.map((v) => `<li>${renderValue(v)}</li>`).join('')}</ol>`;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return 'empty object';
  return `<ul class="kb-value">${entries
    .map(([k, v]) => `<li>${code(k)}: ${renderValue(v)}</li>`)
    .join('')}</ul>`;
}

export interface Schema {
  type?: string | string[];
  title?: string;
  description?: string;
  enum?: unknown[];
  const?: unknown;
  format?: string;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  minItems?: number;
  maxItems?: number;
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean | Schema;
  anyOf?: Schema[];
  oneOf?: Schema[];
  default?: unknown;
}

function range(min: number | undefined, max: number | undefined, unit = ''): string {
  if (min !== undefined && max !== undefined) return `${min} to ${max}${unit}`;
  if (min !== undefined) return `at least ${min}${unit}`;
  if (max !== undefined) return `at most ${max}${unit}`;
  return '';
}

/** One line that says what a schema accepts: `integer, 1 to 3650`, `list of string (uuid)`. */
export function schemaType(s: Schema | undefined | null): string {
  if (!s || Object.keys(s).length === 0) return 'any value';
  if (s.enum) return `one of ${s.enum.map((v) => renderValue(v)).join(', ')}`;
  if (s.const !== undefined) return renderValue(s.const);
  const alternatives = s.anyOf ?? s.oneOf;
  if (alternatives) return alternatives.map((a) => schemaType(a)).join(' or ');
  const types = Array.isArray(s.type) ? s.type : s.type ? [s.type] : [];
  if (types.length === 0) return 'any value';
  return types
    .map((t) => {
      switch (t) {
        case 'string': {
          const facets = [
            s.format ? escapeHtml(s.format) : s.pattern ? `matching ${pattern(s.pattern)}` : '',
            range(s.minLength, s.maxLength, ' characters'),
          ].filter(Boolean);
          return facets.length ? `string (${facets.join(', ')})` : 'string';
        }
        case 'integer':
        case 'number': {
          const r = range(s.minimum ?? s.exclusiveMinimum, s.maximum ?? s.exclusiveMaximum);
          return r ? `${t}, ${r}` : t;
        }
        case 'array': {
          const r = range(s.minItems, s.maxItems, ' items');
          return `list of ${schemaType(s.items)}${r ? ` (${r})` : ''}`;
        }
        case 'object': {
          const extra = s.additionalProperties;
          if (!s.properties && extra && typeof extra === 'object') {
            return `map of string to ${schemaType(extra)}`;
          }
          return 'object';
        }
        default:
          return escapeHtml(t);
      }
    })
    .join(' or ');
}

/** A schema with its properties as a nested list: name, type, title, default and description. */
export function renderSchema(s: Schema | undefined | null): string {
  if (!s) return none;
  const props = s.properties ?? (s.type === 'array' ? s.items?.properties : undefined);
  const required = new Set((s.type === 'array' ? s.items?.required : s.required) ?? []);
  let html = schemaType(s);
  if (props && Object.keys(props).length > 0) {
    html += `<ul class="kb-schema">${Object.entries(props)
      .map(([name, p]) => {
        const bits = [
          p.title ? escapeHtml(p.title) : '',
          required.has(name) ? 'required' : '',
          p.default !== undefined ? `default ${renderValue(p.default)}` : '',
        ].filter(Boolean);
        const desc = p.description ? ` ${renderInlineMarkdown(p.description)}` : '';
        return `<li>${code(name)}${bits.length ? ` (${bits.join('; ')})` : ''}: ${renderSchema({ ...p, title: undefined, description: undefined, default: undefined })}${desc}</li>`;
      })
      .join('')}</ul>`;
  }
  return html;
}

// ---------------------------------------------------------------------------------------------
// Cell formatters, by name so that MDX pages can choose them.

export const formatters = {
  text: (v: unknown) => (v === null || v === undefined ? '' : escapeHtml(String(v))),
  code: (v: unknown) => (v === null || v === undefined || v === '' ? none : code(String(v))),
  markdown: (v: unknown) => (typeof v === 'string' ? renderInlineMarkdown(v) : ''),
  value: (v: unknown) => renderValue(v),
  schema: (v: unknown) => renderSchema(v as Schema | null),
  yesno: (v: unknown) => (v === true ? 'yes' : v === false ? 'no' : ''),
  seconds: (v: unknown) => (typeof v === 'number' ? `${v} s` : none),
  scope: (v: unknown) => (v === null || v === undefined ? none : escapeHtml(String(v))),
  'code-list': (v: unknown) =>
    Array.isArray(v) && v.length > 0 ? v.map((x) => code(String(x))).join(', ') : none,
  'env-type': (v: unknown, row: Row) =>
    Array.isArray(row.values) && row.values.length > 0
      ? `one of ${row.values.map((x) => code(String(x))).join(', ')}`
      : escapeHtml(String(v ?? '')),
  flags: (v: unknown) => {
    if (!Array.isArray(v) || v.length === 0) return none;
    const items = (v as Row[]).map((f) => {
      const value = f.value ? ` <${String(f.value)}>` : '';
      return `<li>${code(`${String(f.name)}${value}`)}${f.required ? ' (required)' : ''}</li>`;
    });
    return `<ul class="kb-flags">${items.join('')}</ul>`;
  },
  // Route rows (kind `route`): <GeneratedTable> adds `operationHref` and `permissionHref`.
  operation: (v: unknown, row: Row) =>
    typeof row.operationHref === 'string'
      ? `<a href="${escapeHtml(row.operationHref)}">${code(String(v))}</a>`
      : code(String(v)),
  permission: (v: unknown, row: Row) => {
    if (v === null || v === undefined) return none;
    return typeof row.permissionHref === 'string'
      ? `<a class="kb-ref kb-permission" href="${escapeHtml(row.permissionHref)}">${code(String(v))}</a>`
      : code(String(v));
  },
  contributors: (v: unknown) => {
    if (!Array.isArray(v) || v.length === 0) return none;
    const items = (v as Row[]).map((c) => {
      const n = Number(c.entries);
      return `<li>${code(String(c.module))}: ${n} ${n === 1 ? 'entry' : 'entries'}</li>`;
    });
    return `<ul class="kb-contributors">${items.join('')}</ul>`;
  },
} satisfies Record<string, (v: unknown, row: Row) => string>;

export type FormatName = keyof typeof formatters;

export function formatCell(column: Column, row: Row): string {
  const format = column.format ?? 'text';
  const fn = formatters[format] as ((v: unknown, row: Row) => string) | undefined;
  if (!fn) {
    throw new Error(
      `<GeneratedTable>: unknown format "${format}". Use one of ${Object.keys(formatters).join(', ')}.`,
    );
  }
  return fn(row[column.key], row);
}

/**
 * Resolves the `columns` prop: a column key alone takes the label and format the kind defines for
 * it; an object may override the label or the format.
 */
export function resolveColumns(
  kind: ReferenceKind | undefined,
  rows: Row[],
  columns: (string | { key: string; label?: string; format?: FormatName })[] | undefined,
): Column[] {
  const defaults = kind ? kinds[kind].columns : [];
  if (!columns) {
    return defaults.length > 0
      ? defaults
      : Object.keys(rows[0] ?? {}).map((key) => ({ key, label: key }));
  }
  return columns.map((c) => {
    const key = typeof c === 'string' ? c : c.key;
    const base = defaults.find((d) => d.key === key) ?? { key, label: key };
    return typeof c === 'string' ? base : { ...base, ...c, label: c.label ?? base.label };
  });
}
