# 1. Profile data is the source of truth; DNR rules are a derived projection

Date: 2026-07-10

## Status

Accepted

## Context

HeaderKit targets Chrome/Edge MV3, where header rewriting is done through
`declarativeNetRequest` (DNR). Two places persist "what is currently in
effect":

- The Profile data in `chrome.storage.local` (Profiles, Rules, Filters).
- The DNR engine's own **dynamic rules**, which the browser persists across
  restarts independently of our storage.

These can drift apart: an extension upgrade changes how Profiles compile to
rules, rule IDs collide, storage is edited by import, or the MV3 service worker
is killed mid-write. The service worker has no reliable in-memory state — it is
torn down and revived at will — so we cannot treat runtime memory as authority.

Tab Filters add a second rule surface: session-scoped DNR rules keyed by live
`tabIds`, which are not persistent and must be rebuilt from scratch on startup.

## Decision

The Profile data in `chrome.storage.local` is the **single source of truth**.
DNR rules (both dynamic and session) are a **derived projection** of it, never
authored directly.

Whenever the two might diverge — `onInstalled`, `onStartup`, and on every
Profile change — the background runs an idempotent **reconcile**: recompute the
full desired rule set from Profile data, diff against the currently registered
rules, and apply the delta via `updateDynamicRules`. Session rules for Tab
Filters are rebuilt in the same pass against the set of currently open tabs.

## Consequences

- Recovery is automatic: any drift is corrected on the next reconcile trigger,
  so we never hand-patch DNR state to "fix" it.
- Reconcile must be genuinely idempotent and safe to run repeatedly, including
  when it races with itself after a worker restart.
- Rule IDs must be derived deterministically from Profile/Rule identity so a
  recompute maps to the same IDs and the diff stays minimal.
- All writes flow through Profile data first, then trigger reconcile — no code
  path may call `updateDynamicRules` as a primary action.
- Cross-device sync is explicitly out of scope, so there is only one storage
  authority to reconcile against.
