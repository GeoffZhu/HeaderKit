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
