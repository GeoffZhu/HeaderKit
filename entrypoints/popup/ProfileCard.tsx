import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Cookie,
  CornerDownRight,
  Filter,
  Maximize2,
  MonitorSmartphone,
  Pause,
  Play,
  Plus,
  Power,
  Regex,
  RefreshCw,
  AppWindow,
  Trash2,
  X,
} from 'lucide-react';
import { CookieRuleRow, HeaderRuleRow, RedirectRuleRow } from './RuleRow';
import {
  addRule,
  addSection,
  newCookieRule,
  newHeaderRule,
  newRedirectRule,
  removeRule,
  removeSection,
  updateRule,
} from '@/src/core/profile-ops';
import type {
  CookieRule,
  HeaderRule,
  Profile,
  RedirectRule,
  Rule,
  SectionKey,
  UrlFilter,
} from '@/src/core/model';

interface ProfilePaneProps {
  profile: Profile;
  onChange: (profile: Profile) => void;
  onRemove: () => void;
  onOpenInTab: () => void;
  onBindTab: () => void;
  onBindWindow: () => void;
  globalPaused: boolean;
  onTogglePause: () => void;
}

const smallSelect =
  'min-h-9 shrink-0 rounded-md border border-border-subtle bg-bg-surface px-2 text-xs font-semibold uppercase tracking-wide text-text-secondary focus:border-brand-primary focus:outline-none';
const cell =
  'min-h-9 w-full rounded-md border border-border-subtle bg-bg-surface px-2.5 font-mono text-[13px] text-text-primary placeholder:font-sans placeholder:text-[var(--input-placeholder)] focus:border-brand-primary focus:ring-2 focus:ring-[var(--color-focus-ring-soft)] focus:outline-none transition';

const SECTION_META: Record<SectionKey, { label: string; icon: React.ReactNode }> = {
  'request-header': { label: 'Request header', icon: <ArrowUpFromLine size={15} /> },
  'response-header': { label: 'Response header', icon: <ArrowDownToLine size={15} /> },
  'url-filter': { label: 'URL filter', icon: <Filter size={15} /> },
  'tab-filter': { label: 'Tab filter', icon: <MonitorSmartphone size={15} /> },
  'window-filter': { label: 'Window filter', icon: <AppWindow size={15} /> },
  cookie: { label: 'Cookie', icon: <Cookie size={15} /> },
  redirect: { label: 'Redirect', icon: <CornerDownRight size={15} /> },
};

// Fixed display order for cards regardless of insertion order.
const SECTION_ORDER: SectionKey[] = [
  'request-header',
  'response-header',
  'url-filter',
  'tab-filter',
  'window-filter',
  'cookie',
  'redirect',
];

