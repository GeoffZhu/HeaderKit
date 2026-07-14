import { createInterface } from 'node:readline';
import { WebSocketServer, type WebSocket } from 'ws';
import { parseCommand } from '../../src/core/agent-parse';
import { isExtensionOrigin } from '../../src/core/agent-origin';
import type {
  ProfileSummary,
  Request,
  RequestEnvelope,
  ResponseEnvelope,
  TabInfo,
  WindowInfo,
} from '../../src/core/agent-protocol';

const DEFAULT_PORT = 10632;
const REQUEST_TIMEOUT_MS = 10_000;
const PAIRING_INSTRUCTION =
  'Open the HeaderKit extension popup and click "Connect CLI" to pair.';

interface Options {
  port: number;
}

function parseArgs(argv: string[]): Options {
  const opts: Options = { port: DEFAULT_PORT };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port') {
      opts.port = Number(argv[++i]);
    }
  }
  return opts;
}

/** One extension connection at a time (ADR-0006): a newer pairing supersedes an
 * older one, and requests are correlated to replies by an incrementing id. */
class Bridge {
  private socket: WebSocket | null = null;
  private nextId = 1;
  private readonly pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (err: Error) => void; timer: NodeJS.Timeout }
  >();

  attach(socket: WebSocket): void {
    if (this.socket) this.socket.close();
    this.socket = socket;
    socket.on('message', (data) => this.onMessage(data.toString()));
    socket.on('close', () => {
      if (this.socket === socket) {
        this.socket = null;
        human('✗ Extension disconnected. Click "Connect CLI" in the HeaderKit popup to re-pair.');
        emit({ event: 'unpaired', message: PAIRING_INSTRUCTION });
      }
    });
  }

  get connected(): boolean {
    return this.socket !== null;
  }

  send(request: Request): Promise<unknown> {
    if (!this.socket) {
      return Promise.reject(
        new Error('Not paired yet — open the HeaderKit extension popup and click "Connect CLI" to connect, then retry.'),
      );
    }
    const id = this.nextId++;
    const envelope: RequestEnvelope = { id, request };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Timed out waiting for the extension.'));
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer });
      this.socket!.send(JSON.stringify(envelope));
    });
  }

  private onMessage(raw: string): void {
    let msg: ResponseEnvelope & { t?: string };
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (msg.t === 'hb' || typeof msg.id !== 'number') return; // heartbeat / noise
    const entry = this.pending.get(msg.id);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.pending.delete(msg.id);
    if (msg.ok) entry.resolve(msg.result);
    else entry.reject(new Error(msg.error ?? 'Unknown error'));
  }
}

function startServer(opts: Options, bridge: Bridge): void {
  const server = new WebSocketServer({
    host: '127.0.0.1',
    port: opts.port,
    verifyClient: ({ origin }: { origin?: string }) => {
      // Any browser-extension origin may pair; a web page probing localhost gets
      // its own (http/https) origin and is rejected.
      const ok = isExtensionOrigin(origin);
      human(`Handshake from origin ${origin ?? '(none)'} → ${ok ? 'accepted' : 'REJECTED'}`);
      return ok;
    },
  });
  server.on('connection', (socket) => {
    bridge.attach(socket);
    human('✓ Extension connected. You can run commands now — "help" for the list.');
    emit({ event: 'paired' });
  });
  server.on('listening', () => {
    human(`HeaderKit CLI listening on ws://127.0.0.1:${opts.port}`);
    human('');
    human('┌────────────────────────────────────────────────────────────────────────┐');
    human('│  NOT PAIRED YET. To connect:                                           │');
    human('│    open the HeaderKit extension popup → click the "Connect CLI" button.│');
    human('│  Commands do nothing until paired. Type "status" to check.             │');
    human('└────────────────────────────────────────────────────────────────────────┘');
    human('Then type one command per line. "help" for commands, "exit" to quit.');
    emit({
      event: 'listening',
      port: opts.port,
      paired: false,
      message: PAIRING_INSTRUCTION,
    });
  });
  server.on('error', (err) => {
    human(`Server error: ${err.message}`);
    emit({ event: 'error', error: err.message });
    process.exit(1);
  });
}

