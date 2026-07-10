# 5. Window filters are a dynamically-tracked expansion of tab IDs

Date: 2026-07-10

## Status

Accepted

## Context

A Window Filter locks a Profile to a single browser window — "apply only on
this window". It is the window-level sibling of the Tab Filter (ADR-0004).

DNR rule conditions can match `tabIds`, but there is **no `windowId`
condition**. The only way to scope rules to a window is to enumerate that
window's tabs and match their `tabIds`. A window's tab set is not fixed: tabs
open, close, and move between windows over the window's lifetime.

## Decision

A Profile carries an optional `windowFilter` holding the bound `windowId` plus a
**resolved snapshot of the tab IDs** currently in that window (`tabIds`). Like a
Tab Filter, a window-filtered Profile compiles to **session rules** whose
condition carries those `tabIds`, and is excluded from dynamic rules.

The resolved `tabIds` are kept current **dynamically** by the background: it
listens to tab lifecycle events (`tabs.onCreated`, `onRemoved`, `onAttached`,
`onDetached`) and, on any change, re-queries the tabs of every bound window,
writes the refreshed `tabIds` back into the affected Profiles, and lets the
normal storage-change reconcile rebuild the session rules.

The compiler and reconcile treat window filters exactly like tab filters once
the `tabIds` are resolved — they are just another source of a `tabIds`
condition. Only the background differs, because only it owns the live
window→tabs mapping.

## Consequences

- New tabs opened in a bound window start applying the Profile's rules once the
  background observes the tab event and refreshes `tabIds` — near-immediate, not
  instantaneous.
- The stored `tabIds` in a `windowFilter` are a cache derived from `windowId`;
  the `windowId` is the real identity. On restart the cache is stale until the
  background re-resolves it.
- The background now maintains window state and writes resolved tab IDs back to
  Profile data. This is the one place that writes derived tab IDs into the source
  of truth; it is idempotent and converges to the browser's actual window state.
- A window filter with an empty resolved tab set (window closed, or not yet
  resolved) produces no session rules, so it is simply inert — consistent with a
  closed-tab Tab Filter.
