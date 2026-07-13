# HeaderKit CLI

<p><a href="./README.zh-CN.md">简体中文</a></p>

A full-featured command-line client for the [HeaderKit](../) browser extension.
It lets you create, read, and modify Profiles from a terminal by pairing with a
running extension over a local WebSocket — HeaderKit's **Agent Mode**
(see [ADR-0006](../docs/adr/0006-cli-agent-mode.md)).

Because a browser extension cannot accept inbound connections, the CLI runs a
local WebSocket server and the extension connects **out** to it — but only while
you have explicitly enabled Agent Mode. Nothing external can reach HeaderKit
otherwise.

## Install

```bash
npm install -g headerkit
# or run without installing:
npx headerkit
```

## Use

1. Start the CLI:

```bash
headerkit                 # listens on ws://127.0.0.1:10632
headerkit --port 9000     # custom port (match it in the extension)
headerkit --help          # print the full command reference and exit
headerkit --json          # machine mode for agents (see below)
```

2. In the HeaderKit extension popup, click the **Connect CLI** button (bottom
   bar) to pair. Until you do, the CLI keeps reminding you and commands won't
   run; the CLI prints `✓ Extension connected.` once paired. Run `status` to
   check.
3. Type commands (one per line) at the `headerkit>` prompt.

Only connections whose `Origin` is a browser extension (`chrome-extension://` or
`moz-extension://`) are accepted, so web pages that probe your localhost cannot
drive it. Packed, unpacked, and dev builds all pair without any extra flags.

## Commands

```
profile create [name]                 profile list | get <id>
profile rename <id> <name>            profile color <id> <#hex>
profile enable|disable|delete <id>

rule add <pid> request-header <h> <v> [--action set|append|remove]
rule add <pid> response-header <h> <v> [--action ...]
rule add <pid> cookie <request|response> <name> <v> [--action ...]
rule add <pid> redirect <target> [--regex]
rule set <pid> <rid> field=value ...  # fields: action|header|value|name|target|enabled
rule enable|disable|remove <pid> <rid>

filter add <pid> <pattern> [--regex] [--exclude]
filter remove <pid> <index>
resource <pid> [--include a,b] [--exclude c,d]

tab set <pid> <tabId> [label]         tab clear <pid>
window set <pid> <winId> <t1,t2,..> [label]   window clear <pid>

pause on|off
export                                # all profiles as multi-line JSON
import <json>                         # JSON must be single-line, no spaces
```

IDs (`profile-xxxx` / `rule-xxxx`) come from `profile list` / `profile create` /
`profile get` output — get them first, then pass them to later commands. Quote
any value with spaces: `profile create "My Profile"`. Note `import` needs
single-line JSON, so `export` output can't be pasted straight back.

Built-ins: `tabs` and `windows` list the live browser tabs/windows (with the ids
you pass to `tab set` / `window set`); `status`, `help`, `exit`.

## Agent / machine mode (`--json`)

Start with `--json` to drive the CLI programmatically. Every stdout line is a
single JSON object and the `headerkit>` prompt is suppressed, so you can parse
the stream line-by-line:

- Command replies: `{"ok":true,"result":...}` or `{"ok":false,"error":"..."}`.
  `profile create`/`rule add` put the new id in `result`; `profile list` returns
  a JSON array (not the `●/○` text lines); most edits return `result: null`.
- Pairing state arrives as events:
  `{"event":"listening","port":10632,"paired":false}`, then `{"event":"paired"}`
  once the user clicks **Connect CLI** (and `{"event":"unpaired"}` /
  `{"event":"waiting_for_pairing"}` otherwise). Wait for `paired` before sending
  commands, or you'll get `{"ok":false,"error":"Not paired yet …"}`.

Changes take effect immediately: the CLI writes through the extension into
`chrome.storage.local`, which reconciles the `declarativeNetRequest` rules just
as if you had edited them in the UI.

## Develop

```bash
npm install
npm run dev     # run from source
npm run build   # bundle to dist/index.js
```

The CLI reuses the extension's own Profile model and command grammar from
`../src/core`, so the two can never drift.
