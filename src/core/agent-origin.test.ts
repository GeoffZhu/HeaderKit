import { describe, expect, it } from 'vitest';
import { isExtensionOrigin } from './agent-origin';

describe('isExtensionOrigin', () => {
  it('allows any chrome-extension origin', () => {
    expect(isExtensionOrigin('chrome-extension://mhnehchffjhnjjkbpfdgdnphkepcgdkb')).toBe(true);
    expect(isExtensionOrigin('chrome-extension://naepkepcgpdnclmogoedjlfblnhndcai')).toBe(true);
  });

  it('allows a moz-extension origin', () => {
    expect(isExtensionOrigin('moz-extension://11111111-2222-3333-4444-555555555555')).toBe(true);
  });

  it('rejects a website origin outright', () => {
    expect(isExtensionOrigin('https://evil.example')).toBe(false);
  });

  it('rejects a missing origin', () => {
    expect(isExtensionOrigin(undefined)).toBe(false);
    expect(isExtensionOrigin('')).toBe(false);
  });
});
