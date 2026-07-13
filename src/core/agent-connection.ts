import { browser } from 'wxt/browser';
import { applyOperation } from './agent-apply';
import {
  DEFAULT_AGENT_PORT,
  loadAgentSettings,
  loadState,
  saveAgentStatus,
  saveProfiles,
  setGlobalPaused,
} from './storage';
import type { AgentSettings, AgentStatus } from './storage';
import type { Request, RequestEnvelope, ResponseEnvelope, TabInfo, WindowInfo } from './agent-protocol';

/**
 * The extension half of Agent Mode (ADR-0006). It runs in the background service
 * worker — which outlives the popup — and, only while the user has Agent Mode
 * enabled, connects OUT to the CLI's local WebSocket server, answers the
 * requests it sends, and keeps itself alive with a heartbeat. A browser
 * extension cannot listen for inbound connections, so this outbound, opt-in
 * connection is the whole mechanism.
 */

// Chrome resets a service worker's idle timer on WebSocket activity (Chrome
// 116+), but an idle port can still be reclaimed, so we nudge it periodically.
const HEARTBEAT_MS = 20_000;
const RECONNECT_MS = 3_000;

let socket: WebSocket | null = null;
let heartbeat: ReturnType<typeof setInterval> | undefined;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
let desired: AgentSettings = { enabled: false, port: DEFAULT_AGENT_PORT };
let lastStatus: AgentStatus | null = null;

/** Publishes the live connection state to storage so the popup can reflect
 * connecting-vs-connected. De-duped so reconnect churn doesn't spam storage. */
function setStatus(status: AgentStatus): void {
  if (status === lastStatus) return;
  lastStatus = status;
  void saveAgentStatus(status);
}

/** Starts watching Agent Mode settings and connects/disconnects to match them.
 * Safe to call on every service-worker wake-up. */
export async function initAgentClient(): Promise<void> {
  desired = await loadAgentSettings();
  browser.storage.local.onChanged.addListener(() => void onSettingsMaybeChanged());
  reconcileConnection();
}

async function onSettingsMaybeChanged(): Promise<void> {
  const next = await loadAgentSettings();
  if (next.enabled !== desired.enabled || next.port !== desired.port) {
    desired = next;
    // A port change while connected needs a fresh socket.
    disconnect();
    reconcileConnection();
  }
}

function reconcileConnection(): void {
  if (desired.enabled && !socket) {
    connect();
  } else if (!desired.enabled) {
    disconnect();
  }
}

function connect(): void {
  clearTimeout(reconnectTimer);
  setStatus('connecting');
  const ws = new WebSocket(`ws://127.0.0.1:${desired.port}`);
  socket = ws;
  ws.onopen = () => {
    setStatus('connected');
    heartbeat = setInterval(() => {
      try {
        ws.send(JSON.stringify({ t: 'hb' }));
      } catch {
        /* the next close/error handler will reconnect */
      }
    }, HEARTBEAT_MS);
  };
  ws.onmessage = (event) => void onMessage(event.data);
  ws.onerror = () => ws.close();
  ws.onclose = () => {
    if (socket === ws) socket = null;
    clearInterval(heartbeat);
    // Still opted in, so we drop back to "connecting" while we retry.
    setStatus('connecting');
    scheduleReconnect();
  };
}

function disconnect(): void {
  clearTimeout(reconnectTimer);
  clearInterval(heartbeat);
  if (socket) {
    const ws = socket;
    socket = null;
    ws.onclose = null;
    ws.close();
  }
  setStatus('disconnected');
}

function scheduleReconnect(): void {
  if (!desired.enabled) return;
  reconnectTimer = setTimeout(connect, RECONNECT_MS);
}

async function onMessage(data: unknown): Promise<void> {
  if (typeof data !== 'string') return;
  let envelope: RequestEnvelope;
  try {
    envelope = JSON.parse(data) as RequestEnvelope;
  } catch {
    return;
  }
  if (typeof envelope?.id !== 'number' || !envelope.request) return;

  const response: ResponseEnvelope = { id: envelope.id, ok: true };
  try {
    response.result = await handleRequest(envelope.request);
  } catch (err) {
    response.ok = false;
    response.error = err instanceof Error ? err.message : String(err);
  }
  socket?.send(JSON.stringify(response));
}

async function handleRequest(request: Request): Promise<unknown> {
  if (request.kind === 'list-tabs') return listTabs();
  if (request.kind === 'list-windows') return listWindows();

  // An Operation: apply it to the current stored state and persist only what
  // actually changed, so query operations never trigger a needless reconcile.
  const state = await loadState();
  const { state: next, result } = applyOperation(state, request.operation);
  if (next.profiles !== state.profiles) await saveProfiles(next.profiles);
  if (next.globalPaused !== state.globalPaused) await setGlobalPaused(next.globalPaused);
  return result;
}

async function listTabs(): Promise<TabInfo[]> {
  const tabs = await browser.tabs.query({});
  return tabs
    .filter((t): t is typeof t & { id: number } => t.id !== undefined)
    .map((t) => ({ tabId: t.id, title: t.title ?? '', url: t.url ?? '', windowId: t.windowId ?? -1 }));
}

async function listWindows(): Promise<WindowInfo[]> {
  const windows = await browser.windows.getAll({ populate: true });
  return windows
    .filter((w): w is typeof w & { id: number } => w.id !== undefined)
    .map((w) => ({ windowId: w.id, tabCount: w.tabs?.length ?? 0, focused: w.focused ?? false }));
}
