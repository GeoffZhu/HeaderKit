import { describe, expect, it } from 'vitest';
import { applyOperation } from './agent-apply';
import { exportNative } from './native-format';
import type { HeaderKitState } from './storage';
import type { Profile } from './model';

function emptyState(): HeaderKitState {
  return { profiles: [], globalPaused: false };
}

function stateWith(...profiles: Profile[]): HeaderKitState {
  return { profiles, globalPaused: false };
}

describe('applyOperation — create-profile', () => {
  it('appends a new enabled profile', () => {
    const { state } = applyOperation(emptyState(), { op: 'create-profile' });

    expect(state.profiles).toHaveLength(1);
    expect(state.profiles[0].enabled).toBe(true);
    expect(state.profiles[0].id).toBeTruthy();
  });

  it('uses a supplied name', () => {
    const { state } = applyOperation(emptyState(), { op: 'create-profile', name: 'API' });

    expect(state.profiles[0].name).toBe('API');
  });

  it('returns the created profile id as the result', () => {
    const { state, result } = applyOperation(emptyState(), { op: 'create-profile' });

    expect(result).toEqual({ profileId: state.profiles[0].id });
  });

  it('does not mutate the input state', () => {
    const before = emptyState();
    applyOperation(before, { op: 'create-profile' });

    expect(before.profiles).toHaveLength(0);
  });
});

function baseProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'p1',
    name: 'One',
    color: '#111111',
    enabled: true,
    rules: [],
    urlFilters: [],
    resourceTypes: { include: [], exclude: [] },
    sections: ['request-header'],
    ...overrides,
  };
}

describe('applyOperation — profile lifecycle', () => {
  it('renames a profile by id', () => {
    const { state } = applyOperation(stateWith(baseProfile()), {
      op: 'rename-profile',
      profileId: 'p1',
      name: 'Renamed',
    });

    expect(state.profiles[0].name).toBe('Renamed');
  });

  it('recolors a profile by id', () => {
    const { state } = applyOperation(stateWith(baseProfile()), {
      op: 'recolor-profile',
      profileId: 'p1',
      color: '#abcdef',
    });

    expect(state.profiles[0].color).toBe('#abcdef');
  });

  it('toggles a profile enabled flag', () => {
    const { state } = applyOperation(stateWith(baseProfile({ enabled: true })), {
      op: 'toggle-profile',
      profileId: 'p1',
      enabled: false,
    });

    expect(state.profiles[0].enabled).toBe(false);
  });

  it('deletes a profile by id', () => {
    const { state } = applyOperation(stateWith(baseProfile({ id: 'p1' }), baseProfile({ id: 'p2' })), {
      op: 'delete-profile',
      profileId: 'p1',
    });

    expect(state.profiles.map((p) => p.id)).toEqual(['p2']);
  });

  it('preserves a Tab Filter the CLI does not model when editing something else', () => {
    const withTab = baseProfile({ tabFilter: { tabId: 42, label: 'Docs' } });

    const { state } = applyOperation(stateWith(withTab), {
      op: 'rename-profile',
      profileId: 'p1',
      name: 'Renamed',
    });

    expect(state.profiles[0].tabFilter).toEqual({ tabId: 42, label: 'Docs' });
  });

  it('throws when the target profile id is unknown', () => {
    expect(() =>
      applyOperation(stateWith(baseProfile()), { op: 'rename-profile', profileId: 'nope', name: 'X' }),
    ).toThrow(/nope/);
  });
});

describe('applyOperation — rule operations', () => {
  it('adds a header rule and mints its id', () => {
    const { state, result } = applyOperation(stateWith(baseProfile()), {
      op: 'add-rule',
      profileId: 'p1',
      rule: { type: 'request-header', action: 'set', header: 'X-A', value: '1', enabled: true },
    });

    expect(state.profiles[0].rules).toHaveLength(1);
    const rule = state.profiles[0].rules[0];
    expect(rule.id).toBeTruthy();
    expect(rule).toMatchObject({ type: 'request-header', header: 'X-A', value: '1' });
    expect(result).toEqual({ ruleId: rule.id });
  });

  it('reveals the matching card section when a rule of a new type is added', () => {
    const { state } = applyOperation(stateWith(baseProfile()), {
      op: 'add-rule',
      profileId: 'p1',
      rule: { type: 'cookie', target: 'request', action: 'set', name: 'sid', value: 'x', enabled: true },
    });

    expect(state.profiles[0].sections).toContain('cookie');
  });

  it('updates fields on an existing rule', () => {
    const p = baseProfile({
      rules: [{ id: 'r1', type: 'request-header', action: 'set', header: 'X', value: '1', enabled: true }],
    });

    const { state } = applyOperation(stateWith(p), {
      op: 'update-rule',
      profileId: 'p1',
      ruleId: 'r1',
      patch: { value: '2' },
    });

    expect(state.profiles[0].rules[0]).toMatchObject({ header: 'X', value: '2' });
  });

  it('toggles a rule enabled flag', () => {
    const p = baseProfile({
      rules: [{ id: 'r1', type: 'request-header', action: 'set', header: 'X', value: '1', enabled: true }],
    });

    const { state } = applyOperation(stateWith(p), {
      op: 'toggle-rule',
      profileId: 'p1',
      ruleId: 'r1',
      enabled: false,
    });

    expect(state.profiles[0].rules[0].enabled).toBe(false);
  });

  it('removes a rule by id', () => {
    const p = baseProfile({
      rules: [
        { id: 'r1', type: 'request-header', action: 'set', header: 'X', value: '1', enabled: true },
        { id: 'r2', type: 'request-header', action: 'set', header: 'Y', value: '2', enabled: true },
      ],
    });

    const { state } = applyOperation(stateWith(p), { op: 'remove-rule', profileId: 'p1', ruleId: 'r1' });

    expect(state.profiles[0].rules.map((r) => r.id)).toEqual(['r2']);
  });

  it('throws when the target rule id is unknown', () => {
    expect(() =>
      applyOperation(stateWith(baseProfile()), {
        op: 'update-rule',
        profileId: 'p1',
        ruleId: 'ghost',
        patch: { value: '2' },
      }),
    ).toThrow(/ghost/);
  });
});

