import { describe, expect, it } from 'vitest';
import { compile, compileSession } from './compile';
import type { Profile, RequestHeaderRule } from './model';

describe('compile', () => {
  it('turns one enabled request-header set rule into one DNR modifyHeaders rule', () => {
    const profile: Profile = {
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
    };

    const dnrRules = compile([profile], false);

    expect(dnrRules).toHaveLength(1);
    expect(dnrRules[0].action).toEqual({
      type: 'modifyHeaders',
      requestHeaders: [{ header: 'X-Custom', operation: 'set', value: 'hello' }],
    });
    expect(dnrRules[0].condition.urlFilter).toBe('*');
  });

  it('applies to all resource types (including main_frame) when none are specified', () => {
    const profile = makeProfile({ rules: [makeRule()] });

    const dnrRules = compile([profile], false);

    // Without an explicit resourceTypes, DNR does not apply modifyHeaders to
    // main_frame navigations, so we must list them explicitly.
    expect(dnrRules[0].condition.resourceTypes).toContain('main_frame');
    expect(dnrRules[0].condition.resourceTypes).toContain('xmlhttprequest');
  });

  it('omits a rule that is disabled at the rule level', () => {
    const profile = makeProfile({ rules: [makeRule({ enabled: false })] });
    expect(compile([profile], false)).toHaveLength(0);
  });

  it('omits all rules of a disabled profile', () => {
    const profile = makeProfile({ enabled: false, rules: [makeRule({ enabled: true })] });
    expect(compile([profile], false)).toHaveLength(0);
  });

  it('omits every rule when global pause is on', () => {
    const profile = makeProfile({ enabled: true, rules: [makeRule({ enabled: true })] });
    expect(compile([profile], true)).toHaveLength(0);
  });

  it('compiles an append action into an append modifyHeaders operation', () => {
    const profile = makeProfile({
      rules: [makeRule({ action: 'append', header: 'Accept', value: 'text/html' })],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].action.requestHeaders).toEqual([
      { header: 'Accept', operation: 'append', value: 'text/html' },
    ]);
  });

  it('compiles a remove action without a value', () => {
    const profile = makeProfile({
      rules: [makeRule({ action: 'remove', header: 'Referer', value: '' })],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].action.requestHeaders).toEqual([
      { header: 'Referer', operation: 'remove' },
    ]);
  });

  it('compiles a response-header rule into responseHeaders, not requestHeaders', () => {
    const profile = makeProfile({
      rules: [
        {
          id: 'r1',
          type: 'response-header',
          action: 'set',
          header: 'X-Frame-Options',
          value: 'DENY',
          enabled: true,
        },
      ],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].action.requestHeaders).toBeUndefined();
    expect(dnrRules[0].action.responseHeaders).toEqual([
      { header: 'X-Frame-Options', operation: 'set', value: 'DENY' },
    ]);
  });

  it('passes a URL-style wildcard include filter through as the condition urlFilter', () => {
    const profile = makeProfile({
      urlFilters: [{ mode: 'wildcard', direction: 'include', pattern: '*://*.example.com/*' }],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].condition.urlFilter).toBe('*://*.example.com/*');
  });

  it('translates a bare-domain wildcard include filter into a subdomain-matching urlFilter', () => {
    const profile = makeProfile({
      urlFilters: [{ mode: 'wildcard', direction: 'include', pattern: 'example.com' }],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].condition.urlFilter).toBe('||example.com^');
  });

  it('treats a leading "*." bare domain the same as the apex domain', () => {
    const profile = makeProfile({
      urlFilters: [{ mode: 'wildcard', direction: 'include', pattern: '*.example.com' }],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].condition.urlFilter).toBe('||example.com^');
  });

  it('applies a regex include URL filter as regexFilter, not urlFilter', () => {
    const profile = makeProfile({
      urlFilters: [{ mode: 'regex', direction: 'include', pattern: '^https://api\\.' }],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].condition.regexFilter).toBe('^https://api\\.');
    expect(dnrRules[0].condition.urlFilter).toBeUndefined();
  });

  it('emits one modifyHeaders rule per include URL filter so disjoint hosts all match', () => {
    const profile = makeProfile({
      rules: [makeRule({ id: 'r1', header: 'X-USE-PPE', value: '1' })],
      urlFilters: [
        { mode: 'regex', direction: 'include', pattern: 'www.tiktok.com/' },
        { mode: 'regex', direction: 'include', pattern: 'livecenter.tiktok.com/' },
        { mode: 'regex', direction: 'include', pattern: 'webcast.tiktok.com/' },
      ],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules).toHaveLength(3);
    expect(dnrRules.map((r) => r.condition.regexFilter)).toEqual([
      'www.tiktok.com/',
      'livecenter.tiktok.com/',
      'webcast.tiktok.com/',
    ]);
    for (const rule of dnrRules) {
      expect(rule.action).toEqual({
        type: 'modifyHeaders',
        requestHeaders: [{ header: 'X-USE-PPE', operation: 'set', value: '1' }],
      });
    }
    expect(new Set(dnrRules.map((r) => r.id)).size).toBe(3);
  });

  it('keeps exclude allow rules alongside every include copy of a header rule', () => {
    const profile = makeProfile({
      rules: [makeRule({ id: 'r1' })],
      urlFilters: [
        { mode: 'wildcard', direction: 'include', pattern: 'www.example.com' },
        { mode: 'wildcard', direction: 'include', pattern: 'api.example.com' },
        { mode: 'wildcard', direction: 'exclude', pattern: '*://*.ads.com/*' },
      ],
    });

    const dnrRules = compile([profile], false);
    const modify = dnrRules.filter((r) => r.action.type === 'modifyHeaders');
    const allow = dnrRules.filter((r) => r.action.type === 'allow');

    expect(modify.map((r) => r.condition.urlFilter)).toEqual(['||www.example.com^', '||api.example.com^']);
    expect(allow).toHaveLength(1);
    expect(allow[0].condition.urlFilter).toBe('*://*.ads.com/*');
    expect(new Set(dnrRules.map((r) => r.id)).size).toBe(dnrRules.length);
  });

  it('maps an include resource-type filter to the condition resourceTypes', () => {
    const profile = makeProfile({
      resourceTypes: { include: ['script', 'xmlhttprequest'], exclude: [] },
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].condition.resourceTypes).toEqual(['script', 'xmlhttprequest']);
    expect(dnrRules[0].condition.excludedResourceTypes).toBeUndefined();
  });

  it('maps an exclude resource-type filter to excludedResourceTypes', () => {
    const profile = makeProfile({
      resourceTypes: { include: [], exclude: ['image', 'font'] },
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].condition.excludedResourceTypes).toEqual(['image', 'font']);
    expect(dnrRules[0].condition.resourceTypes).toBeUndefined();
  });

  it('emits a higher-priority allow rule for an exclude URL filter', () => {
    const profile = makeProfile({
      rules: [makeRule({ id: 'r1' })],
      urlFilters: [{ mode: 'wildcard', direction: 'exclude', pattern: '*://*.ads.com/*' }],
    });

    const dnrRules = compile([profile], false);

    const modify = dnrRules.filter((r) => r.action.type === 'modifyHeaders');
    const allow = dnrRules.filter((r) => r.action.type === 'allow');

    expect(modify).toHaveLength(1);
    expect(allow).toHaveLength(1);
    expect(allow[0].condition.urlFilter).toBe('*://*.ads.com/*');
    expect(allow[0].priority).toBeGreaterThan(modify[0].priority ?? 0);
  });

  it('gives allow rules ids that do not collide with modifyHeaders rule ids', () => {
    const profile = makeProfile({
      rules: [makeRule({ id: 'r1' })],
      urlFilters: [{ mode: 'wildcard', direction: 'exclude', pattern: '*://*.ads.com/*' }],
    });

    const ids = compile([profile], false).map((r) => r.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('compiles a request cookie rule into a Cookie request header', () => {
    const profile = makeProfile({
      rules: [
        {
          id: 'c1',
          type: 'cookie',
          target: 'request',
          action: 'set',
          name: 'session',
          value: 'abc123',
          enabled: true,
        },
      ],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].action.requestHeaders).toEqual([
      { header: 'Cookie', operation: 'set', value: 'session=abc123' },
    ]);
  });

  it('compiles a response cookie rule into a Set-Cookie response header', () => {
    const profile = makeProfile({
      rules: [
        {
          id: 'c1',
          type: 'cookie',
          target: 'response',
          action: 'set',
          name: 'session',
          value: 'abc123',
          enabled: true,
        },
      ],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].action.responseHeaders).toEqual([
      { header: 'Set-Cookie', operation: 'set', value: 'session=abc123' },
    ]);
  });

  it('compiles a static redirect rule into a redirect action with a full url', () => {
    const profile = makeProfile({
      rules: [
        {
          id: 'rd1',
          type: 'redirect',
          mode: 'static',
          target: 'https://staging.example.com/',
          enabled: true,
        },
      ],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].action).toEqual({
      type: 'redirect',
      redirect: { url: 'https://staging.example.com/' },
    });
  });

  it('compiles a regex-substitution redirect rule into a regexSubstitution redirect', () => {
    const profile = makeProfile({
      urlFilters: [{ mode: 'regex', direction: 'include', pattern: '^https://old\\.com/(.*)' }],
      rules: [
        {
          id: 'rd1',
          type: 'redirect',
          mode: 'regex-substitution',
          target: 'https://new.com/\\1',
          enabled: true,
        },
      ],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules[0].action).toEqual({
      type: 'redirect',
      redirect: { regexSubstitution: 'https://new.com/\\1' },
    });
  });

  it('gives a rule a stable DNR id regardless of how many rules precede it', () => {
    const rule = makeRule({ id: 'target' });

    const alone = compile([makeProfile({ id: 'p1', rules: [rule] })], false);
    const preceded = compile(
      [makeProfile({ id: 'p1', rules: [makeRule({ id: 'other' }), rule] })],
      false,
    );

    // `target` is the sole rule in `alone`, and the second rule in `preceded`.
    expect(preceded[1].id).toBe(alone[0].id);
  });

  it('gives two distinct rules distinct DNR ids', () => {
    const dnrRules = compile(
      [makeProfile({ id: 'p1', rules: [makeRule({ id: 'a' }), makeRule({ id: 'b' })] })],
      false,
    );

    expect(dnrRules[0].id).not.toBe(dnrRules[1].id);
  });

  it('excludes a tab-filtered profile from the dynamic rule set', () => {
    const profile = makeProfile({ id: 'p1', tabFilter: { tabId: 42 } });

    expect(compile([profile], false)).toHaveLength(0);
  });

  it('skips a header rule with an empty header name', () => {
    const profile = makeProfile({
      id: 'p1',
      rules: [makeRule({ id: 'blank', header: '' }), makeRule({ id: 'ok', header: 'X-Ok' })],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules).toHaveLength(1);
    expect(dnrRules[0].action.requestHeaders?.[0].header).toBe('X-Ok');
  });

  it('skips a set/append header rule with an empty value but keeps remove', () => {
    const profile = makeProfile({
      id: 'p1',
      rules: [
        makeRule({ id: 'blankval', header: 'X-A', value: '', action: 'set' }),
        makeRule({ id: 'rm', header: 'X-B', value: '', action: 'remove' }),
      ],
    });

    const dnrRules = compile([profile], false);

    expect(dnrRules).toHaveLength(1);
    expect(dnrRules[0].action.requestHeaders?.[0].operation).toBe('remove');
  });

  it('skips a cookie rule with an empty name', () => {
    const profile = makeProfile({
      id: 'p1',
      rules: [
        { id: 'c', type: 'cookie', target: 'request', action: 'set', name: '', value: 'v', enabled: true },
      ],
    });

    expect(compile([profile], false)).toHaveLength(0);
  });

  it('skips a redirect rule with an empty target', () => {
    const profile = makeProfile({
      id: 'p1',
      rules: [{ id: 'rd', type: 'redirect', mode: 'static', target: '', enabled: true }],
    });

    expect(compile([profile], false)).toHaveLength(0);
  });

  it('ignores an empty-pattern url filter when building the condition', () => {
    const profile = makeProfile({
      id: 'p1',
      rules: [makeRule({ id: 'ok', header: 'X-Ok' })],
      urlFilters: [{ mode: 'wildcard', direction: 'include', pattern: '' }],
    });

    const dnrRules = compile([profile], false);

    // An empty include pattern must not become urlFilter:'' (invalid); fall
    // back to matching all urls.
    expect(dnrRules[0].condition.urlFilter).toBe('*');
  });
});

describe('compileSession', () => {
  it('emits session rules only for tab-filtered profiles', () => {
    const dynamicProfile = makeProfile({ id: 'p1' });
    const tabProfile = makeProfile({ id: 'p2', tabFilter: { tabId: 42 } });

    const session = compileSession([dynamicProfile, tabProfile]);

    expect(session).toHaveLength(1);
    expect(session[0].condition.tabIds).toEqual([42]);
    expect(session[0].action.type).toBe('modifyHeaders');
  });

  it('gives session rules ids disjoint from dynamic rule ids for the same rule', () => {
    const dynamic = compile([makeProfile({ id: 'p1', rules: [makeRule({ id: 'r1' })] })], false);
    const session = compileSession([
      makeProfile({ id: 'p1', rules: [makeRule({ id: 'r1' })], tabFilter: { tabId: 42 } }),
    ]);

    expect(session[0].id).not.toBe(dynamic[0].id);
  });

  it('keeps the profile url filter alongside the tabIds condition', () => {
    const profile = makeProfile({
      id: 'p1',
      tabFilter: { tabId: 7 },
      urlFilters: [{ mode: 'wildcard', direction: 'include', pattern: '*://*.example.com/*' }],
    });

    const session = compileSession([profile]);

    expect(session[0].condition.tabIds).toEqual([7]);
    expect(session[0].condition.urlFilter).toBe('*://*.example.com/*');
  });

  it('emits one session rule per include URL filter, each carrying the same tabIds', () => {
    const profile = makeProfile({
      id: 'p1',
      tabFilter: { tabId: 7 },
      urlFilters: [
        { mode: 'wildcard', direction: 'include', pattern: 'www.example.com' },
        { mode: 'wildcard', direction: 'include', pattern: 'api.example.com' },
      ],
    });

    const session = compileSession([profile]);

    expect(session).toHaveLength(2);
    expect(session.map((r) => r.condition.urlFilter)).toEqual([
      '||www.example.com^',
      '||api.example.com^',
    ]);
    expect(session.every((r) => r.condition.tabIds?.[0] === 7)).toBe(true);
    expect(new Set(session.map((r) => r.id)).size).toBe(2);
  });

  it('omits disabled tab-filtered profiles', () => {
    const profile = makeProfile({ id: 'p1', enabled: false, tabFilter: { tabId: 42 } });

    expect(compileSession([profile])).toHaveLength(0);
  });

  it('emits session rules over a window filter\u2019s resolved tab ids', () => {
    const profile = makeProfile({
      id: 'p1',
      rules: [makeRule({ id: 'r1' })],
      windowFilter: { windowId: 5, tabIds: [10, 11] },
    });

    const session = compileSession([profile]);

    expect(session).toHaveLength(1);
    expect(session[0].condition.tabIds).toEqual([10, 11]);
  });

  it('excludes a window-filtered profile from the dynamic rule set', () => {
    const profile = makeProfile({ id: 'p1', windowFilter: { windowId: 5, tabIds: [10] } });

    expect(compile([profile], false)).toHaveLength(0);
  });

  it('emits no session rules for a window filter with no resolved tabs', () => {
    const profile = makeProfile({ id: 'p1', windowFilter: { windowId: 5, tabIds: [] } });

    expect(compileSession([profile])).toHaveLength(0);
  });
});

function makeRule(overrides: Partial<RequestHeaderRule> = {}): RequestHeaderRule {
  return {
    id: 'r1',
    type: 'request-header',
    action: 'set',
    header: 'X-Custom',
    value: 'hello',
    enabled: true,
    ...overrides,
  };
}

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'p1',
    name: 'My profile',
    color: '#ff0000',
    enabled: true,
    rules: [makeRule()],
    urlFilters: [],
    resourceTypes: { include: [], exclude: [] },
    sections: ['request-header'],
    ...overrides,
  };
}