/** Until the extension pairs, keep reminding the operator to enable Agent Mode,
 * so an agent watching the output isn't left guessing why commands fail. */
function startPairingReminder(bridge: Bridge, port: number): void {
  const timer = setInterval(() => {
    if (!bridge.connected) {
      human(`⏳ Still waiting to pair — click "Connect CLI" in the HeaderKit extension popup (server: ws://127.0.0.1:${port}).`);
      emit({ event: 'waiting_for_pairing', port, message: PAIRING_INSTRUCTION });
    }
  }, 15_000);
  // Don't let the reminder keep the process alive on its own.
  timer.unref?.();
}

const HELP = `HeaderKit CLI — an interactive REPL that reads and edits the HeaderKit browser
extension's Profiles. You type ONE command per line; each change takes effect
immediately, exactly as if it were made in the extension UI.

START-UP FLAGS
  --help, -h        print this help and exit
  --json            machine mode: every stdout line is one JSON object, no
                    prompt (recommended when driving this tool from an agent)
  --port <n>        server port (default 10632; must match the extension)

GETTING CONNECTED (required — no command works until paired)
  This CLI runs a local server and waits for the extension to connect to it.
  1. Open the HeaderKit extension popup in your browser.
  2. Click the "Connect CLI" button (bottom bar) to pair.
  3. Run "status" — it prints "Connected" once paired.

CONVENTIONS (read before scripting this tool)
  • IDs look like "profile-xxxx" / "rule-xxxx". You never invent them: get a
    <pid> from "profile list" or the JSON of "profile create"/"profile get",
    and a <rid> from the rules[] in "profile get". Then pass them on.
  • Quote any value containing spaces:  profile create "My Profile"
  • "profile create" seeds ONE empty request-header rule you can edit.
  • Flags:  --action set|append|remove (default: set),  --regex,  --exclude

COMMANDS
  profile create [name]                 create a profile → returns { profileId }
  profile list                          list: ●/○ <id>  <name>  (N rules)
  profile get <id>                      full profile as JSON (rules[].id = <rid>)
  profile rename <id> <name>
  profile color <id> <#hex>             e.g. #ff8800
  profile enable|disable|delete <id>
  rule add <pid> request-header <h> <v> [--action ...]   → returns { ruleId }
  rule add <pid> response-header <h> <v> [--action ...]
  rule add <pid> cookie <request|response> <name> <v> [--action ...]
  rule add <pid> redirect <target> [--regex]
  rule set <pid> <rid> <field>=<value> ...   fields: action|header|value|name|
                                             target|enabled  (NOT flags, e.g.
                                             rule set <pid> <rid> action=append)
  rule enable|disable|remove <pid> <rid>
  filter add <pid> <pattern> [--regex] [--exclude]
  filter remove <pid> <index>          (index from urlFilters[] in profile get)
  resource <pid> [--include a,b] [--exclude c,d]
  tab set <pid> <tabId> [label]        tab clear <pid>
  window set <pid> <winId> <t1,t2,..> [label]   window clear <pid>
  pause on|off                         globally pause / resume all rules
  export                               all profiles as multi-line JSON
  import <json>                        JSON MUST be single-line with no spaces;
                                       do NOT paste "export" output back directly

BUILT-INS
  tabs        list live browser tabs with the <tabId>s to bind
  windows     list live browser windows (the focused one is marked)
  status      show whether the extension is paired
  help        this help
  exit|quit   quit

OUTPUT (what to parse)
  Human mode: most edits print "ok"; "profile create"/"rule add" print JSON with
  the new id; "profile get"/"export" print JSON; "profile list" prints one ●/○
  line per profile (● = enabled, ○ = disabled) — not JSON.
  --json mode: every line is one JSON object. Command replies are
  {"ok":true,"result":...} or {"ok":false,"error":"..."}; pairing state arrives
  as {"event":"listening|paired|unpaired|waiting_for_pairing",...}. In this mode
  "profile list" returns a JSON array, so nothing needs special text parsing.`;

