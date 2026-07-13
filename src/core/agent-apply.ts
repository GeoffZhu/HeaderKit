import type { HeaderKitState } from './storage';
import type { Profile, Rule, SectionKey } from './model';
import {
  addProfile,
  addRule,
  addSection,
  removeProfile,
  removeRule,
  removeSection,
  updateProfile,
  updateRule,
  withFreshIds,
} from './profile-ops';
import { exportNative, importNative } from './native-format';
import { importExternal } from './external-format';
import type { Operation, ProfileSummary } from './agent-protocol';

export interface ApplyResult {
  /** The new state to persist. Always a fresh object; the input is untouched. */
  state: HeaderKitState;
  /** Optional payload returned to the CLI (e.g. a created id, a query result). */
  result?: unknown;
}

/**
 * Applies a single CLI Operation to the current HeaderKit state, purely. All
 * mutation flows through `profile-ops` on the existing state so unmodelled
 * fields survive and concurrent state is never clobbered wholesale (ADR-0006).
 */
export function applyOperation(state: HeaderKitState, op: Operation): ApplyResult {
  switch (op.op) {
    case 'create-profile': {
      const withNew = addProfile(state.profiles);
      const created = withNew[withNew.length - 1];
      const profiles =
        op.name !== undefined
          ? updateProfile(withNew, created.id, (p) => ({ ...p, name: op.name! }))
          : withNew;
      return { state: { ...state, profiles }, result: { profileId: created.id } };
    }
    case 'rename-profile':
      return edit(state, op.profileId, (p) => ({ ...p, name: op.name }));
    case 'recolor-profile':
      return edit(state, op.profileId, (p) => ({ ...p, color: op.color }));
    case 'toggle-profile':
      return edit(state, op.profileId, (p) => ({ ...p, enabled: op.enabled }));
    case 'delete-profile': {
      requireProfile(state, op.profileId);
      return { state: { ...state, profiles: removeProfile(state.profiles, op.profileId) } };
    }
    case 'add-rule': {
      requireProfile(state, op.profileId);
      const rule = { id: newRuleId(), ...op.rule } as Rule;
      let profiles = addRule(state.profiles, op.profileId, rule);
      // Reveal the card for this rule kind so it shows up in the popup too.
      profiles = addSection(profiles, op.profileId, rule.type as SectionKey);
      return { state: { ...state, profiles }, result: { ruleId: rule.id } };
    }
    case 'update-rule': {
      requireRule(state, op.profileId, op.ruleId);
      const profiles = updateRule(
        state.profiles,
        op.profileId,
        op.ruleId,
        (r) => ({ ...r, ...op.patch }) as Rule,
      );
      return { state: { ...state, profiles } };
    }
    case 'toggle-rule': {
      requireRule(state, op.profileId, op.ruleId);
      const profiles = updateRule(state.profiles, op.profileId, op.ruleId, (r) => ({
        ...r,
        enabled: op.enabled,
      }));
      return { state: { ...state, profiles } };
    }
    case 'remove-rule': {
      requireRule(state, op.profileId, op.ruleId);
      return {
        state: { ...state, profiles: removeRule(state.profiles, op.profileId, op.ruleId) },
      };
    }
    case 'add-url-filter': {
      let result = edit(state, op.profileId, (p) => ({
        ...p,
        urlFilters: [...p.urlFilters, op.filter],
      }));
      return {
        state: { ...result.state, profiles: addSection(result.state.profiles, op.profileId, 'url-filter') },
      };
    }
    case 'remove-url-filter':
      return edit(state, op.profileId, (p) => ({
        ...p,
        urlFilters: p.urlFilters.filter((_, i) => i !== op.index),
      }));
    case 'set-resource-types':
      return edit(state, op.profileId, (p) => ({
        ...p,
        resourceTypes: { include: op.include, exclude: op.exclude },
      }));
    case 'set-tab-filter': {
      const result = edit(state, op.profileId, (p) => ({
        ...p,
        tabFilter: op.label === undefined ? { tabId: op.tabId } : { tabId: op.tabId, label: op.label },
      }));
      return {
        state: { ...result.state, profiles: addSection(result.state.profiles, op.profileId, 'tab-filter') },
      };
    }
    case 'clear-tab-filter':
      requireProfile(state, op.profileId);
      return { state: { ...state, profiles: removeSection(state.profiles, op.profileId, 'tab-filter') } };
    case 'set-window-filter': {
      const result = edit(state, op.profileId, (p) => ({
        ...p,
        windowFilter:
          op.label === undefined
            ? { windowId: op.windowId, tabIds: op.tabIds }
            : { windowId: op.windowId, tabIds: op.tabIds, label: op.label },
      }));
      return {
        state: {
          ...result.state,
          profiles: addSection(result.state.profiles, op.profileId, 'window-filter'),
        },
      };
    }
    case 'clear-window-filter':
      requireProfile(state, op.profileId);
      return {
        state: { ...state, profiles: removeSection(state.profiles, op.profileId, 'window-filter') },
      };
    case 'set-global-pause':
      return { state: { ...state, globalPaused: op.paused } };
    case 'list-profiles':
      return { state, result: state.profiles.map(summarize) };
    case 'get-profile':
      return { state, result: requireProfile(state, op.profileId) };
    case 'export-native':
      return { state, result: exportNative(state.profiles) };
    case 'import-native': {
      const imported = parseImport(op.text).map(withFreshIds);
      return {
        state: { ...state, profiles: [...state.profiles, ...imported] },
        result: { imported: imported.length },
      };
    }
  }
}

function summarize(profile: Profile): ProfileSummary {
  return {
    id: profile.id,
    name: profile.name,
    color: profile.color,
    enabled: profile.enabled,
    ruleCount: profile.rules.length,
  };
}

/** Native Format first, then the third-party format as a migration fallback —
 * the same precedence the popup uses on import (ADR-0002). */
function parseImport(text: string): Profile[] {
  try {
    return importNative(text);
  } catch {
    return importExternal(text);
  }
}

function newRuleId(): string {
  return `rule-${crypto.randomUUID()}`;
}

/** Applies a profile edit by id, failing loudly if the id is unknown so the CLI
 * gets a clear error instead of a silent no-op. */
function edit(
  state: HeaderKitState,
  profileId: string,
  update: (profile: Profile) => Profile,
): ApplyResult {
  requireProfile(state, profileId);
  return { state: { ...state, profiles: updateProfile(state.profiles, profileId, update) } };
}

function requireProfile(state: HeaderKitState, profileId: string): Profile {
  const found = state.profiles.find((p) => p.id === profileId);
  if (!found) {
    throw new Error(`No profile with id "${profileId}"`);
  }
  return found;
}

function requireRule(state: HeaderKitState, profileId: string, ruleId: string): Rule {
  const profile = requireProfile(state, profileId);
  const found = profile.rules.find((r) => r.id === ruleId);
  if (!found) {
    throw new Error(`No rule with id "${ruleId}" in profile "${profileId}"`);
  }
  return found;
}
