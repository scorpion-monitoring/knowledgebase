# 0003. Generate reference material from a Scorpion docs export

Date: 2026-10-30

Status: accepted

## Context

Permissions, settings and environment variables change with each module. Hand-copied tables drift from the released behaviour. Scorpion has no docs export yet (request R1).

## Decision

Reference pages are generated from a Scorpion docs export through `pnpm sync` into `src/data/generated/`, which is never edited by hand. Until the export exists, tables are written by hand from the module `README.md` files at the release tag, each with a `{/* source: … */}` comment. The content checks list every such comment.

## Consequences

The KB is correct by construction once the export exists.

Amended 2026-12-02: the export exists since Scorpion `v0.14.0` (R1). `pnpm sync` is implemented, moved forward from K3 to K2; it pins the archive's SHA-256 in `scorpion.json`, and CI runs `pnpm sync --check`. `modules.ts` and `profiles.ts` read the generated files and keep by hand only what the export does not carry. Until then the source comments keep the debt visible, and `sync` and `screenshots` only print that they are not available until K3.
