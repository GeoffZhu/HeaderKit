import { Browser } from 'wxt/browser';
import type { CookieRule, HeaderRule, Profile, ResourceType, Rule, UrlFilter } from './model';

type DNRRule = Browser.declarativeNetRequest.Rule;
type ModifyHeaderInfo = Browser.declarativeNetRequest.ModifyHeaderInfo;
type HeaderField = 'requestHeaders' | 'responseHeaders';

const MODIFY_PRIORITY = 1;
const ALLOW_PRIORITY = 2;

/**
 * Every DNR resource type. When a profile specifies no resource-type filter we
 * list these explicitly: a modifyHeaders rule that omits `resourceTypes` is NOT
 * applied to `main_frame` (top-level navigation) requests, so headers would
 * silently fail on page loads. Listing all types — including main_frame —
 * matches the "apply everywhere" intent.
 */
const ALL_RESOURCE_TYPES: ResourceType[] = [
  'main_frame',
  'sub_frame',
  'stylesheet',
  'script',
  'image',
  'font',
  'object',
  'xmlhttprequest',
  'ping',
  'csp_report',
  'media',
  'websocket',
  'webbundle',
  'other',
];

export function compile(profiles: Profile[], globalPaused: boolean): DNRRule[] {
  const rules: DNRRule[] = [];

  if (globalPaused) {
    return rules;
  }

  for (const profile of profiles) {
    if (!profile.enabled || profile.tabFilter || profile.windowFilter) {
      // Tab- and window-filtered profiles compile to session rules instead
      // (ADR-0004, ADR-0005).
      continue;
    }
    rules.push(...compileModifyRules(profile, (rid, includeKey) => ruleId(profile.id, rid, includeKey)));

    // An exclude URL filter carves an exception out of the whole Profile: a
    // higher-priority allow rule suppresses this Profile's header edits on
    // matching requests (ADR-0003).
    for (const filter of profile.urlFilters) {
      if (filter.direction !== 'exclude' || !filter.pattern) {
        continue;
      }
      rules.push({
        id: allowRuleId(profile.id, filter.pattern),
        priority: ALLOW_PRIORITY,
        action: { type: 'allow' },
        condition: patternCondition(filter),
      });
    }
  }

  return rules;
}

/**
 * Compiles the session-scoped rules for tab-filtered profiles (ADR-0004). Each
 * such profile's rules carry a `tabIds` condition so they apply only on the
 * bound tab, and live in a separate rule-id namespace from the dynamic rules.
 */
export function compileSession(profiles: Profile[]): DNRRule[] {
  const rules: DNRRule[] = [];

  for (const profile of profiles) {
    if (!profile.enabled) {
      continue;
    }
    // A profile is scoped to a set of tab ids by either a tab filter (one tab)
    // or a window filter (the window's resolved tabs, ADR-0005).
    const tabIds = sessionTabIds(profile);
    if (tabIds.length === 0) {
      continue;
    }
    rules.push(
      ...compileModifyRules(
        profile,
        (rid, includeKey) => sessionRuleId(profile.id, rid, includeKey),
        { tabIds },
      ),
    );
  }

  return rules;
}

/**
 * Number of user-authored rules currently in effect. Multiple include URL
 * filters expand into extra DNR rules, and exclude filters synthesise `allow`
 * rules — neither of those projection details is counted here (the toolbar
 * badge shows this number).
 */
export function countActiveRules(profiles: Profile[], globalPaused: boolean): number {
  if (globalPaused) {
    return 0;
  }
  let count = 0;
  for (const profile of profiles) {
    if (!profile.enabled) {
      continue;
    }
    if ((profile.tabFilter || profile.windowFilter) && sessionTabIds(profile).length === 0) {
      continue;
    }
    for (const rule of profile.rules) {
      if (rule.enabled && isCompleteRule(rule)) {
        count++;
      }
    }
  }
  return count;
}

