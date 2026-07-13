# HeaderKit — Domain Glossary

This file is the ubiquitous language for HeaderKit. It is a glossary only — no
implementation details, no specs, no decisions. Decisions live in `docs/adr/`.

## Terms

### DNR (declarativeNetRequest)
The Chrome/Edge MV3 API for declaratively rewriting network requests. Rules are
registered with the browser, which applies them itself; the extension cannot
read or mutate individual header values at request time. HeaderKit's primary
header-rewriting mechanism on Chrome/Edge.

### webRequest
The Firefox blocking API that lets the extension inspect and mutate each
request/response in JavaScript. More capable than DNR (e.g. reading a header's
current value to append to it), but only available on HeaderKit's secondary
target, Firefox.

### Profile
A named, independently-toggleable container for a set of Rules plus its own
Filters and metadata (name, colour). Multiple Profiles can be active at the same
time; the Rules of all active Profiles apply together.

### Rule
A single modification entry belonging to a Profile — e.g. a request-header
change, a response-header change, a cookie change, or a redirect. A Rule can be
enabled or disabled on its own without disabling its Profile.

### Filter
A Profile-level constraint that limits which requests its Rules apply to — by
URL pattern, resource type, or browser tab. A URL Filter is written in a
**wildcard** form by default — a bare domain (matched together with its
subdomains) or a URL containing `*` globs — which the compiler bridges to DNR's
`urlFilter` syntax (see `friendlyUrlFilter` in `compile.ts`); a **regex** form is
the advanced escape hatch that passes a raw pattern to DNR's `regexFilter`. A
filter can be an **include** filter (only matching requests are affected) or an
**exclude** filter (matching requests are skipped). Matching capability is
bounded by what DNR's `urlFilter`/`regexFilter` can express.

### Tab Filter
A Filter that locks a Profile to a specific open tab instance ("apply only on
this tab"). It is bound to a live tab ID and becomes inactive when that tab is
closed. Implemented with session-scoped DNR rules keyed by `tabIds` plus
`chrome.tabs` lifecycle events, since tab IDs are runtime-assigned and reset on
restart.

### Action
What a header Rule does to a header: **set** (overwrite if present, add if
absent — the default), **append** (add the value after any existing value), or
**remove** (delete the header). These map directly to DNR's `modifyHeaders`
operations of the same name.

### Cookie Rule
A Rule that edits individual cookies as structured `name=value` entries. It is
sugar over the `Cookie` (request) and `Set-Cookie` (response) headers, applied
through the same header-rewriting mechanism as other Rules — it does not touch
the browser cookie jar via `chrome.cookies`.

### Redirect Rule
A Rule that redirects matching requests to another URL. Supports a **static**
whole-URL target and a **regex-substitution** target that reuses capture groups
from the URL Filter's regex (DNR's `regexSubstitution`). Fine-grained
scheme/host/path `transform` redirects are out of scope for the first phase.

### Reconcile
The idempotent operation that recomputes the full set of DNR rules from the
Profile data (the source of truth) and force-aligns the DNR engine to match it
(diff + `updateDynamicRules`, plus session-rule rebuild for Tab Filters). Run on
install, on startup, and on every Profile change.

### Native Format
HeaderKit's own JSON representation of Profiles, used for export and import. It
mirrors the Profile → Rule model directly and carries a `version` field for
future migration.

### ModHeader Format
ModHeader's exported JSON. HeaderKit can **import** it (a required migration
path for existing ModHeader users) by translating it into the Native Format on
the way in. HeaderKit never exports in this format.

### Global Pause
A single top-level switch that suspends all header rewriting at once. Pausing
clears every registered DNR rule while keeping all Profile data intact;
resuming triggers a Reconcile that restores the rules. Distinct from toggling an
individual Profile or Rule.

A Rule is compiled into DNR only when it is enabled at all three levels: Global
Pause is off, its Profile is enabled, and the Rule itself is enabled.

### Open in Tab
The action of showing the one HeaderKit UI in a full browser tab instead of the
toolbar popup. It is the same interface at a larger size — not a separate
settings page with different features. All editing, filtering, and
import/export happen in this single shared UI regardless of how it is shown.

### HeaderKit CLI
A standalone command-line tool, installed and run outside the browser, that can
create, read, and modify Profiles. Because a CLI process cannot reach
`chrome.storage.local` directly, it never edits extension state on its own; it
only takes effect while paired with a running extension through Agent Mode.

### Agent Mode
An opt-in mode, toggled explicitly from the HeaderKit UI, in which the extension
connects out to a local service started by the HeaderKit CLI so the CLI can read
and modify Profiles from outside the browser. The extension is always the party
that initiates the connection — a browser extension cannot accept inbound
connections — so nothing external can reach HeaderKit unless the user has turned
Agent Mode on. It is off by default, and the connection lives only while it is
enabled. Profile changes the CLI makes while paired land in
`chrome.storage.local` and Reconcile exactly as if they had been made in the UI.

