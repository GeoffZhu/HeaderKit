import { countActiveRules } from './compile';
import { dnrGateway, reconcile } from './reconcile';
import type { DnrGateway } from './reconcile';
import { loadState } from './storage';

/**
 * Loads the persisted state, reconciles the DNR engine to match it, and returns
 * the number of user-facing rewrite rules now in effect (used for the toolbar
 * badge). Internal `allow` rules and extra DNR copies emitted for multiple
 * include URL filters are projection details and are not counted. This is the
 * single entry point the background calls on every reconcile trigger.
 */
export async function sync(gateway: DnrGateway = dnrGateway): Promise<number> {
  const state = await loadState();
  await reconcile(state, gateway);
  return countActiveRules(state.profiles, state.globalPaused);
}
