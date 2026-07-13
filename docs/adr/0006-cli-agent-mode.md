# 6. A CLI drives HeaderKit live over a user-initiated local WebSocket (Agent Mode)

Date: 2026-07-13

## Status

Accepted

## Context

We want a full-featured command-line tool that can create, read, and modify
Profiles from outside the browser (see the HeaderKit CLI and Agent Mode terms in
`CONTEXT.md`).

The hard constraint is that Profile state is `chrome.storage.local` inside the
extension sandbox (ADR-0001), which no ordinary OS process can touch, and a
browser extension **cannot accept inbound connections** — an MV3 service worker
cannot listen on a socket. So any external tool can only reach HeaderKit if the
extension itself dials out. Whatever channel we pick keeps the service worker
alive while connected, which Chrome discourages and which in practice needs a
periodic heartbeat plus reconnect handling.

## Decision

Add a Node + TypeScript CLI, distributed on npm, that **reuses `src/core`**
(model, `profile-ops`, `native-format`) so the CLI and the extension share one
Profile model and can never drift.

- The CLI is a **single interactive REPL process** that starts a **local
  WebSocket server** (`ws://127.0.0.1:8787` by default, port overridable).
- The extension exposes an explicit **Agent Mode** toggle. Turning it on writes
  an `agentMode` flag to storage; the **background service worker** (not the
  popup, which can close) reads the flag, connects out to the CLI's server,
  holds the connection with a ~20s heartbeat, and disconnects — letting the
  worker sleep again — when Agent Mode is turned off.
- Authentication is an **Origin allowlist only**: the server accepts a
  connection only when its `Origin` is `chrome-extension://<HeaderKit id>`
  (the browser sets this and page JS cannot forge it), with a dev override for
  unpacked builds. No pairing code.
- The wire protocol is **operation-based**, not state-based: the CLI sends
  intents (add-rule, set-header, rename-profile, set-tab-filter, …) and the
  extension applies them through `profile-ops` onto the full stored Profile.
  This preserves fields the CLI does not model and avoids clobbering concurrent
  UI edits by overwriting the whole `profiles` array.
- Scope is full CRUD over Profiles, Rules, URL filters, resource-type filters,
  Global Pause, and Native Format import/export. **Tab and Window filters are
  also editable**: the live connection lets the CLI ask the extension for the
  current tabs/windows (`list-tabs` / `list-windows`), and binding commands take
  a raw `tabId` / `windowId`.
- `useHeaderKit` is changed to subscribe to `storage.onChanged` so an open popup
  reflects CLI edits live instead of clobbering them on its next write.

## Considered Options

- **Native Messaging.** Strictly safer — Chrome launches the host over stdio
  with no network port at all and an `allowed_origins` allowlist, so the whole
  malicious-web-page threat simply does not exist. Rejected for the first cut
  because it requires installing a host manifest into per-browser, per-OS
  locations (Windows via the registry) and a stable extension ID, which is more
  one-time setup than "run the CLI." The WebSocket path trades that install
  complexity for a runtime Origin check.
- **File-only CLI.** The CLI edits Native Format JSON on disk and the user
  imports/exports through the UI. Simplest and needs no browser integration, but
  it is not "directly modify the live extension," so it fails the core intent.

## Consequences

- The service worker is kept alive (heartbeat + reconnect) for as long as Agent
  Mode is on; this cost is opt-in and bounded to that window.
- A local WebSocket server is reachable by any web page the user visits; the
  Origin allowlist is the only thing standing between a malicious page and the
  ability to rewrite the user's headers. A local process that forges the Origin
  header is explicitly out of scope (it implies the machine is already
  compromised).
- Tab/Window bindings made from the CLI inherit ADR-0004/0005 semantics: the ids
  are runtime-assigned and go stale on restart, which is acceptable because Agent
  Mode already requires the browser to be running.
- The extension gains a second writer of `chrome.storage.local`; correctness
  relies on all mutations flowing through `profile-ops` on the current stored
  state rather than through whole-array replacement.
