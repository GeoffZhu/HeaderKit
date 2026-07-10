import { Browser, browser } from 'wxt/browser';
import { compile, compileSession } from './compile';
import type { Profile } from './model';

type DNRRule = Browser.declarativeNetRequest.Rule;

export interface ReconcileState {
  profiles: Profile[];
  globalPaused: boolean;
}

interface RuleUpdate {
  addRules?: DNRRule[];
  removeRuleIds?: number[];
}

/** The subset of `chrome.declarativeNetRequest` that reconcile drives. Injected
 * so it can be swapped for an in-memory gateway in tests. */
export interface DnrGateway {
  getDynamicRules(): Promise<DNRRule[]>;
  updateDynamicRules(update: RuleUpdate): Promise<void>;
  getSessionRules(): Promise<DNRRule[]>;
  updateSessionRules(update: RuleUpdate): Promise<void>;
}

/** Recomputes the desired DNR rule set from Profile data (the source of truth,
 * ADR-0001) and force-aligns the engine to match via a minimal diff. Idempotent
 * and safe to run repeatedly. Dynamic rules cover most profiles; tab-filtered
 * profiles are aligned as session rules in a parallel pass (ADR-0004). */
export async function reconcile(state: ReconcileState, gateway: DnrGateway): Promise<void> {
  const desiredDynamic = compile(state.profiles, state.globalPaused);
  const desiredSession = state.globalPaused ? [] : compileSession(state.profiles);

  await alignRules(desiredDynamic, await gateway.getDynamicRules(), (u) =>
    gateway.updateDynamicRules(u),
  );
  await alignRules(desiredSession, await gateway.getSessionRules(), (u) =>
    gateway.updateSessionRules(u),
  );
}

/** Diffs a desired ruleset against the current one and applies the minimal delta. */
async function alignRules(
  desired: DNRRule[],
  current: DNRRule[],
  apply: (update: RuleUpdate) => Promise<void>,
): Promise<void> {
  const desiredById = new Map(desired.map((r) => [r.id, r]));
  const currentById = new Map(current.map((r) => [r.id, r]));

  const removeRuleIds = current.filter((r) => !desiredById.has(r.id)).map((r) => r.id);
  const addRules = desired.filter((r) => {
    const existing = currentById.get(r.id);
    return !existing || !sameRule(existing, r);
  });
  // A changed rule must be replaced: remove the old id before re-adding it.
  for (const rule of addRules) {
    if (currentById.has(rule.id) && !removeRuleIds.includes(rule.id)) {
      removeRuleIds.push(rule.id);
    }
  }

  if (addRules.length === 0 && removeRuleIds.length === 0) {
    return;
  }
  await apply({ addRules, removeRuleIds });
}

function sameRule(a: DNRRule, b: DNRRule): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The real gateway backed by `chrome.declarativeNetRequest`. */
export const dnrGateway: DnrGateway = {
  getDynamicRules: () => browser.declarativeNetRequest.getDynamicRules(),
  updateDynamicRules: (update) => browser.declarativeNetRequest.updateDynamicRules(update),
  getSessionRules: () => browser.declarativeNetRequest.getSessionRules(),
  updateSessionRules: (update) => browser.declarativeNetRequest.updateSessionRules(update),
};

