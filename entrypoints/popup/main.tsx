import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';
import { Download, Plus, Upload } from 'lucide-react';
import './style.css';
import { ProfilePane } from './ProfileCard';
import { useHeaderKit } from './useHeaderKit';
import { addProfile, removeProfile, updateProfile, withFreshIds } from '@/src/core/profile-ops';
import { exportNative, importNative } from '@/src/core/native-format';
import { importExternal } from '@/src/core/external-format';
import type { Profile } from '@/src/core/model';

function App() {
  const { profiles, globalPaused, loading, commitProfiles, commitPause } = useHeaderKit();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profiles.length === 0) {
      setSelectedId(null);
    } else if (!profiles.some((p) => p.id === selectedId)) {
      setSelectedId(profiles[0].id);
    }
  }, [profiles, selectedId]);

  const selected = profiles.find((p) => p.id === selectedId) ?? null;

  const openInTab = () => {
    void browser.tabs.create({ url: browser.runtime.getURL('/popup.html') });
  };

  const bindTab = async (profile: Profile) => {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    const label = tab.title || tab.url || `Tab ${tab.id}`;
    commitProfiles(
      updateProfile(profiles, profile.id, (p) => ({
        ...p,
        sections: p.sections.includes('tab-filter') ? p.sections : [...p.sections, 'tab-filter'],
        tabFilter: { tabId: tab.id!, label },
      })),
    );
  };

  const bindWindow = async (profile: Profile) => {
    const win = await browser.windows.getCurrent({ populate: true });
    if (win.id === undefined) return;
    const tabIds = (win.tabs ?? []).map((t) => t.id).filter((id): id is number => id !== undefined);
    const label = `Window ${win.id} · ${tabIds.length} tab${tabIds.length === 1 ? '' : 's'}`;
    commitProfiles(
      updateProfile(profiles, profile.id, (p) => ({
        ...p,
        sections: p.sections.includes('window-filter') ? p.sections : [...p.sections, 'window-filter'],
        windowFilter: { windowId: win.id!, tabIds, label },
      })),
    );
  };

  const handleExport = () => {
    const blob = new Blob([exportNative(profiles)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'headerkit-profiles.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (file: File) => {
    const text = await file.text();
    commitProfiles([...profiles, ...parseImport(text)]);
  };

  const handleAddProfile = () => {
    const next = addProfile(profiles);
    commitProfiles(next);
    setSelectedId(next[next.length - 1].id);
  };

  return (
    <div className="flex h-full min-h-[520px] bg-bg-canvas">
      {/* Left rail */}
      <nav className="flex w-12 shrink-0 flex-col items-center gap-2 border-r border-border-default bg-bg-surface py-2.5">
        <img src="/icon/48.png" alt="HeaderKit" className="mb-0.5 h-7 w-7 rounded-lg shadow-sm" />
        <div className="h-px w-6 bg-border-subtle" />
        {profiles.map((profile, index) => {
          const active = profile.id === selectedId;
          const live = profile.enabled && !globalPaused;
          return (
            <button
              key={profile.id}
              type="button"
              title={profile.name}
              onClick={() => setSelectedId(profile.id)}
              className={`relative flex h-8 w-8 items-center justify-center rounded-lg text-[13px] font-bold text-white transition ${
                active ? 'scale-105 shadow-md ring-2 ring-brand-primary ring-offset-2 ring-offset-[var(--color-bg-surface)]' : 'opacity-85 hover:opacity-100'
              }`}
              style={{ backgroundColor: profile.color }}
            >
              {index + 1}
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                  live ? 'bg-[#16c060] shadow-[0_0_0_1px_#16c060]' : 'bg-[var(--color-text-disabled)]'
                }`}
              />
            </button>
          );
        })}
        <button
          type="button"
          onClick={handleAddProfile}
          title="Add profile"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-border-strong text-text-tertiary transition hover:border-brand-primary hover:text-brand-primary"
        >
          <Plus size={16} />
        </button>
      </nav>

      {/* Main pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex-1 overflow-hidden">
          {loading ? (
            <p className="p-5 text-sm text-text-secondary">Loading…</p>
          ) : selected ? (
            <ProfilePane
              profile={selected}
              onChange={(next) => commitProfiles(updateProfile(profiles, selected.id, () => next))}
              onRemove={() => commitProfiles(removeProfile(profiles, selected.id))}
              onOpenInTab={openInTab}
              onBindTab={() => void bindTab(selected)}
              onBindWindow={() => void bindWindow(selected)}
              globalPaused={globalPaused}
              onTogglePause={() => commitPause(!globalPaused)}
            />
          ) : (
            <div className="grid h-full place-items-center p-10 text-center">
              <div className="max-w-xs">
                <img src="/icon/96.png" alt="" className="mx-auto mb-4 h-16 w-16 rounded-2xl opacity-90" />
                <p className="text-lg font-bold text-text-primary">No profiles yet</p>
                <p className="mt-1 text-sm text-text-secondary">
                  Create a profile to start rewriting request and response headers.
                </p>
                <button
                  type="button"
                  onClick={handleAddProfile}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[var(--button-primary-bg)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--button-primary-bg-hover)]"
                >
                  <Plus size={16} /> New profile
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom action bar */}
        <div className="flex items-center gap-2 border-t border-border-default bg-bg-surface px-4 py-2.5">
          <button
            type="button"
            onClick={handleAddProfile}
            className="flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--button-primary-bg)] px-3.5 text-sm font-semibold text-white transition hover:bg-[var(--button-primary-bg-hover)] active:bg-[var(--button-primary-bg-active)]"
          >
            <Plus size={16} /> Profile
          </button>
          <div className="flex-1" />
          <SecondaryButton onClick={handleExport} icon={<Download size={15} />}>
            Export
          </SecondaryButton>
          <SecondaryButton onClick={() => fileInput.current?.click()} icon={<Upload size={15} />}>
            Import
          </SecondaryButton>
          <input
            ref={fileInput}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportFile(file);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </div>
  );
}

function SecondaryButton({
  children,
  icon,
  onClick,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--button-outline-border)] px-3 text-sm font-semibold text-[var(--button-outline-text)] transition hover:bg-[var(--button-outline-bg-hover)]"
    >
      {icon}
      {children}
    </button>
  );
}

/** Tries the Native Format first, then falls back to the external product's
 * format (ADR-0002). Every imported profile gets a fresh identity so importing
 * always appends independent profiles that can't collide with existing ones —
 * e.g. re-importing a file exported from this same instance. */
function parseImport(text: string): Profile[] {
  let parsed: Profile[];
  try {
    parsed = importNative(text);
  } catch {
    parsed = importExternal(text);
  }
  return parsed.map(withFreshIds);
}

const root = document.getElementById('root');

if (!root) {
  throw new Error('Missing root element');
}

createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
