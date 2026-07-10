import { Trash2 } from 'lucide-react';
import type { CookieRule, HeaderRule, RedirectRule, Rule } from '@/src/core/model';

const cell =
  'min-h-9 w-full rounded-md border border-border-subtle bg-bg-surface px-2.5 font-mono text-[13px] text-text-primary placeholder:font-sans placeholder:text-[var(--input-placeholder)] focus:border-brand-primary focus:ring-2 focus:ring-[var(--color-focus-ring-soft)] focus:outline-none transition';

const actionSelect =
  'min-h-9 shrink-0 rounded-md border border-border-subtle bg-bg-section px-2 text-xs font-semibold uppercase tracking-wide text-text-secondary focus:border-brand-primary focus:outline-none';

interface RowProps<T extends Rule> {
  rule: T;
  onChange: (rule: Rule) => void;
  onRemove: () => void;
}

function RowShell({
  enabled,
  onToggle,
  onRemove,
  children,
}: {
  enabled: boolean;
  onToggle: (v: boolean) => void;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`group flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition hover:bg-bg-section ${
        enabled ? '' : 'opacity-55'
      }`}
    >
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => onToggle(e.target.checked)}
        className="h-4 w-4 shrink-0 accent-[var(--checkbox-bg-checked)]"
        aria-label="Enabled"
      />
      {children}
      <button
        type="button"
        onClick={onRemove}
        className="shrink-0 rounded-md p-1.5 text-text-tertiary opacity-0 transition hover:bg-[var(--color-status-danger-bg)] hover:text-[var(--color-status-danger-icon)] group-hover:opacity-100"
        aria-label="Remove"
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}

function ActionSelect({
  rule,
  onChange,
}: {
  rule: HeaderRule | CookieRule;
  onChange: (rule: Rule) => void;
}) {
  return (
    <select
      className={actionSelect}
      value={rule.action}
      onChange={(e) => onChange({ ...rule, action: e.target.value as typeof rule.action })}
      aria-label="Action"
    >
      <option value="set">Set</option>
      <option value="append">Append</option>
      <option value="remove">Remove</option>
    </select>
  );
}

export function HeaderRuleRow({ rule, onChange, onRemove }: RowProps<HeaderRule>) {
  return (
    <RowShell enabled={rule.enabled} onToggle={(v) => onChange({ ...rule, enabled: v })} onRemove={onRemove}>
      <input
        className={`${cell} flex-[2]`}
        placeholder="Header name"
        value={rule.header}
        onChange={(e) => onChange({ ...rule, header: e.target.value })}
      />
      <input
        className={`${cell} flex-[3]`}
        placeholder="value"
        value={rule.value}
        disabled={rule.action === 'remove'}
        onChange={(e) => onChange({ ...rule, value: e.target.value })}
      />
      <ActionSelect rule={rule} onChange={onChange} />
    </RowShell>
  );
}

export function CookieRuleRow({ rule, onChange, onRemove }: RowProps<CookieRule>) {
  return (
    <RowShell enabled={rule.enabled} onToggle={(v) => onChange({ ...rule, enabled: v })} onRemove={onRemove}>
      <select
        className={actionSelect}
        value={rule.target}
        onChange={(e) => onChange({ ...rule, target: e.target.value as typeof rule.target })}
        aria-label="Cookie target"
      >
        <option value="request">Req</option>
        <option value="response">Resp</option>
      </select>
      <input
        className={`${cell} flex-[2]`}
        placeholder="cookie name"
        value={rule.name}
        onChange={(e) => onChange({ ...rule, name: e.target.value })}
      />
      <input
        className={`${cell} flex-[3]`}
        placeholder="value"
        value={rule.value}
        disabled={rule.action === 'remove'}
        onChange={(e) => onChange({ ...rule, value: e.target.value })}
      />
      <ActionSelect rule={rule} onChange={onChange} />
    </RowShell>
  );
}

export function RedirectRuleRow({ rule, onChange, onRemove }: RowProps<RedirectRule>) {
  return (
    <RowShell enabled={rule.enabled} onToggle={(v) => onChange({ ...rule, enabled: v })} onRemove={onRemove}>
      <select
        className={actionSelect}
        value={rule.mode}
        onChange={(e) => onChange({ ...rule, mode: e.target.value as typeof rule.mode })}
        aria-label="Redirect mode"
      >
        <option value="static">Static</option>
        <option value="regex-substitution">Regex</option>
      </select>
      <input
        className={`${cell} flex-[5]`}
        placeholder="https://target.example.com/"
        value={rule.target}
        onChange={(e) => onChange({ ...rule, target: e.target.value })}
      />
    </RowShell>
  );
}
