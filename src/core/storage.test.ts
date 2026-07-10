import { fakeBrowser } from 'wxt/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { loadState, saveProfiles, setGlobalPaused } from './storage';
import type { Profile } from './model';

beforeEach(() => {
  fakeBrowser.reset();
});

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'p1',
    name: 'My profile',
    color: '#ff0000',
    enabled: true,
    rules: [],
    urlFilters: [],
    resourceTypes: { include: [], exclude: [] },
    sections: ['request-header'],
    ...overrides,
  };
}

describe('storage', () => {
  it('returns no profiles before anything is saved', async () => {
    const state = await loadState();
    expect(state.profiles).toEqual([]);
  });

  it('makes saved profiles retrievable', async () => {
    const profile = makeProfile({ id: 'p1', name: 'Staging' });

    await saveProfiles([profile]);
    const state = await loadState();

    expect(state.profiles).toEqual([profile]);
  });

  it('defaults global pause to off', async () => {
    const state = await loadState();
    expect(state.globalPaused).toBe(false);
  });

  it('persists the global pause flag', async () => {
    await setGlobalPaused(true);
    const state = await loadState();
    expect(state.globalPaused).toBe(true);
  });
});
