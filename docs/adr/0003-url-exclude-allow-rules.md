# 3. URL exclude filters compile to higher-priority `allow` rules

Date: 2026-07-10

## Status

Accepted

## Context

A Profile's URL Filter can be an **include** (only matching requests are
affected) or an **exclude** (matching requests are skipped) — see the Filter
term in `CONTEXT.md`.

Include maps cleanly onto a single DNR rule: the pattern becomes the condition's
`urlFilter`/`regexFilter`. Exclude has no direct expression: a DNR
`RuleCondition` has no "excluded urlFilter" field. `excludedRequestDomains`
exists but only covers domains, not arbitrary wildcard/regex URL patterns, so it
cannot express the same matching power as our include filters.

DNR resolves competing rules by action priority: an `allow` rule that matches a
request suppresses lower-or-equal-priority `modifyHeaders` rules for that
request. This is the mechanism DNR provides for carving exceptions out of a
broader match.

## Decision

Each Profile compiles its `modifyHeaders` rules at a base priority. For every
**exclude** URL filter on that Profile, the compiler additionally emits one
`allow` rule whose condition carries the exclude pattern
(`urlFilter`/`regexFilter` per the filter mode) at a **higher priority** than
the Profile's `modifyHeaders` rules.

On a request matching an exclude pattern, the higher-priority `allow` wins and
the Profile's header modifications do not apply. On all other matching requests,
the `modifyHeaders` rules apply normally.

Consequences for identity (ADR-0001): allow rules also need deterministic IDs
derived from the Profile + filter identity, disjoint from `modifyHeaders` rule
IDs, so reconcile diffs stay minimal.

## Consequences

- The compiler is no longer "one Rule → one DNR rule": a Profile with exclude
  filters emits extra `allow` rules beyond its per-Rule `modifyHeaders` rules.
- Priorities become meaningful: `allow` rules must outrank the `modifyHeaders`
  rules they guard. We reserve a higher priority band for allow rules.
- Exclude is Profile-scoped: an `allow` rule suppresses *all* of that Profile's
  header modifications for matching requests, matching the Filter's
  Profile-level semantics.
- An `allow` rule can also suppress lower-priority rules from *other* Profiles
  if their priorities overlap; we keep every Profile's rules in the same base
  band and accept that exclude is a coarse, per-request "skip", consistent with
  how DNR allow-listing works.
- Deterministic allow-rule IDs must not collide with `modifyHeaders` rule IDs.
