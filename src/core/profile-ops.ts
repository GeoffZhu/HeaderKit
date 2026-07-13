import type { CookieRule, HeaderRule, Profile, RedirectRule, Rule, SectionKey } from './model';

/**
 * Profile accent colors — visually distinct hues, all dark/saturated enough to
 * carry white text in the profile header bar.
 */
const PROFILE_COLORS = [
  '#1e19a2', // indigo (brand)
  '#0e7a6b', // teal
  '#b02a5b', // magenta
  '#9e5a00', // amber
  '#5b3ba8', // violet
  '#1f6f3a', // green
  '#b23a1e', // rust
  '#2d5fa8', // steel blue
];

function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function newHeaderRule(type: HeaderRule['type'] = 'request-header'): HeaderRule {
  return { id: uid('rule'), type, action: 'set', header: '', value: '', enabled: true };
}

export function newCookieRule(target: CookieRule['target'] = 'request'): CookieRule {
  return { id: uid('rule'), type: 'cookie', target, action: 'set', name: '', value: '', enabled: true };
}

export function newRedirectRule(): RedirectRule {
  return { id: uid('rule'), type: 'redirect', mode: 'static', target: '', enabled: true };
}

export function newProfile(index = 0): Profile {
  return {
    id: uid('profile'),
    name: 'New profile',
    color: PROFILE_COLORS[index % PROFILE_COLORS.length],
    enabled: true,
    rules: [newHeaderRule()],
    urlFilters: [],
    resourceTypes: { include: [], exclude: [] },
    sections: ['request-header'],
  };
}

export function addProfile(profiles: Profile[]): Profile[] {
  return [...profiles, newProfile(profiles.length)];
}

/**
 * Returns a copy of the profile with a freshly minted identity — a new profile
 * id and new rule ids. Import always appends *independent* profiles, so an
 * imported profile must never reuse an existing profile's id: duplicate ids make
 * React list keys collide and make id-keyed edits/removals (`updateProfile`,
 * `removeProfile`, `updateRule`) hit every profile sharing that id. Re-importing
 * an exported file, or importing the same file twice, is the common trigger.
 */
export function withFreshIds(profile: Profile): Profile {
  return {
    ...profile,
    id: uid('profile'),
    rules: profile.rules.map((rule) => ({ ...rule, id: uid('rule') })),
  };
}

export function removeProfile(profiles: Profile[], id: string): Profile[] {
  return profiles.filter((p) => p.id !== id);
}

export function updateProfile(
  profiles: Profile[],
  id: string,
  update: (profile: Profile) => Profile,
): Profile[] {
  return profiles.map((p) => (p.id === id ? update(p) : p));
}

export function addRule(profiles: Profile[], profileId: string, rule: Rule): Profile[] {
  return updateProfile(profiles, profileId, (p) => ({ ...p, rules: [...p.rules, rule] }));
}

export function removeRule(profiles: Profile[], profileId: string, ruleId: string): Profile[] {
  return updateProfile(profiles, profileId, (p) => ({
    ...p,
    rules: p.rules.filter((r) => r.id !== ruleId),
  }));
}

export function updateRule(
  profiles: Profile[],
  profileId: string,
  ruleId: string,
  update: (rule: Rule) => Rule,
): Profile[] {
  return updateProfile(profiles, profileId, (p) => ({
    ...p,
    rules: p.rules.map((r) => (r.id === ruleId ? update(r) : r)),
  }));
}

/** Shows a card section on a profile (each kind appears at most once). */
export function addSection(profiles: Profile[], profileId: string, section: SectionKey): Profile[] {
  return updateProfile(profiles, profileId, (p) =>
    p.sections.includes(section) ? p : { ...p, sections: [...p.sections, section] },
  );
}

/** Hides a card section and purges the data it owned, so a removed card leaves
 * no orphaned rules/filters behind. */
export function removeSection(profiles: Profile[], profileId: string, section: SectionKey): Profile[] {
  return updateProfile(profiles, profileId, (p) => {
    const next: Profile = { ...p, sections: p.sections.filter((s) => s !== section) };
    switch (section) {
      case 'request-header':
      case 'response-header':
      case 'cookie':
      case 'redirect':
        next.rules = p.rules.filter((r) => r.type !== ruleTypeForSection(section));
        break;
      case 'url-filter':
        next.urlFilters = [];
        break;
      case 'tab-filter': {
        const { tabFilter: _drop, ...rest } = next;
        return rest;
      }
      case 'window-filter': {
        const { windowFilter: _drop, ...rest } = next;
        return rest;
      }
    }
    return next;
  });
}

function ruleTypeForSection(section: SectionKey): Rule['type'] {
  return section as Rule['type'];
}

/**
 * Recomputes every window filter's resolved `tabIds` from the live browser
 * state (ADR-0005). `resolveWindowTabs` returns the current tab ids of a given
 * window. Returns the possibly-updated profiles plus whether anything changed,
 * so the background can skip a redundant storage write when nothing moved.
 */
export function refreshWindowFilters(
  profiles: Profile[],
  resolveWindowTabs: (windowId: number) => number[],
): { profiles: Profile[]; changed: boolean } {
  let changed = false;
  const next = profiles.map((p) => {
    if (!p.windowFilter) {
      return p;
    }
    const tabIds = resolveWindowTabs(p.windowFilter.windowId);
    if (sameIds(tabIds, p.windowFilter.tabIds)) {
      return p;
    }
    changed = true;
    return { ...p, windowFilter: { ...p.windowFilter, tabIds } };
  });
  return { profiles: changed ? next : profiles, changed };
}

function sameIds(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/**
 * Fills in the `sections` a Profile should show when it is missing — e.g. a
 * profile stored before sections existed, or one produced by import. Sections
 * are derived from whatever data the profile actually carries so nothing is
 * hidden; an already-normalised profile is returned unchanged.
 */
export function normalizeProfile(profile: Profile): Profile {
  if (Array.isArray(profile.sections) && profile.sections.length > 0) {
    return profile;
  }
  const sections: SectionKey[] = [];
  if (profile.rules.some((r) => r.type === 'request-header')) sections.push('request-header');
  if (profile.rules.some((r) => r.type === 'response-header')) sections.push('response-header');
  if (profile.urlFilters.length > 0) sections.push('url-filter');
  if (profile.tabFilter) sections.push('tab-filter');
  if (profile.windowFilter) sections.push('window-filter');
  if (profile.rules.some((r) => r.type === 'cookie')) sections.push('cookie');
  if (profile.rules.some((r) => r.type === 'redirect')) sections.push('redirect');
  // Always show at least the request-header card.
  if (sections.length === 0) sections.push('request-header');
  return { ...profile, sections };
}