/** The tab ids a profile's session rules should match, or an empty array if the
 * profile is not tab/window scoped (or its window has no resolved tabs). */
function sessionTabIds(profile: Profile): number[] {
  if (profile.tabFilter) {
    return [profile.tabFilter.tabId];
  }
  if (profile.windowFilter) {
    return profile.windowFilter.tabIds;
  }
  return [];
}

/**
 * Whether a rule is complete enough to compile into a valid DNR rule. DNR's
 * `updateDynamicRules` is atomic — a single invalid rule rejects the whole
 * batch — so we drop half-filled rules (e.g. a freshly-added, still-empty row)
 * rather than let them poison every other rule.
 */
function isCompleteRule(rule: Rule): boolean {
  if (rule.type === 'redirect') {
    return rule.target.trim() !== '';
  }
  if (rule.type === 'cookie') {
    if (rule.name.trim() === '') return false;
    return rule.action === 'remove' || rule.value !== '';
  }
  // request/response header
  if (rule.header.trim() === '') return false;
  return rule.action === 'remove' || rule.value !== '';
}

/**
 * Turns a Rule into its DNR action. Header and cookie rules become
 * `modifyHeaders` (cookies are sugar over the `Cookie`/`Set-Cookie` headers,
 * see CONTEXT.md); redirect rules become a `redirect` action.
 */
function ruleAction(rule: Rule): Browser.declarativeNetRequest.RuleAction {
  if (rule.type === 'redirect') {
    return {
      type: 'redirect',
      redirect:
        rule.mode === 'regex-substitution'
          ? { regexSubstitution: rule.target }
          : { url: rule.target },
    };
  }
  const { field, op } = headerModification(rule);
  return { type: 'modifyHeaders', [field]: [op] };
}

function headerModification(rule: HeaderRule | CookieRule): { field: HeaderField; op: ModifyHeaderInfo } {
  const { field, header, value } = resolveHeader(rule);
  const op: ModifyHeaderInfo = { header, operation: rule.action };
  if (rule.action !== 'remove') {
    op.value = value;
  }
  return { field, op };
}

function resolveHeader(rule: HeaderRule | CookieRule): { field: HeaderField; header: string; value: string } {
  if (rule.type === 'cookie') {
    return rule.target === 'response'
      ? { field: 'responseHeaders', header: 'Set-Cookie', value: `${rule.name}=${rule.value}` }
      : { field: 'requestHeaders', header: 'Cookie', value: `${rule.name}=${rule.value}` };
  }
  return {
    field: rule.type === 'response-header' ? 'responseHeaders' : 'requestHeaders',
    header: rule.header,
    value: rule.value,
  };
}

/**
 * DNR rule IDs must be positive integers and must be stable across recompiles
 * so reconcile diffs stay minimal (ADR-0001). We derive them deterministically
 * from the profile+rule identity via an FNV-1a hash into DNR's valid range.
 */
function ruleId(profileId: string, ruleId: string, includeKey?: string): number {
  return includeKey
    ? hashId(`mod\u0000${profileId}\u0000${ruleId}\u0000${includeKey}`)
    : hashId(`mod\u0000${profileId}\u0000${ruleId}`);
}

/** Allow-rule IDs live in a separate namespace so they never collide with
 * modifyHeaders rule IDs (ADR-0003). */
function allowRuleId(profileId: string, pattern: string): number {
  return hashId(`allow\u0000${profileId}\u0000${pattern}`);
}

/** Session rule IDs live in their own namespace, disjoint from dynamic rule
 * IDs, so the two rulesets never collide (ADR-0004). */
function sessionRuleId(profileId: string, ruleId: string, includeKey?: string): number {
  return includeKey
    ? hashId(`session\u0000${profileId}\u0000${ruleId}\u0000${includeKey}`)
    : hashId(`session\u0000${profileId}\u0000${ruleId}`);
}

