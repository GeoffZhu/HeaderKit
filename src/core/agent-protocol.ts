/**
 * The wire vocabulary between the HeaderKit CLI and the extension (ADR-0006).
 * The CLI sends an Operation (an intent); the extension applies it to the full
 * stored state via `applyOperation`, so fields the CLI does not model — Tab and
 * Window filters, future additions — are preserved rather than overwritten.
 */

import type { ResourceType, Rule, UrlFilter } from './model';

/** A Rule as supplied by the CLI: the caller never invents ids — the extension
 * mints them — so `id` is omitted from every rule variant. */
export type RuleInput = Rule extends infer R ? (R extends Rule ? Omit<R, 'id'> : never) : never;

/** A partial edit to an existing Rule. The CLI may touch any subset of a rule's
 * fields except its id and its discriminant `type`. Distributed over the Rule
 * union so each variant keeps its own editable fields. */
export type RulePatch = Rule extends infer R
  ? R extends Rule
    ? Partial<Omit<R, 'id' | 'type'>>
    : never
  : never;

export type Operation =
  | { op: 'create-profile'; name?: string }
  | { op: 'rename-profile'; profileId: string; name: string }
  | { op: 'recolor-profile'; profileId: string; color: string }
  | { op: 'toggle-profile'; profileId: string; enabled: boolean }
  | { op: 'delete-profile'; profileId: string }
  | { op: 'add-rule'; profileId: string; rule: RuleInput }
  | { op: 'update-rule'; profileId: string; ruleId: string; patch: RulePatch }
  | { op: 'toggle-rule'; profileId: string; ruleId: string; enabled: boolean }
  | { op: 'remove-rule'; profileId: string; ruleId: string }
  | { op: 'add-url-filter'; profileId: string; filter: UrlFilter }
  | { op: 'remove-url-filter'; profileId: string; index: number }
  | { op: 'set-resource-types'; profileId: string; include: ResourceType[]; exclude: ResourceType[] }
  | { op: 'set-tab-filter'; profileId: string; tabId: number; label?: string }
  | { op: 'clear-tab-filter'; profileId: string }
  | { op: 'set-window-filter'; profileId: string; windowId: number; tabIds: number[]; label?: string }
  | { op: 'clear-window-filter'; profileId: string }
  | { op: 'set-global-pause'; paused: boolean }
  | { op: 'list-profiles' }
  | { op: 'get-profile'; profileId: string }
  | { op: 'export-native' }
  | { op: 'import-native'; text: string };

/** The compact per-profile view returned by `list-profiles`. */
export interface ProfileSummary {
  id: string;
  name: string;
  color: string;
  enabled: boolean;
  ruleCount: number;
}

/**
 * What the CLI can ask the extension to do over the wire: either apply a state
 * Operation, or run a live browser query the pure core cannot (enumerating the
 * tabs/windows the user might bind a filter to).
 */
export type Request =
  | { kind: 'operation'; operation: Operation }
  | { kind: 'list-tabs' }
  | { kind: 'list-windows' };

/** A request tagged with a correlation id so replies can be matched to sends. */
export interface RequestEnvelope {
  id: number;
  request: Request;
}

export interface ResponseEnvelope {
  id: number;
  ok: boolean;
  result?: unknown;
  error?: string;
}

export interface TabInfo {
  tabId: number;
  title: string;
  url: string;
  windowId: number;
}

export interface WindowInfo {
  windowId: number;
  tabCount: number;
  focused: boolean;
}
