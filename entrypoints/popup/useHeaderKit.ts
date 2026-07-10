import { useCallback, useEffect, useState } from 'react';
import { loadState, saveProfiles, setGlobalPaused } from '@/src/core/storage';
import type { Profile } from '@/src/core/model';

/**
 * Loads HeaderKit state from storage and keeps it in sync. Profile edits are
 * persisted straight back to `chrome.storage.local` — the single source of
 * truth — which triggers the background to reconcile the DNR rules (ADR-0001).
 */
export function useHeaderKit() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [globalPaused, setPaused] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadState().then((state) => {
      if (!active) return;
      setProfiles(state.profiles);
      setPaused(state.globalPaused);
      setLoading(false);
    });
    return () => {
      active = false;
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
