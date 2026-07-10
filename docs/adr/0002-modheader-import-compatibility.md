# 2. Import ModHeader's format, export only our own

Date: 2026-07-10

## Status

Accepted

## Context

HeaderKit has no cloud sync or account layer (see scope), so JSON import/export
is the only way users move configuration between machines and colleagues.

A large share of HeaderKit's intended users are existing ModHeader users. Being
able to drop their exported ModHeader JSON straight in is a stated hard
requirement — it removes the main friction of switching.

ModHeader's export format is its own private, undocumented schema. It evolves on
ModHeader's schedule, contains fields for features HeaderKit does not implement
(e.g. cloud/account/paid concepts), and is not something we control.

## Decision

HeaderKit defines its own **Native Format** for export and import: a JSON shape
that mirrors the Profile → Rule model directly and carries a `version` field.

HeaderKit **also imports the ModHeader Format**, translating it into the Native
Format at the boundary. Import is one-directional: we read ModHeader JSON but we
never emit it. All exports are Native Format only.

Unrecognised or unsupported ModHeader fields are dropped on import rather than
faithfully round-tripped.

## Consequences

- There is a dedicated, isolated translation layer for ModHeader → Native that
  can absorb ModHeader schema quirks without leaking them into the core model.
- We take on maintenance risk: ModHeader can change its export shape at any
  time and break import. This is accepted because import is best-effort
  migration, not a guaranteed-stable contract.
- ModHeader features outside HeaderKit's scope are silently dropped on import;
  the imported Profile is a lossy but functional equivalent.
- Because we never export ModHeader Format, we are not locked into tracking
  their schema for round-trips — only for the read path.
