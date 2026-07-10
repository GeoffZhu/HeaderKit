import type { Profile } from './model';
import { normalizeProfile } from './profile-ops';

const NATIVE_VERSION = 1;

export interface NativeDocument {
  version: number;
  profiles: Profile[];
}

/** Serialises Profiles to HeaderKit's own versioned JSON (ADR-0002). */
export function exportNative(profiles: Profile[]): string {
  const doc: NativeDocument = { version: NATIVE_VERSION, profiles };
  return JSON.stringify(doc, null, 2);
}

/** Parses a Native Format document back into Profiles. Throws if the text is
 * not a recognisable native document. */
export function importNative(text: string): Profile[] {
  const parsed = JSON.parse(text) as Partial<NativeDocument>;
  if (typeof parsed.version !== 'number' || !Array.isArray(parsed.profiles)) {
    throw new Error('Not a HeaderKit native document');
  }
  return parsed.profiles.map(normalizeProfile);
}