export function ProfilePane({
  profile,
  onChange,
  onRemove,
  onOpenInTab,
  onBindTab,
  onBindWindow,
  globalPaused,
  onTogglePause,
}: ProfilePaneProps) {
  const edit = (fn: (list: Profile[]) => Profile[]) => onChange(fn([profile])[0]);
  const setRule = (id: string, next: Rule) => edit((l) => updateRule(l, profile.id, id, () => next));
  const dropRule = (id: string) => edit((l) => removeRule(l, profile.id, id));
  const dropCard = (section: SectionKey) => edit((l) => removeSection(l, profile.id, section));

  // Tab/window cards bind to the live browser context the moment they're added;
  // other cards just appear (ADR-0004, ADR-0005).
  const addCard = (section: SectionKey) => {
    if (section === 'tab-filter') {
      onBindTab();
    } else if (section === 'window-filter') {
      onBindWindow();
    } else {
      edit((l) => addSection(l, profile.id, section));
    }
  };

  const has = (s: SectionKey) => profile.sections.includes(s);
  const visible = SECTION_ORDER.filter(has);

  return (
    <div className="flex h-full min-h-[520px] flex-col bg-bg-canvas">
      {/* Header bar */}
      <div
        className="flex items-center gap-2.5 px-4 py-1.5 text-white"
        style={{ background: `linear-gradient(120deg, ${profile.color}, ${profile.color}dd)` }}
      >
        <input
          className="min-w-0 flex-1 border-0 bg-transparent text-[17px] font-bold tracking-tight text-white placeholder:text-white/60 focus:outline-none"
          value={profile.name}
          onChange={(e) => onChange({ ...profile, name: e.target.value })}
          aria-label="Profile name"
        />
        <div className="flex items-center gap-0.5">
          <AddMenu
            sections={profile.sections}
            onAdd={addCard}
            disabledReasons={
              profile.urlFilters.length === 0
                ? { redirect: 'Add a URL filter first' }
                : {}
            }
          />
          <ToolbarButton
            label={
              profile.enabled
                ? 'Turn this profile off — its rules stop applying'
                : 'Turn this profile on — its rules start applying'
            }
            onClick={() => onChange({ ...profile, enabled: !profile.enabled })}
          >
            <Power size={16} className={profile.enabled ? 'text-white' : 'text-white/45'} />
          </ToolbarButton>
          <ToolbarButton
            label={
              globalPaused
                ? 'Resume HeaderKit — re-enable all profiles at once'
                : 'Pause HeaderKit — suspend every profile at once'
            }
            onClick={onTogglePause}
          >
            {globalPaused ? <Play size={16} /> : <Pause size={16} />}
          </ToolbarButton>
          <ToolbarButton label="Open HeaderKit in a full browser tab" onClick={onOpenInTab}>
            <Maximize2 size={15} />
          </ToolbarButton>
          <ToolbarButton label="Delete this profile and all its rules" onClick={onRemove}>
            <Trash2 size={15} />
          </ToolbarButton>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {visible.length === 0 && (
          <p className="rounded-xl border border-dashed border-border-default px-4 py-6 text-center text-[13px] text-text-tertiary">
            No cards yet. Use the <Plus size={13} className="inline" /> menu to add one.
          </p>
        )}

        {visible.map((section) => (
          <SectionCard
            key={section}
            meta={SECTION_META[section]}
            onRemove={() => dropCard(section)}
          >
            {renderSectionBody(section, {
              profile,
              edit,
              setRule,
              dropRule,
              onChange,
              onBindTab,
              onBindWindow,
            })}
          </SectionCard>
        ))}
      </div>
    </div>
  );
}

interface BodyCtx {
  profile: Profile;
  edit: (fn: (list: Profile[]) => Profile[]) => void;
  setRule: (id: string, next: Rule) => void;
  dropRule: (id: string) => void;
  onChange: (profile: Profile) => void;
  onBindTab: () => void;
  onBindWindow: () => void;
}

function renderSectionBody(section: SectionKey, ctx: BodyCtx): React.ReactNode {
  const { profile, edit, setRule, dropRule, onChange, onBindTab, onBindWindow } = ctx;

  if (section === 'request-header' || section === 'response-header') {
    const rules = profile.rules.filter((r): r is HeaderRule => r.type === section);
    return (
      <>
        {rules.map((r) => (
          <HeaderRuleRow key={r.id} rule={r} onChange={(n) => setRule(r.id, n)} onRemove={() => dropRule(r.id)} />
        ))}
        <AddRow
          label={section === 'request-header' ? 'Add request header' : 'Add response header'}
          onClick={() => edit((l) => addRule(l, profile.id, newHeaderRule(section)))}
        />
      </>
    );
  }

  if (section === 'cookie') {
    const rules = profile.rules.filter((r): r is CookieRule => r.type === 'cookie');
    return (
      <>
        {rules.map((r) => (
          <CookieRuleRow key={r.id} rule={r} onChange={(n) => setRule(r.id, n)} onRemove={() => dropRule(r.id)} />
        ))}
        <AddRow label="Add cookie" onClick={() => edit((l) => addRule(l, profile.id, newCookieRule('request')))} />
      </>
    );
  }

  if (section === 'redirect') {
    const rules = profile.rules.filter((r): r is RedirectRule => r.type === 'redirect');
    const hasUrlFilter = profile.urlFilters.length > 0;
    return (
      <>
        {!hasUrlFilter && (
          <div className="flex items-start gap-2 rounded-md border border-[var(--color-status-warning-border)] bg-[var(--color-status-warning-bg)] px-2.5 py-2 text-[13px] text-[var(--color-status-warning-text)]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>
              Redirects need a URL filter to scope which requests they redirect. Add a URL filter
              card first.
            </span>
          </div>
        )}
        {rules.map((r) => (
          <RedirectRuleRow key={r.id} rule={r} onChange={(n) => setRule(r.id, n)} onRemove={() => dropRule(r.id)} />
        ))}
        {hasUrlFilter && rules.length === 0 && (
          <AddRow label="Add redirect" onClick={() => edit((l) => addRule(l, profile.id, newRedirectRule()))} />
        )}
      </>
    );
  }

  if (section === 'url-filter') {
    return (
      <UrlFilters
        filters={profile.urlFilters}
        onChange={(urlFilters) => onChange({ ...profile, urlFilters })}
      />
    );
  }

  if (section === 'tab-filter') {
    return <TabFilterBody profile={profile} onBindTab={onBindTab} />;
  }

  // window-filter
  return <WindowFilterBody profile={profile} onBindWindow={onBindWindow} />;
}

