import { useCallback, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { loadState, saveProfiles, setGlobalPaused } from '@/src/core/storage';
import type { Profile } from '@/src/core/model';

/**
 * Loads HeaderKit state from storage and keeps it in sync. Profile edits are
 * persisted straight back to `chrome.storage.local` — the single source of
 * truth — which triggers the background to reconcile the DNR rules (ADR-0001).
 *
 * It also subscribes to `storage.onChanged` so edits made outside this view —
 * notably by the CLI in Agent Mode (ADR-0006) — refresh the UI live instead of
 * being silently clobbered by the next commit off stale state.
 */
export function useHeaderKit() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [globalPaused, setPaused] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const refresh = (markLoaded: boolean) =>
      loadState().then((state) => {
        if (!active) return;
        setProfiles(state.profiles);
        setPaused(state.globalPaused);
        if (markLoaded) setLoading(false);
      });
    void refresh(true);
    const onChanged = () => void refresh(false);
    browser.storage.local.onChanged.addListener(onChanged);
    return () => {
      active = false;
      browser.storage.local.onChanged.removeListener(onChanged);
    };
  }, []);

  const commitProfiles = useCallback((next: Profile[]) => {
    setProfiles(next);
    void saveProfiles(next);
  }, []);

  const commitPause = useCallback((paused: boolean) => {
    setPaused(paused);
    void setGlobalPaused(paused);
  }, []);

  return { profiles, globalPaused, loading, commitProfiles, commitPause };
}
