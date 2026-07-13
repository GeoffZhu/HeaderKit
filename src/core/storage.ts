import { browser } from 'wxt/browser';
import type { Profile } from './model';
import { normalizeProfile } from './profile-ops';

/** The persisted HeaderKit state. `chrome.storage.local` is the single source
 * of truth (ADR-0001); DNR rules are derived from it. */
export interface HeaderKitState {
  profiles: Profile[];
  globalPaused: boolean;
}

const PROFILES_KEY = 'profiles';
const GLOBAL_PAUSED_KEY = 'globalPaused';
const AGENT_KEY = 'agent';
export const AGENT_STATUS_KEY = 'agentStatus';

/** The default port the CLI's WebSocket server listens on (ADR-0006). */
export const DEFAULT_AGENT_PORT = 10632;

/** User-controlled Agent Mode settings. Persisting them in storage is what lets
 * the background service worker — which outlives the popup — know whether to
 * hold a connection to the CLI. */
export interface AgentSettings {
  enabled: boolean;
  port: number;
}

const DEFAULT_AGENT_SETTINGS: AgentSettings = { enabled: false, port: DEFAULT_AGENT_PORT };

/** The live connection state the background service worker publishes so the
 * popup can distinguish "connecting" (opted in, no socket yet) from an actual
 * open connection to the CLI. */
export type AgentStatus = 'disconnected' | 'connecting' | 'connected';

export async function loadState(): Promise<HeaderKitState> {
  const stored = await browser.storage.local.get([PROFILES_KEY, GLOBAL_PAUSED_KEY]);
  const profiles = (stored[PROFILES_KEY] as Profile[] | undefined) ?? [];
  return {
    // Backfill card sections for profiles saved before sections existed.
    profiles: profiles.map(normalizeProfile),
    globalPaused: (stored[GLOBAL_PAUSED_KEY] as boolean | undefined) ?? false,
  };
}

export async function saveProfiles(profiles: Profile[]): Promise<void> {
  await browser.storage.local.set({ [PROFILES_KEY]: profiles });
}

export async function setGlobalPaused(paused: boolean): Promise<void> {
  await browser.storage.local.set({ [GLOBAL_PAUSED_KEY]: paused });
}

export async function loadAgentSettings(): Promise<AgentSettings> {
  const stored = await browser.storage.local.get(AGENT_KEY);
  return { ...DEFAULT_AGENT_SETTINGS, ...(stored[AGENT_KEY] as Partial<AgentSettings> | undefined) };
}

export async function saveAgentSettings(settings: AgentSettings): Promise<void> {
  await browser.storage.local.set({ [AGENT_KEY]: settings });
}

export async function loadAgentStatus(): Promise<AgentStatus> {
  const stored = await browser.storage.local.get(AGENT_STATUS_KEY);
  return (stored[AGENT_STATUS_KEY] as AgentStatus | undefined) ?? 'disconnected';
}

export async function saveAgentStatus(status: AgentStatus): Promise<void> {
  await browser.storage.local.set({ [AGENT_STATUS_KEY]: status });
}
