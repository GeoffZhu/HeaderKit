import type { HeaderRule, Profile, UrlFilter } from './model';
import { normalizeProfile } from './profile-ops';

/**
 * Translation layer for the third-party export format (ADR-0002). It reads that
 * product's JSON and maps it into HeaderKit Profiles. Unrecognised or
 * unsupported fields are dropped rather than round-tripped; this is a lossy,
 * best-effort migration path, not a stable contract. This module is the only
 * place that understands the foreign schema.
 */

interface ExternalHeader {
  enabled?: boolean;
  name: string;
  value: string;
}

interface ExternalUrlFilter {
  enabled?: boolean;
  urlRegex: string;
}

interface ExternalProfile {
  title?: string;
  headers?: ExternalHeader[];
  respHeaders?: ExternalHeader[];
  urlFilters?: ExternalUrlFilter[];
}

export function importExternal(text: string): Profile[] {
  const parsed = JSON.parse(text) as ExternalProfile[];
  if (!Array.isArray(parsed)) {
    throw new Error('Not a recognised external export');
  }
  return parsed.map((external, index) => normalizeProfile(translateProfile(external, index)));
}

function translateProfile(external: ExternalProfile, index: number): Profile {
  const rules: HeaderRule[] = [
    ...(external.headers ?? []).map((h, i) => translateHeader(h, 'request-header', index, i)),
    ...(external.respHeaders ?? []).map((h, i) => translateHeader(h, 'response-header', index, i)),
  ];

  const urlFilters: UrlFilter[] = (external.urlFilters ?? []).map((f) => ({
    mode: 'wildcard',
    direction: 'include',
    pattern: f.urlRegex,
  }));

  return {
    id: `imported-${index}`,
    name: external.title ?? `Imported ${index + 1}`,
    color: '#4c8bf5',
    enabled: true,
    rules,
    urlFilters,
    resourceTypes: { include: [], exclude: [] },
    // Sections are backfilled by normalizeProfile from the data above.
    sections: [],
  };
}

function translateHeader(
  header: ExternalHeader,
  type: HeaderRule['type'],
  profileIndex: number,
  headerIndex: number,
): HeaderRule {
  return {
    id: `imported-${profileIndex}-${type}-${headerIndex}`,
    type,
    action: 'set',
    header: header.name,
    value: header.value,
    enabled: header.enabled ?? true,
  };
}