function TabFilterBody({
  profile,
  onBindTab,
}: {
  profile: Profile;
  onBindTab: () => void;
}) {
  if (!profile.tabFilter) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-text-secondary">
          Lock this profile to a single browser tab.
        </p>
        <button
          type="button"
          onClick={onBindTab}
          className="flex items-center gap-1.5 rounded-md bg-[var(--button-primary-bg)] px-3 py-1.5 text-[13px] font-semibold text-white transition hover:bg-[var(--button-primary-bg-hover)]"
        >
          <MonitorSmartphone size={14} /> Bind current tab
        </button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-bg-section text-brand-primary">
        <MonitorSmartphone size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-text-primary">
          {profile.tabFilter.label ?? `Tab ${profile.tabFilter.tabId}`}
        </p>
        <p className="text-xs text-text-tertiary">Applies only on this tab</p>
      </div>
      <button
        type="button"
        onClick={onBindTab}
        className="flex items-center gap-1 rounded-md border border-border-subtle px-2.5 py-1.5 text-[13px] font-semibold text-text-secondary transition hover:bg-bg-section"
      >
        <RefreshCw size={13} /> Rebind
      </button>
    </div>
  );
}

function WindowFilterBody({
  profile,
  onBindWindow,
}: {
  profile: Profile;
  onBindWindow: () => void;
}) {
  if (!profile.windowFilter) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-text-secondary">Lock this profile to one browser window.</p>
        <button
          type="button"
          onClick={onBindWindow}
          className="flex items-center gap-1.5 rounded-md bg-[var(--button-primary-bg)] px-3 py-1.5 text-[13px] font-semibold text-white transition hover:bg-[var(--button-primary-bg-hover)]"
        >
          <AppWindow size={14} /> Bind current window
        </button>
      </div>
    );
  }
  const tabCount = profile.windowFilter.tabIds.length;
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-bg-section text-brand-primary">
        <AppWindow size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-text-primary">
          {profile.windowFilter.label ?? `Window ${profile.windowFilter.windowId}`}
        </p>
        <p className="text-xs text-text-tertiary">
          Applies across this window · {tabCount} tab{tabCount === 1 ? '' : 's'}
        </p>
      </div>
      <button
        type="button"
        onClick={onBindWindow}
        className="flex items-center gap-1 rounded-md border border-border-subtle px-2.5 py-1.5 text-[13px] font-semibold text-text-secondary transition hover:bg-bg-section"
      >
        <RefreshCw size={13} /> Rebind
      </button>
    </div>
  );
}

