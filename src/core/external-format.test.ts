import { describe, expect, it } from 'vitest';
import { importExternal } from './external-format';

describe('external format import', () => {
  it('translates a request header entry into a request-header set rule', () => {
    const external = JSON.stringify([
      {
        title: 'Imported',
        headers: [{ enabled: true, name: 'X-Token', value: 'abc' }],
      },
    ]);

    const profiles = importExternal(external);

    expect(profiles).toHaveLength(1);
    expect(profiles[0].name).toBe('Imported');
    expect(profiles[0].rules).toEqual([
      expect.objectContaining({
        type: 'request-header',
        action: 'set',
        header: 'X-Token',
        value: 'abc',
        enabled: true,
      }),
    ]);
  });

  it('translates response headers into response-header rules', () => {
    const external = JSON.stringify([
      {
        title: 'Imported',
        respHeaders: [{ enabled: true, name: 'X-Frame-Options', value: 'DENY' }],
      },
    ]);

    const profiles = importExternal(external);

    expect(profiles[0].rules).toEqual([
      expect.objectContaining({
        type: 'response-header',
        header: 'X-Frame-Options',
        value: 'DENY',
      }),
    ]);
  });

  it('carries a disabled header entry through as a disabled rule', () => {
    const external = JSON.stringify([
      { title: 'P', headers: [{ enabled: false, name: 'X', value: 'y' }] },
    ]);

    const profiles = importExternal(external);

    expect(profiles[0].rules[0].enabled).toBe(false);
  });

  it('maps a url filter into a wildcard include filter', () => {
    const external = JSON.stringify([
      { title: 'P', headers: [], urlFilters: [{ enabled: true, urlRegex: '*://*.example.com/*' }] },
    ]);

    const profiles = importExternal(external);

    expect(profiles[0].urlFilters).toEqual([
      { mode: 'wildcard', direction: 'include', pattern: '*://*.example.com/*' },
    ]);
  });
});
