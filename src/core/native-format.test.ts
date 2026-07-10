import { describe, expect, it } from 'vitest';
import { exportNative, importNative } from './native-format';
import type { Profile } from './model';

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'p1',
    name: 'My profile',
    color: '#ff0000',
    enabled: true,
    rules: [
      {
        id: 'r1',
        type: 'request-header',
        action: 'set',
        header: 'X-Custom',
        value: 'hello',
        enabled: true,
      },
    ],
    urlFilters: [],
    resourceTypes: { include: [], exclude: [] },
    sections: ['request-header'],
    ...overrides,
  };
}

describe('native format', () => {
  it('exports a versioned document carrying the profiles', () => {
    const doc = JSON.parse(exportNative([makeProfile()]));

    expect(doc.version).toBe(1);
    expect(doc.profiles).toHaveLength(1);
    expect(doc.profiles[0].name).toBe('My profile');
  });

  it('round-trips profiles through export then import', () => {
    const profiles = [makeProfile({ id: 'a' }), makeProfile({ id: 'b', name: 'Second' })];

    const restored = importNative(exportNative(profiles));

    expect(restored).toEqual(profiles);
  });

  it('rejects JSON that is not a native document', () => {
    expect(() => importNative('{"nope": true}')).toThrow();
  });
});
