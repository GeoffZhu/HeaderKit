import { describe, expect, it } from 'vitest';
import { parseCommand } from './agent-parse';

describe('parseCommand — profiles', () => {
  it('returns null for a blank line', () => {
    expect(parseCommand('   ')).toBeNull();
  });

  it('parses profile create without a name', () => {
    expect(parseCommand('profile create')).toEqual({ op: 'create-profile' });
  });

  it('parses a quoted profile name with spaces', () => {
    expect(parseCommand('profile create "My API"')).toEqual({ op: 'create-profile', name: 'My API' });
  });

  it('parses profile list and get', () => {
    expect(parseCommand('profile list')).toEqual({ op: 'list-profiles' });
    expect(parseCommand('profile get p1')).toEqual({ op: 'get-profile', profileId: 'p1' });
  });

  it('parses rename / color / enable / disable / delete', () => {
    expect(parseCommand('profile rename p1 "New"')).toEqual({
      op: 'rename-profile',
      profileId: 'p1',
      name: 'New',
    });
    expect(parseCommand('profile color p1 #abcdef')).toEqual({
      op: 'recolor-profile',
      profileId: 'p1',
      color: '#abcdef',
    });
    expect(parseCommand('profile enable p1')).toEqual({
      op: 'toggle-profile',
      profileId: 'p1',
      enabled: true,
    });
    expect(parseCommand('profile disable p1')).toEqual({
      op: 'toggle-profile',
      profileId: 'p1',
      enabled: false,
    });
    expect(parseCommand('profile delete p1')).toEqual({ op: 'delete-profile', profileId: 'p1' });
  });
});

describe('parseCommand — rules', () => {
  it('parses a request-header rule with the default set action', () => {
    expect(parseCommand('rule add p1 request-header X-Token abc')).toEqual({
      op: 'add-rule',
      profileId: 'p1',
      rule: { type: 'request-header', action: 'set', header: 'X-Token', value: 'abc', enabled: true },
    });
  });

  it('honours an --action flag', () => {
    expect(parseCommand('rule add p1 response-header X-Y z --action append')).toEqual({
      op: 'add-rule',
      profileId: 'p1',
      rule: { type: 'response-header', action: 'append', header: 'X-Y', value: 'z', enabled: true },
    });
  });

  it('parses a cookie rule', () => {
    expect(parseCommand('rule add p1 cookie request sid xyz')).toEqual({
      op: 'add-rule',
      profileId: 'p1',
      rule: { type: 'cookie', target: 'request', action: 'set', name: 'sid', value: 'xyz', enabled: true },
    });
  });

  it('parses a redirect rule with regex substitution', () => {
    expect(parseCommand('rule add p1 redirect https://x/\\1 --regex')).toEqual({
      op: 'add-rule',
      profileId: 'p1',
      rule: { type: 'redirect', mode: 'regex-substitution', target: 'https://x/\\1', enabled: true },
    });
  });

  it('parses rule set / enable / disable / remove', () => {
    expect(parseCommand('rule set p1 r1 value=new')).toEqual({
      op: 'update-rule',
      profileId: 'p1',
      ruleId: 'r1',
      patch: { value: 'new' },
    });
    expect(parseCommand('rule enable p1 r1')).toEqual({
      op: 'toggle-rule',
      profileId: 'p1',
      ruleId: 'r1',
      enabled: true,
    });
    expect(parseCommand('rule remove p1 r1')).toEqual({ op: 'remove-rule', profileId: 'p1', ruleId: 'r1' });
  });
});

describe('parseCommand — filters, resources, tab/window, misc', () => {
  it('parses a url filter add with flags', () => {
    expect(parseCommand('filter add p1 example.com')).toEqual({
      op: 'add-url-filter',
      profileId: 'p1',
      filter: { mode: 'wildcard', direction: 'include', pattern: 'example.com' },
    });
    expect(parseCommand('filter add p1 ".*\\.dev" --regex --exclude')).toEqual({
      op: 'add-url-filter',
      profileId: 'p1',
      filter: { mode: 'regex', direction: 'exclude', pattern: '.*\\.dev' },
    });
  });

  it('parses a url filter remove by index', () => {
    expect(parseCommand('filter remove p1 0')).toEqual({
      op: 'remove-url-filter',
      profileId: 'p1',
      index: 0,
    });
  });

  it('parses resource types from csv flags', () => {
    expect(parseCommand('resource p1 --include xmlhttprequest,script --exclude image')).toEqual({
      op: 'set-resource-types',
      profileId: 'p1',
      include: ['xmlhttprequest', 'script'],
      exclude: ['image'],
    });
  });

  it('parses tab set / clear and window set / clear', () => {
    expect(parseCommand('tab set p1 42 Docs')).toEqual({
      op: 'set-tab-filter',
      profileId: 'p1',
      tabId: 42,
      label: 'Docs',
    });
    expect(parseCommand('tab clear p1')).toEqual({ op: 'clear-tab-filter', profileId: 'p1' });
    expect(parseCommand('window set p1 5 1,2,3 Work')).toEqual({
      op: 'set-window-filter',
      profileId: 'p1',
      windowId: 5,
      tabIds: [1, 2, 3],
      label: 'Work',
    });
    expect(parseCommand('window clear p1')).toEqual({ op: 'clear-window-filter', profileId: 'p1' });
  });

  it('parses pause on/off and export', () => {
    expect(parseCommand('pause on')).toEqual({ op: 'set-global-pause', paused: true });
    expect(parseCommand('pause off')).toEqual({ op: 'set-global-pause', paused: false });
    expect(parseCommand('export')).toEqual({ op: 'export-native' });
  });
});

describe('parseCommand — errors', () => {
  it('throws on an unknown command', () => {
    expect(() => parseCommand('frobnicate p1')).toThrow(/unknown/i);
  });

  it('throws when a required argument is missing', () => {
    expect(() => parseCommand('profile rename p1')).toThrow();
  });

  it('throws on an invalid --action value', () => {
    expect(() => parseCommand('rule add p1 request-header X y --action bogus')).toThrow(/action/i);
  });
});
