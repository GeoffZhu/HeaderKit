import { describe, expect, it } from 'vitest';
import {
  addProfile,
  addRule,
  addSection,
  newHeaderRule,
  newProfile,
  refreshWindowFilters,
  removeProfile,
  removeSection,
  updateProfile,
  withFreshIds,
} from './profile-ops';
import type { Profile } from './model';

describe('profile operations', () => {
  it('creates a profile with a unique id and one starter rule', () => {
    const a = newProfile();
    const b = newProfile();

    expect(a.id).not.toBe(b.id);
    expect(a.enabled).toBe(true);
    expect(a.rules).toHaveLength(1);
  });

  it('creates a profile showing only the request-header card by default', () => {
    const p = newProfile();

    expect(p.sections).toEqual(['request-header']);
  });

  it('appends a new profile without mutating the input list', () => {
    const list: Profile[] = [];
    const next = addProfile(list);

    expect(next).toHaveLength(1);
    expect(list).toHaveLength(0);
  });

  it('removes a profile by id', () => {
    const list = [newProfile(), newProfile()];
    const next = removeProfile(list, list[0].id);

    expect(next).toHaveLength(1);
    expect(next[0].id).toBe(list[1].id);
  });

  it('mints a fresh profile id and rule ids so an imported copy never collides', () => {
    const source = newProfile();
    const copy = withFreshIds(source);

    expect(copy.id).not.toBe(source.id);
    expect(copy.rules[0].id).not.toBe(source.rules[0].id);
    // Everything else is preserved so the import is a faithful copy.
    expect(copy.name).toBe(source.name);
    expect(copy.rules[0].type).toBe(source.rules[0].type);
    expect(copy.rules).toHaveLength(source.rules.length);
  });

  it('keeps id-keyed edits on an imported copy from touching its source', () => {
    const source = newProfile();
    const copy = withFreshIds(source);
    const list = [source, copy];

    const next = updateProfile(list, copy.id, (p) => ({ ...p, name: 'Renamed copy' }));

    expect(next.find((p) => p.id === copy.id)?.name).toBe('Renamed copy');
    expect(next.find((p) => p.id === source.id)?.name).toBe(source.name);
  });

  it('updates a profile by id without touching others', () => {
    const list = [newProfile(), newProfile()];
    const next = updateProfile(list, list[0].id, (p) => ({ ...p, name: 'Renamed' }));

    expect(next[0].name).toBe('Renamed');
    expect(next[1]).toBe(list[1]);
  });

  it('adds a rule to a profile', () => {
    const list = [newProfile()];
    const next = addRule(list, list[0].id, newHeaderRule());

    expect(next[0].rules).toHaveLength(2);
  });

  it('adds a section without duplicating an already-present one', () => {
    const list = [newProfile()];
    const once = addSection(list, list[0].id, 'url-filter');
    const twice = addSection(once, list[0].id, 'url-filter');

    expect(twice[0].sections.filter((s) => s === 'url-filter')).toHaveLength(1);
    expect(twice[0].sections).toContain('url-filter');
  });

  it('removing a section drops its rules', () => {
    let list = [newProfile()];
    const id = list[0].id;
    list = addSection(list, id, 'cookie');
    list = addRule(list, id, { id: 'c1', type: 'cookie', target: 'request', action: 'set', name: 'a', value: 'b', enabled: true });

    const next = removeSection(list, id, 'cookie');

    expect(next[0].sections).not.toContain('cookie');
    expect(next[0].rules.some((r) => r.type === 'cookie')).toBe(false);
  });

  it('removing the url-filter section clears the url filters', () => {
    let list = [newProfile()];
    const id = list[0].id;
    list = addSection(list, id, 'url-filter');
    list = updateProfile(list, id, (p) => ({
      ...p,
      urlFilters: [{ mode: 'wildcard', direction: 'include', pattern: '*' }],
    }));

    const next = removeSection(list, id, 'url-filter');

    expect(next[0].sections).not.toContain('url-filter');
    expect(next[0].urlFilters).toEqual([]);
  });

  it('removing the tab-filter section clears the tab filter', () => {
    let list = [newProfile()];
    const id = list[0].id;
    list = addSection(list, id, 'tab-filter');
    list = updateProfile(list, id, (p) => ({ ...p, tabFilter: { tabId: 7 } }));

    const next = removeSection(list, id, 'tab-filter');

    expect(next[0].sections).not.toContain('tab-filter');
    expect(next[0].tabFilter).toBeUndefined();
  });

  it('removing the window-filter section clears the window filter', () => {
    let list = [newProfile()];
    const id = list[0].id;
    list = addSection(list, id, 'window-filter');
    list = updateProfile(list, id, (p) => ({ ...p, windowFilter: { windowId: 5, tabIds: [1, 2] } }));

    const next = removeSection(list, id, 'window-filter');

    expect(next[0].sections).not.toContain('window-filter');
    expect(next[0].windowFilter).toBeUndefined();
  });
});

describe('refreshWindowFilters', () => {
  const resolve = (map: Record<number, number[]>) => (windowId: number) => map[windowId] ?? [];

  it('updates a window filter\u2019s tab ids to the resolver result', () => {
    let list = [newProfile()];
    const id = list[0].id;
    list = updateProfile(list, id, (p) => ({ ...p, windowFilter: { windowId: 5, tabIds: [1] } }));

    const { profiles, changed } = refreshWindowFilters(list, resolve({ 5: [1, 2, 3] }));

    expect(changed).toBe(true);
    expect(profiles[0].windowFilter?.tabIds).toEqual([1, 2, 3]);
  });

  it('reports no change when resolved tab ids already match', () => {
    let list = [newProfile()];
    const id = list[0].id;
    list = updateProfile(list, id, (p) => ({ ...p, windowFilter: { windowId: 5, tabIds: [1, 2] } }));

    const { changed } = refreshWindowFilters(list, resolve({ 5: [1, 2] }));

    expect(changed).toBe(false);
  });

  it('leaves profiles without a window filter untouched', () => {
    const list = [newProfile()];
    const { profiles, changed } = refreshWindowFilters(list, resolve({}));

    expect(changed).toBe(false);
    expect(profiles).toEqual(list);
  });
});
