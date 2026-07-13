import type { Browser } from 'wxt/browser';

export type HeaderAction = 'set' | 'append' | 'remove';

export interface HeaderRule {
  id: string;
  type: 'request-header' | 'response-header';
  action: HeaderAction;
  header: string;
  value: string;
  enabled: boolean;
}

export interface CookieRule {
  id: string;
  type: 'cookie';
  target: 'request' | 'response';
  action: HeaderAction;
  name: string;
  value: string;
  enabled: boolean;
}

export interface RedirectRule {
  id: string;
  type: 'redirect';
  mode: 'static' | 'regex-substitution';
  target: string;
  enabled: boolean;
}

/** @deprecated use HeaderRule; kept as an alias while tests migrate. */
export type RequestHeaderRule = HeaderRule;

export type Rule = HeaderRule | CookieRule | RedirectRule;

export interface UrlFilter {
  /**
   * `wildcard` is the friendly default: users type a bare domain (matched with
   * its subdomains) or a URL with `*` globs, and the compiler bridges it to DNR's
   * `urlFilter` syntax (see `friendlyUrlFilter` in compile.ts). `regex` is the
   * advanced escape hatch that passes a raw RE2 pattern to DNR's `regexFilter`,
   * and is required for regex-substitution redirects.
   */
  mode: 'wildcard' | 'regex';
  direction: 'include' | 'exclude';
  pattern: string;
}

export type ResourceType = `${Browser.declarativeNetRequest.ResourceType}`;

export interface ResourceTypeFilter {
  include: ResourceType[];
  exclude: ResourceType[];
}

/** Locks a Profile to a single live browser tab. `tabId` is runtime-assigned
 * and not durably meaningful across browser restarts (ADR-0004). */
export interface TabFilter {
  tabId: number;
  /** Human label captured when the tab was bound, for display only. */
  label?: string;
}

/** Locks a Profile to a single browser window. DNR has no windowId condition,
 * so the window's tabs are resolved to `tabIds` and kept current by the
 * background (ADR-0005). `windowId` is the durable identity; `tabIds` is a
 * derived cache. */
export interface WindowFilter {
  windowId: number;
  tabIds: number[];
  /** Human label captured when the window was bound, for display only. */
  label?: string;
}

/** The card sections a Profile currently shows in the editor. Cards are
 * explicit (not derived from data) so an empty card can exist, and each kind
 * appears at most once. */
export type SectionKey =
  | 'request-header'
  | 'response-header'
  | 'cookie'
  | 'redirect'
  | 'url-filter'
  | 'tab-filter'
  | 'window-filter';

export interface Profile {
  id: string;
  name: string;
  color: string;
  enabled: boolean;
  rules: Rule[];
  urlFilters: UrlFilter[];
  resourceTypes: ResourceTypeFilter;
  tabFilter?: TabFilter;
  windowFilter?: WindowFilter;
  sections: SectionKey[];
}
