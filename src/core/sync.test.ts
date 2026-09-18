import { fakeBrowser } from 'wxt/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Browser } from 'wxt/browser';
import { sync } from './sync';
import type { DnrGateway } from './reconcile';
import { saveProfiles, setGlobalPaused } from './storage';
import type { Profile } from './model';

type DNRRule = Browser.declarativeNetRequest.Rule;

beforeEach(() => {
  fakeBrowser.reset();
});

function makeGateway(): DnrGateway & { rules: DNRRule[] } {
  const state = { rules: [] as DNRRule[], session: [] as DNRRule[] };
  return {
    get rules() {
      return state.rules;
    },
    async getDynamicRules() {
      return state.rules;
    },
    async updateDynamicRules({ addRules = [], removeRuleIds = [] }) {
      state.rules = state.rules.filter((r) => !removeRuleIds.includes(r.id));
      state.rules.push(...addRules);
    },
    async getSessionRules() {
      return state.session;
    },
    async updateSessionRules({ addRules = [], removeRuleIds = [] }) {
      state.session = state.session.filter((r) => !removeRuleIds.includes(r.id));
      state.session.push(...addRules);
    },
  };
}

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

describe('sync', () => {
  it('applies stored profiles to the DNR gateway', async () => {
    await saveProfiles([makeProfile()]);
    const gateway = makeGateway();

    await sync(gateway);

    expect(gateway.rules).toHaveLength(1);
  });

  it('reports the active rule count', async () => {
    await saveProfiles([makeProfile()]);

    const count = await sync(makeGateway());

    expect(count).toBe(1);
  });

  it('reports zero active rules when globally paused', async () => {
    await saveProfiles([makeProfile()]);
    await setGlobalPaused(true);

    const count = await sync(makeGateway());

    expect(count).toBe(0);
  });

  it('excludes internal allow rules from the count', async () => {
    // A profile with one header rule + an exclude URL filter compiles to one
    // modifyHeaders rule and one internal allow rule. The badge should count
    // only the user-facing modifyHeaders rule.
    await saveProfiles([
      makeProfile({
        urlFilters: [{ mode: 'wildcard', direction: 'exclude', pattern: '*://*.ads.com/*' }],
      }),
    ]);

    const count = await sync(makeGateway());

    expect(count).toBe(1);
  });

  it('counts one user-facing rule even when multiple include filters expand it', async () => {
    await saveProfiles([
      makeProfile({
        urlFilters: [
          { mode: 'regex', direction: 'include', pattern: 'www.tiktok.com/' },
          { mode: 'regex', direction: 'include', pattern: 'webcast.tiktok.com/' },
        ],
      }),
    ]);

    const count = await sync(makeGateway());

    expect(count).toBe(1);
  });
});