async function runLine(line: string, bridge: Bridge): Promise<void> {
  const trimmed = line.trim();
  if (trimmed === '') return;

  switch (trimmed) {
    case 'help':
      if (jsonMode) emit({ ok: true, result: { help: HELP } });
      else log(HELP);
      return;
    case 'status':
      if (jsonMode) {
        emit({ ok: true, result: { connected: bridge.connected } });
      } else {
        log(
          bridge.connected
            ? 'Connected — the extension is paired and ready.'
            : 'Not paired — open the HeaderKit extension popup and click "Connect CLI" to connect.',
        );
      }
      return;
    case 'tabs':
      printTabs((await bridge.send({ kind: 'list-tabs' })) as TabInfo[]);
      return;
    case 'windows':
      printWindows((await bridge.send({ kind: 'list-windows' })) as WindowInfo[]);
      return;
  }

  const operation = parseCommand(trimmed);
  if (!operation) return;
  const result = await bridge.send({ kind: 'operation', operation });
  printResult(result);
}

function printResult(result: unknown): void {
  if (jsonMode) {
    emit({ ok: true, result: result ?? null });
    return;
  }
  if (result === undefined || result === null) {
    log('ok');
  } else if (isSummaryList(result)) {
    printProfiles(result);
  } else if (typeof result === 'string') {
    log(result);
  } else {
    log(JSON.stringify(result, null, 2));
  }
}

function isSummaryList(value: unknown): value is ProfileSummary[] {
  return Array.isArray(value) && value.every((v) => v && typeof v === 'object' && 'ruleCount' in v);
}

function printProfiles(profiles: ProfileSummary[]): void {
  if (profiles.length === 0) {
    log('(no profiles)');
    return;
  }
  for (const p of profiles) {
    log(`${p.enabled ? '●' : '○'} ${p.id}  ${p.name}  (${p.ruleCount} rule${p.ruleCount === 1 ? '' : 's'})`);
  }
}

function printTabs(tabs: TabInfo[]): void {
  if (jsonMode) {
    emit({ ok: true, result: tabs });
    return;
  }
  if (tabs.length === 0) {
    log('(no tabs)');
    return;
  }
  for (const t of tabs) {
    log(`tab ${t.tabId}  [win ${t.windowId}]  ${t.title || t.url}`);
  }
}

function printWindows(windows: WindowInfo[]): void {
  if (jsonMode) {
    emit({ ok: true, result: windows });
    return;
  }
  if (windows.length === 0) {
    log('(no windows)');
    return;
  }
  for (const w of windows) {
    log(`window ${w.windowId}  ${w.tabCount} tab${w.tabCount === 1 ? '' : 's'}${w.focused ? '  (focused)' : ''}`);
  }
}

/** In --json mode every line of stdout is a single JSON object, so an agent can
 * parse the stream line-by-line. In human mode it's the friendly text REPL. */
let jsonMode = false;

/** Raw line writer. */
function log(message: string): void {
  process.stdout.write(`${message}\n`);
}

/** Human-only text (banners, prompts, status prose). Silent in --json mode. */
function human(message: string): void {
  if (!jsonMode) log(message);
}

/** One machine-readable JSON line. No-op in human mode. */
function emit(payload: Record<string, unknown>): void {
  if (jsonMode) log(JSON.stringify(payload));
}

function main(): void {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    log(HELP);
    process.exit(0);
  }

  jsonMode = argv.includes('--json');

  const opts = parseArgs(argv);
  const bridge = new Bridge();
  startServer(opts, bridge);
  startPairingReminder(bridge, opts.port);

  // In --json mode drop the "headerkit> " prompt and force non-terminal mode so
  // readline never echoes or redraws input — every stdout line stays pure JSON.
  const prompt = jsonMode ? '' : 'headerkit> ';
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt,
    terminal: jsonMode ? false : undefined,
  });
  rl.prompt();
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (trimmed === 'exit' || trimmed === 'quit') {
      rl.close();
      return;
    }
    runLine(line, bridge)
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : String(err);
        if (jsonMode) emit({ ok: false, error: message });
        else log(`Error: ${message}`);
      })
      .finally(() => rl.prompt());
  });
  rl.on('close', () => process.exit(0));
}

main();
