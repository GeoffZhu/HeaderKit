import { browser } from 'wxt/browser';
import { sync } from '@/src/core/sync';
import { AGENT_STATUS_KEY, loadState, saveProfiles } from '@/src/core/storage';
import { refreshWindowFilters } from '@/src/core/profile-ops';
import { initAgentClient } from '@/src/core/agent-connection';

/**
 * The background reconciles DNR rules from stored Profile data (the source of
 * truth, ADR-0001) on install, on startup, and whenever storage changes. After
 * each reconcile it reflects the active rule count on the toolbar badge.
 */
export default defineBackground(() => {
  async function reconcileAndBadge() {
    try {
      const activeCount = await sync();
      await updateBadge(activeCount);
    } catch (err) {
      console.error('HeaderKit reconcile failed', err);
    }
  }

  // Window filters resolve to the live tab ids of their window; keep that cache
  // current as tabs open, close, and move between windows (ADR-0005). Writing
  // the refreshed ids back to storage triggers the storage-change reconcile.
  async function refreshWindows() {
    try {
      const { profiles } = await loadState();
      if (!profiles.some((p) => p.windowFilter)) {
        return;
      }
      const tabs = await browser.tabs.query({});
      const byWindow = new Map<number, number[]>();
      for (const tab of tabs) {
        if (tab.id === undefined || tab.windowId === undefined) continue;
        const list = byWindow.get(tab.windowId) ?? [];
        list.push(tab.id);
        byWindow.set(tab.windowId, list);
      }
      const { profiles: next, changed } = refreshWindowFilters(profiles, (windowId) =>
        byWindow.get(windowId) ?? [],
      );
      if (changed) {
        await saveProfiles(next);
      }
    } catch (err) {
      console.error('HeaderKit window-filter refresh failed', err);
    }
  }

  browser.runtime.onInstalled.addListener(reconcileAndBadge);
  browser.runtime.onStartup.addListener(reconcileAndBadge);
  browser.storage.local.onChanged.addListener((changes) => {
    // The agent connection status is a UI-only signal; reconciling DNR rules on
    // every connect/reconnect tick would be wasteful, so ignore lone status pings.
    const keys = Object.keys(changes);
    if (keys.length === 1 && keys[0] === AGENT_STATUS_KEY) return;
    void reconcileAndBadge();
  });
  // A tab-filtered profile is bound to a live tab; when it closes, re-reconcile
  // so the badge reflects that its session rules no longer match (ADR-0004).
  browser.tabs.onRemoved.addListener(() => {
    void reconcileAndBadge();
    void refreshWindows();
  });
  // Keep window filters' resolved tab ids current as the window's tabs change.
  browser.tabs.onCreated.addListener(() => void refreshWindows());
  browser.tabs.onAttached.addListener(() => void refreshWindows());
  browser.tabs.onDetached.addListener(() => void refreshWindows());

  // Reconcile once on worker wake-up so a revived worker re-aligns state,
  // including rebuilding non-persistent session rules for tab/window filters.
  void refreshWindows();
  void reconcileAndBadge();

  // Reconnect Agent Mode (if the user left it enabled) whenever the worker wakes.
  void initAgentClient();
});

async function updateBadge(activeCount: number): Promise<void> {
  await browser.action.setBadgeText({ text: activeCount > 0 ? String(activeCount) : '' });
  await browser.action.setBadgeBackgroundColor({ color: '#4c8bf5' });
}