function hashId(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  // Map the 32-bit hash to a positive int in [1, 2^31 - 1].
  return (hash >>> 0) % 0x7fffffff || 1;
}

/**
 * Translates a user-friendly URL Filter pattern (the non-regex mode) into a DNR
 * `urlFilter`. Users think in domains and `*` globs, not DNR's anchor syntax
 * (`||`, `^`, `|`), so we bridge the two:
 *  - A bare host like `example.com` (or `*.example.com`, the way people habitually
 *    write it) matches that domain and all its subdomains at a domain boundary,
 *    which DNR expresses as `||example.com^`.
 *  - Anything carrying a scheme or path (`https://…`, `/api/*`) or an explicit
 *    `*` is passed through unchanged: DNR's `urlFilter` already treats `*` as a
 *    wildcard, so what the user typed matches what they meant.
 */
export function friendlyUrlFilter(pattern: string): string {
  const p = pattern.trim();
  if (p === '') return p;
  if (p.includes('://') || p.includes('/')) return p;
  const host = p.replace(/^\*\./, '');
  if (host.includes('*')) return p;
  return `||${host}^`;
}

function patternCondition(filter: UrlFilter): Browser.declarativeNetRequest.RuleCondition {
  return filter.mode === 'regex'
    ? { regexFilter: filter.pattern }
    : { urlFilter: friendlyUrlFilter(filter.pattern) };
}

function includeFilters(profile: Profile): UrlFilter[] {
  return profile.urlFilters.filter((f) => f.direction === 'include' && f.pattern !== '');
}

/**
 * One DNR `RuleCondition` can carry only a single `urlFilter`/`regexFilter`, so
 * each include URL filter becomes its own modifyHeaders rule (OR semantics).
 * A profile with no includes still compiles to one catch-all condition.
 */
function compileModifyRules(
  profile: Profile,
  idFor: (ruleId: string, includeKey: string | undefined) => number,
  extraCondition?: Pick<Browser.declarativeNetRequest.RuleCondition, 'tabIds'>,
): DNRRule[] {
  const includes = includeFilters(profile);
  const variants: Array<{ filter: UrlFilter | undefined; key: string | undefined }> =
    includes.length === 0
      ? [{ filter: undefined, key: undefined }]
      : includes.map((filter, index) => ({
          filter,
          // A single include keeps the historical id (profile+rule only) so
          // reconcile diffs stay empty for the common case (ADR-0001).
          key:
            includes.length === 1 ? undefined : `${index}\u0000${filter.mode}\u0000${filter.pattern}`,
        }));

  const rules: DNRRule[] = [];
  for (const rule of profile.rules) {
    if (!rule.enabled || !isCompleteRule(rule)) {
      continue;
    }
    for (const { filter, key } of variants) {
      rules.push({
        id: idFor(rule.id, key),
        priority: MODIFY_PRIORITY,
        action: ruleAction(rule),
        condition: { ...buildCondition(profile, filter), ...extraCondition },
      });
    }
  }
  return rules;
}

function buildCondition(
  profile: Profile,
  include?: UrlFilter,
): Browser.declarativeNetRequest.RuleCondition {
  // No include (or only empty-pattern includes) → match all urls. An empty
  // urlFilter/regexFilter is rejected by DNR, so we never pass `''` through.
  const condition: Browser.declarativeNetRequest.RuleCondition = include
    ? patternCondition(include)
    : { urlFilter: '*' };

  if (profile.resourceTypes.include.length > 0) {
    condition.resourceTypes = profile.resourceTypes.include;
  } else if (profile.resourceTypes.exclude.length === 0) {
    // No resource-type filter at all: list every type so main_frame is covered.
    condition.resourceTypes = ALL_RESOURCE_TYPES;
  }
  if (profile.resourceTypes.exclude.length > 0) {
    condition.excludedResourceTypes = profile.resourceTypes.exclude;
  }

  return condition;
}
