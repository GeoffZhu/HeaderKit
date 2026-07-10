import { describe, expect, it } from 'vitest';
import { Browser } from 'wxt/browser';
import { reconcile } from './reconcile';
import type { DnrGateway } from './reconcile';
import type { Profile } from './model';

type DNRRule = Browser.declarativeNetRequest.Rule;

/** In-memory stand-in for the DNR engine that genuinely stores rules, so tests
 * assert on the resulting rule set rather than on individual API calls. */
function makeGateway(initial: DNRRule[] = []): DnrGateway & {
  rules: DNRRule[];
  sessionRules: DNRRule[];
} {
  const state = { rules: [...initial], session: [] as DNRRule[] };
  return {
    get rules() {
      return state.rules;
    },
    get sessionRules() {
      return state.session;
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

describe('reconcile', () => {
  it('installs the compiled rules when DNR is empty', async () => {
    const gateway = makeGateway();

    await reconcile({ profiles: [makeProfile()], globalPaused: false }, gateway);

    expect(gateway.rules).toHaveLength(1);
    expect(gateway.rules[0].action.type).toBe('modifyHeaders');
  });

  it('is idempotent: running twice leaves the same rule set', async () => {
    const gateway = makeGateway();
    const state = { profiles: [makeProfile()], globalPaused: false };

    await reconcile(state, gateway);
    const afterFirst = [...gateway.rules];
    await reconcile(state, gateway);

    expect(gateway.rules).toEqual(afterFirst);
  });

  it('removes stale rules that are no longer desired', async () => {
    const gateway = makeGateway();
    await reconcile({ profiles: [makeProfile()], globalPaused: false }, gateway);

    // Disable the profile: nothing should remain.
    await reconcile({ profiles: [makeProfile({ enabled: false })], globalPaused: false }, gateway);

    expect(gateway.rules).toEqual([]);
  });

  it('clears all rules when global pause is on but keeps them addable again', async () => {
    const gateway = makeGateway();
    await reconcile({ profiles: [makeProfile()], globalPaused: false }, gateway);

    await reconcile({ profiles: [makeProfile()], globalPaused: true }, gateway);
    expect(gateway.rules).toEqual([]);

    await reconcile({ profiles: [makeProfile()], globalPaused: false }, gateway);
    expect(gateway.rules).toHaveLength(1);
  });

  it('applies a tab-filtered profile as session rules, not dynamic rules', async () => {
    const gateway = makeGateway();

    await reconcile(
      { profiles: [makeProfile({ tabFilter: { tabId: 99 } })], globalPaused: false },
      gateway,
    );

    expect(gateway.rules).toEqual([]);
    expect(gateway.sessionRules).toHaveLength(1);
    expect(gateway.sessionRules[0].condition.tabIds).toEqual([99]);
  });

  it('rebuilds session rules idempotently and drops them when the tab filter is gone', async () => {
    const gateway = makeGateway();
    const withTab = { profiles: [makeProfile({ tabFilter: { tabId: 99 } })], globalPaused: false };

    await reconcile(withTab, gateway);
    const afterFirst = [...gateway.sessionRules];
    await reconcile(withTab, gateway);
    expect(gateway.sessionRules).toEqual(afterFirst);

    // Tab closed / filter removed → session rules diffed away.
    await reconcile({ profiles: [makeProfile()], globalPaused: false }, gateway);
    expect(gateway.sessionRules).toEqual([]);
  });

  it('clears session rules under global pause', async () => {
    const gateway = makeGateway();
    await reconcile(
      { profiles: [makeProfile({ tabFilter: { tabId: 99 } })], globalPaused: false },
      gateway,
    );

    await reconcile(
      { profiles: [makeProfile({ tabFilter: { tabId: 99 } })], globalPaused: true },
      gateway,
    );

    expect(gateway.sessionRules).toEqual([]);
  });
});
