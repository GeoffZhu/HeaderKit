import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  Power,
  Terminal,
  Upload,
  X,
} from 'lucide-react';
import './style.css';
import { ProfilePane } from './ProfileCard';
import { useHeaderKit } from './useHeaderKit';
import { addProfile, removeProfile, updateProfile, withFreshIds } from '@/src/core/profile-ops';
import { exportNative, importNative } from '@/src/core/native-format';
import { importExternal } from '@/src/core/external-format';
import {
  DEFAULT_AGENT_PORT,
  loadAgentSettings,
  loadAgentStatus,
  saveAgentSettings,
} from '@/src/core/storage';
import type { AgentStatus } from '@/src/core/storage';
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
      <nav className="flex w-14 shrink-0 flex-col items-center border-r border-border-default bg-bg-surface py-2.5">
        <img src="/icon/48.png" alt="HeaderKit" className="mb-2 h-7 w-7 rounded-lg shadow-sm" />
        <div className="mb-2 h-px w-6 bg-border-subtle" />
        <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-2 overflow-y-auto px-2 py-1.5">
          {profiles.map((profile, index) => {
            const active = profile.id === selectedId;
            const live = profile.enabled && !globalPaused;
            return (
              <button
                key={profile.id}
                type="button"
                title={profile.name}
                onClick={() => setSelectedId(profile.id)}
                className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold text-white transition ${
                  active
                    ? 'shadow-md ring-2 ring-brand-primary ring-offset-2 ring-offset-[var(--color-bg-surface)]'
                    : 'opacity-85 hover:opacity-100'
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
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-dashed border-border-strong text-text-tertiary transition hover:border-brand-primary hover:text-brand-primary"
          >
            <Plus size={16} />
          </button>
        </div>
        <div className="mt-2 flex shrink-0 flex-col items-center gap-2">
          <div className="h-px w-6 bg-border-subtle" />
          <GlobalPauseButton paused={globalPaused} onToggle={() => commitPause(!globalPaused)} />
        </div>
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
              onBindTab={() => void bindTab(selected)}
              onBindWindow={() => void bindWindow(selected)}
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
        <div className="flex items-center gap-2 border-t border-border-default bg-bg-surface px-4 py-1.5">
          <button
            type="button"
            onClick={handleAddProfile}
            className="flex min-h-8 items-center gap-1.5 rounded-lg bg-[var(--button-primary-bg)] px-3 text-[13px] font-semibold text-white transition hover:bg-[var(--button-primary-bg-hover)] active:bg-[var(--button-primary-bg-active)]"
          >
            <Plus size={15} /> Profile
          </button>
          <div className="flex-1" />
          <AgentToggle />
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

/** Where the CLI install & usage docs live on GitHub. */
const CLI_DOCS_URL = 'https://github.com/GeoffZhu/HeaderKit/tree/main/cli#readme';

/** Opt-in switch that lets the HeaderKit CLI edit profiles over a local
 * WebSocket (Agent Mode, ADR-0006). Flipping it only writes the intent to
 * storage; the background service worker is what actually holds the connection,
 * since the popup can close at any time. */
function AgentToggle() {
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState<AgentStatus>('disconnected');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const refresh = () =>
      Promise.all([loadAgentSettings(), loadAgentStatus()]).then(([settings, agentStatus]) => {
        if (!active) return;
        setEnabled(settings.enabled);
        setStatus(agentStatus);
      });
    void refresh();
    browser.storage.local.onChanged.addListener(refresh);
    return () => {
      active = false;
      browser.storage.local.onChanged.removeListener(refresh);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    // The background worker owns the socket; turning off is immediate, turning
    // on starts a "connecting" handshake it reports back through storage.
    setStatus(next ? 'connecting' : 'disconnected');
    // Opening the connection is exactly when the user needs to know to start the
    // CLI, so surface the guidance panel automatically; closing it hides it.
    setOpen(next);
    // The port isn't user-editable yet, so always pair on the current default.
    void saveAgentSettings({ enabled: next, port: DEFAULT_AGENT_PORT });
  };

  const connected = enabled && status === 'connected';
  const connecting = enabled && status !== 'connected';

  const label = connected ? 'CLI Connected' : connecting ? 'Connecting…' : 'Connect CLI';
  const title = connected
    ? `CLI connected — the HeaderKit CLI can manage all your profiles over 127.0.0.1:${DEFAULT_AGENT_PORT}`
    : connecting
      ? `Waiting for the HeaderKit CLI on 127.0.0.1:${DEFAULT_AGENT_PORT} — start it to finish connecting`
      : 'Turn on the CLI connection so the HeaderKit CLI can create, read, and edit all your profiles';

  const tone = connected
    ? 'border-[#16c060] bg-[#16c060]/10 text-[#0e8f47]'
    : connecting
      ? 'border-[#d9822b] bg-[#d9822b]/10 text-[#b26a1f]'
      : 'border-[var(--button-outline-border)] text-[var(--button-outline-text)] hover:bg-[var(--button-outline-bg-hover)]';

  return (
    <div ref={ref} className="relative flex">
      <button
        type="button"
        onClick={toggle}
        title={title}
        className={`flex min-h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold transition ${tone}`}
      >
        {connecting ? <Loader2 size={15} className="animate-spin" /> : <Terminal size={15} />}
        {label}
      </button>
      {open && <AgentHint connected={connected} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Guidance panel shown while the CLI connection is opening (or just opened).
 * It spells out the one action the user still has to take — start the CLI in a
 * terminal — and what they get once paired, plus a link to the install docs. */
function AgentHint({ connected, onClose }: { connected: boolean; onClose: () => void }) {
  return (
    <div className="absolute bottom-full right-0 z-30 mb-2 w-72 overflow-hidden rounded-lg border border-border-subtle bg-bg-surface shadow-xl">
      <div className="flex items-center gap-2 border-b border-border-subtle px-3 py-2">
        {connected ? (
          <CheckCircle2 size={15} className="text-[#0e8f47]" />
        ) : (
          <Loader2 size={15} className="animate-spin text-[#b26a1f]" />
        )}
        <span className="text-[13px] font-bold text-text-primary">
          {connected ? 'CLI connected' : 'Waiting for the HeaderKit CLI'}
        </span>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onClose}
          className="ml-auto -mr-1 flex h-6 w-6 items-center justify-center rounded-md text-text-tertiary transition hover:bg-bg-section hover:text-text-primary"
        >
          <X size={14} />
        </button>
      </div>

      <div className="px-3 py-2.5">
        {connected ? (
          <p className="text-[12px] leading-relaxed text-text-secondary">
            Your terminal is now paired. The HeaderKit CLI can create, read, and
            edit <strong className="font-semibold text-text-primary">all your profiles</strong> —
            every change shows up here instantly.
          </p>
        ) : (
          <>
            <p className="text-[12px] leading-relaxed text-text-secondary">
              Start the HeaderKit CLI in a terminal to finish connecting. Once it
              is running, your terminal can{' '}
              <strong className="font-semibold text-text-primary">
                control HeaderKit — create, read, and edit all your profiles
              </strong>
              .
            </p>
            <div className="mt-2 rounded-md bg-bg-section px-2.5 py-1.5 font-mono text-[12px] text-text-primary">
              npx headerkit
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-text-tertiary">
              Listening on 127.0.0.1:{DEFAULT_AGENT_PORT}. This browser connects
              out to it — nothing else can reach HeaderKit.
            </p>
          </>
        )}

        <a
          href={CLI_DOCS_URL}
          target="_blank"
          rel="noreferrer"
          className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand-primary transition hover:underline"
        >
          <BookOpen size={13} />
          Install &amp; docs on GitHub
        </a>
      </div>
    </div>
  );
}

function GlobalPauseButton({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  const label = paused
    ? 'Resume HeaderKit — re-enable all profiles at once'
    : 'Pause HeaderKit — suspend every profile at once';

  return (
    <div className="group/tt relative flex">
      <button
        type="button"
        aria-label={label}
        aria-pressed={paused}
        onClick={onToggle}
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
          paused
            ? 'bg-[var(--color-status-warning-bg)] text-[var(--color-status-warning-icon)] ring-1 ring-[var(--color-status-warning-border)]'
            : 'text-text-tertiary hover:bg-bg-section hover:text-text-primary'
        }`}
      >
        <Power size={16} className={paused ? 'opacity-40' : undefined} />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-0 left-full z-20 ml-2 w-max max-w-[220px] rounded-md bg-bg-inverse px-2.5 py-1.5 text-left text-xs font-medium leading-snug text-text-inverse opacity-0 shadow-lg transition-opacity duration-100 group-hover/tt:opacity-100 group-focus-within/tt:opacity-100"
      >
        {label}
      </span>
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
      className="flex min-h-8 items-center gap-1.5 rounded-lg border border-[var(--button-outline-border)] px-3 text-[13px] font-semibold text-[var(--button-outline-text)] transition hover:bg-[var(--button-outline-bg-hover)]"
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