function SectionCard({
  meta,
  onRemove,
  children,
}: {
  meta: { label: string; icon: React.ReactNode };
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border-subtle bg-bg-surface p-3.5 shadow-[0_1px_2px_rgb(27_39_63_/_0.04)]">
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-bg-section text-brand-primary">
          {meta.icon}
        </span>
        <h2 className="text-sm font-bold text-text-primary">{meta.label}</h2>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${meta.label} card`}
          className="ml-auto rounded-md p-1 text-text-tertiary transition hover:bg-[var(--color-status-danger-bg)] hover:text-[var(--color-status-danger-icon)]"
        >
          <X size={15} />
        </button>
      </div>
      <div className="grid gap-0.5">{children}</div>
    </section>
  );
}

function AddRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-1 flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-semibold text-link-default transition hover:bg-bg-section hover:text-link-hover"
    >
      <Plus size={15} /> {label}
    </button>
  );
}

function ToolbarButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <div className="group/tt relative flex">
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="flex h-8 w-8 items-center justify-center rounded-md text-white/95 transition hover:bg-white/20"
      >
        {children}
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute right-0 top-full z-20 mt-1.5 w-max max-w-[220px] rounded-md bg-bg-inverse px-2.5 py-1.5 text-left text-xs font-medium leading-snug text-text-inverse opacity-0 shadow-lg transition-opacity duration-100 group-hover/tt:opacity-100 group-focus-within/tt:opacity-100"
      >
        {label}
      </span>
    </div>
  );
}

function AddMenu({
  sections,
  onAdd,
  disabledReasons = {},
}: {
  sections: SectionKey[];
  onAdd: (section: SectionKey) => void;
  disabledReasons?: Partial<Record<SectionKey, string>>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  return (
    <div ref={ref} className="relative flex">
      <button
        type="button"
        aria-label="Add a card"
        onClick={() => setOpen((v) => !v)}
        className="flex h-8 w-8 items-center justify-center rounded-md text-white/95 transition hover:bg-white/20"
      >
        <Plus size={18} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1.5 w-60 overflow-hidden rounded-lg border border-border-subtle bg-bg-surface py-1 shadow-xl">
          <p className="px-3 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wide text-text-tertiary">
            Add a card
          </p>
          {SECTION_ORDER.map((section) => {
            const present = sections.includes(section);
            const blockedReason = disabledReasons[section];
            const disabled = present || Boolean(blockedReason);
            const note = present ? 'added' : blockedReason;
            return (
              <button
                key={section}
                type="button"
                disabled={disabled}
                title={blockedReason}
                onClick={() => {
                  onAdd(section);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-text-primary transition hover:bg-bg-section disabled:cursor-not-allowed disabled:text-text-disabled disabled:hover:bg-transparent"
              >
                <span className={disabled ? 'text-text-disabled' : 'text-brand-primary'}>
                  {SECTION_META[section].icon}
                </span>
                {SECTION_META[section].label}
                {note && <span className="ml-auto text-[11px] font-semibold">{note}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function UrlFilters({
  filters,
  onChange,
}: {
  filters: UrlFilter[];
  onChange: (filters: UrlFilter[]) => void;
}) {
  const update = (index: number, patch: Partial<UrlFilter>) =>
    onChange(filters.map((f, i) => (i === index ? { ...f, ...patch } : f)));

  return (
    <>
      {filters.map((filter, index) => {
        const isRegex = filter.mode === 'regex';
        return (
          <div key={index} className="group flex items-center gap-2 rounded-lg px-1 py-1 transition hover:bg-bg-section">
            <select
              className={smallSelect}
              value={filter.direction}
              onChange={(e) => update(index, { direction: e.target.value as UrlFilter['direction'] })}
              aria-label="Filter direction"
            >
              <option value="include">Include</option>
              <option value="exclude">Exclude</option>
            </select>
            <input
              className={`${cell} flex-1`}
              placeholder={isRegex ? '^https://api\\.example\\.com/' : 'example.com  or  example.com/api/*'}
              value={filter.pattern}
              onChange={(e) => update(index, { pattern: e.target.value })}
            />
            <button
              type="button"
              onClick={() => update(index, { mode: isRegex ? 'wildcard' : 'regex' })}
              aria-pressed={isRegex}
              aria-label="Use regular expression"
              title="Match with a regular expression"
              className={`shrink-0 rounded-md p-1.5 transition ${
                isRegex
                  ? 'bg-bg-section text-brand-primary'
                  : 'text-text-tertiary opacity-0 hover:bg-bg-surface hover:text-text-secondary group-hover:opacity-100'
              }`}
            >
              <Regex size={15} />
            </button>
            <button
              type="button"
              onClick={() => onChange(filters.filter((_, i) => i !== index))}
              className="shrink-0 rounded-md p-1.5 text-text-tertiary opacity-0 transition hover:bg-[var(--color-status-danger-bg)] hover:text-[var(--color-status-danger-icon)] group-hover:opacity-100"
              aria-label="Remove filter"
            >
              <Trash2 size={15} />
            </button>
          </div>
        );
      })}
      <p className="px-1 pt-0.5 text-[12px] leading-snug text-text-tertiary">
        Enter a domain (subdomains included) or a URL with <code className="font-mono">*</code> wildcards. Toggle{' '}
        <Regex size={12} className="inline align-[-2px]" /> for a regular expression.
      </p>
      <AddRow
        label="Add URL filter"
        onClick={() => onChange([...filters, { mode: 'wildcard', direction: 'include', pattern: '' }])}
      />
    </>
  );
}
