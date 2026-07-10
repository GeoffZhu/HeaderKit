import { dnrGateway, reconcile } from './reconcile';
import type { DnrGateway } from './reconcile';
import { loadState } from './storage';

/**
 * Loads the persisted state, reconciles the DNR engine to match it, and returns
 * the number of user-facing rewrite rules now in effect (used for the toolbar
 * badge). Internal `allow` rules — the higher-priority rules synthesised for
 * URL exclude filters (ADR-0003) — are not counted, since they are not
 * modifications the user authored. This is the single entry point the
 * background calls on every reconcile trigger.
 */
export async function sync(gateway: DnrGateway = dnrGateway): Promise<number> {
  const state = await loadState();
  await reconcile(state, gateway);
  const [dynamic, session] = await Promise.all([
    gateway.getDynamicRules(),
    gateway.getSessionRules(),
  ]);
  const isUserRule = (rule: { action: { type: string } }) => rule.action.type !== 'allow';
  return dynamic.filter(isUserRule).length + session.filter(isUserRule).length;
}