describe('applyOperation — filters', () => {
  it('adds a url filter and reveals its card', () => {
    const { state } = applyOperation(stateWith(baseProfile()), {
      op: 'add-url-filter',
      profileId: 'p1',
      filter: { mode: 'wildcard', direction: 'include', pattern: 'example.com' },
    });

    expect(state.profiles[0].urlFilters).toEqual([
      { mode: 'wildcard', direction: 'include', pattern: 'example.com' },
    ]);
    expect(state.profiles[0].sections).toContain('url-filter');
  });

  it('removes a url filter by index', () => {
    const p = baseProfile({
      urlFilters: [
        { mode: 'wildcard', direction: 'include', pattern: 'a' },
        { mode: 'wildcard', direction: 'include', pattern: 'b' },
      ],
      sections: ['request-header', 'url-filter'],
    });

    const { state } = applyOperation(stateWith(p), {
      op: 'remove-url-filter',
      profileId: 'p1',
      index: 0,
    });

    expect(state.profiles[0].urlFilters.map((f) => f.pattern)).toEqual(['b']);
  });

  it('replaces the resource-type filter', () => {
    const { state } = applyOperation(stateWith(baseProfile()), {
      op: 'set-resource-types',
      profileId: 'p1',
      include: ['xmlhttprequest'],
      exclude: [],
    });

    expect(state.profiles[0].resourceTypes).toEqual({ include: ['xmlhttprequest'], exclude: [] });
  });

  it('binds a tab filter by raw tab id and reveals its card', () => {
    const { state } = applyOperation(stateWith(baseProfile()), {
      op: 'set-tab-filter',
      profileId: 'p1',
      tabId: 42,
      label: 'Docs',
    });

    expect(state.profiles[0].tabFilter).toEqual({ tabId: 42, label: 'Docs' });
    expect(state.profiles[0].sections).toContain('tab-filter');
  });

  it('clears a tab filter and hides its card', () => {
    const p = baseProfile({ tabFilter: { tabId: 42 }, sections: ['request-header', 'tab-filter'] });

    const { state } = applyOperation(stateWith(p), { op: 'clear-tab-filter', profileId: 'p1' });

    expect(state.profiles[0].tabFilter).toBeUndefined();
    expect(state.profiles[0].sections).not.toContain('tab-filter');
  });

  it('binds a window filter by raw window id with resolved tab ids', () => {
    const { state } = applyOperation(stateWith(baseProfile()), {
      op: 'set-window-filter',
      profileId: 'p1',
      windowId: 5,
      tabIds: [1, 2],
      label: 'Work',
    });

    expect(state.profiles[0].windowFilter).toEqual({ windowId: 5, tabIds: [1, 2], label: 'Work' });
    expect(state.profiles[0].sections).toContain('window-filter');
  });

  it('clears a window filter and hides its card', () => {
    const p = baseProfile({
      windowFilter: { windowId: 5, tabIds: [1] },
      sections: ['request-header', 'window-filter'],
    });

    const { state } = applyOperation(stateWith(p), { op: 'clear-window-filter', profileId: 'p1' });

    expect(state.profiles[0].windowFilter).toBeUndefined();
    expect(state.profiles[0].sections).not.toContain('window-filter');
  });
});

describe('applyOperation — global pause, queries, import/export', () => {
  it('sets the global pause flag', () => {
    const { state } = applyOperation(emptyState(), { op: 'set-global-pause', paused: true });

    expect(state.globalPaused).toBe(true);
  });

  it('lists profile summaries without exposing the full rule bodies', () => {
    const p = baseProfile({
      rules: [{ id: 'r1', type: 'request-header', action: 'set', header: 'X', value: '1', enabled: true }],
    });

    const { result } = applyOperation(stateWith(p), { op: 'list-profiles' });

    expect(result).toEqual([
      { id: 'p1', name: 'One', color: '#111111', enabled: true, ruleCount: 1 },
    ]);
  });

  it('reads one full profile by id', () => {
    const { result } = applyOperation(stateWith(baseProfile()), {
      op: 'get-profile',
      profileId: 'p1',
    });

    expect(result).toMatchObject({ id: 'p1', name: 'One' });
  });

  it('throws reading an unknown profile', () => {
    expect(() =>
      applyOperation(stateWith(baseProfile()), { op: 'get-profile', profileId: 'missing' }),
    ).toThrow(/missing/);
  });

  it('exports the profiles as a native document', () => {
    const { result } = applyOperation(stateWith(baseProfile()), { op: 'export-native' });

    const doc = JSON.parse(result as string);
    expect(doc.version).toBe(1);
    expect(doc.profiles).toHaveLength(1);
  });

  it('imports native profiles by appending them with fresh ids', () => {
    const doc = exportNative([baseProfile({ id: 'p1', name: 'Imported' })]);

    const { state, result } = applyOperation(stateWith(baseProfile({ id: 'p1' })), {
      op: 'import-native',
      text: doc,
    });

    expect(state.profiles).toHaveLength(2);
    expect(state.profiles[1].id).not.toBe('p1');
    expect(state.profiles[1].name).toBe('Imported');
    expect(result).toEqual({ imported: 1 });
  });
});
