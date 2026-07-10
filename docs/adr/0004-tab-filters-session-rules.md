# 4. Tab filters compile to session rules keyed by tabId

Date: 2026-07-10

## Status

Accepted

## Context

A Tab Filter locks a Profile to a single open tab instance — "apply only on
this tab" (see the Tab Filter term in `CONTEXT.md`). It is bound to a live tab
ID and becomes inactive when that tab closes.

DNR expresses per-tab matching through `condition.tabIds`, but that field is
**only valid on session-scoped rules** (`updateSessionRules`), not on the
persisted dynamic rules the rest of HeaderKit uses. Tab IDs are runtime-assigned
by the browser, reset on restart, and are meaningless to persist. Session rules
are themselves non-persistent and must be rebuilt from scratch on every service
worker start.

Our existing reconcile (ADR-0001) drives only dynamic rules from Profile data.

## Decision

A Profile carries an optional `tabFilter` holding a live `tabId`. When set, the
**entire Profile** is scoped to that tab:

- The compiler emits that Profile's rules as **session rules** with
  `condition.tabIds = [tabId]`, and **excludes them from the dynamic rule set**.
- A Profile without a `tabFilter` compiles to dynamic rules exactly as before.

Reconcile gains a parallel session-rule pass: it recomputes the desired session
rules from the tab-filtered Profiles and force-aligns the session ruleset via
`updateSessionRules` (same idempotent diff as dynamic rules). Session rule IDs
live in their own deterministic namespace so they never collide with dynamic
rule IDs.

The background rebuilds session rules on startup and whenever a filtered tab
closes (a closed tab's `tabFilter` yields no matching rules, so its session
rules are diffed away).

## Consequences

- The compiler now has two outputs: dynamic rules and session rules. Tab-filtered
  Profiles contribute only to the latter.
- Reconcile runs two diffs (dynamic + session) against two gateways. Session
  alignment must tolerate the browser having dropped all session rules on
  restart — a full rebuild is just a diff from empty.
- Tab IDs are never written to `chrome.storage.local` as a durable identity; a
  stored `tabFilter.tabId` from a previous browser session is simply stale and
  produces no active rules until re-bound.
- Because a Tab Filter scopes the whole Profile, it composes with the Profile's
  URL and resource-type filters: the session rule's condition still carries
  `urlFilter`/`resourceTypes`, plus `tabIds`.
