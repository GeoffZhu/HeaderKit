import type { HeaderAction } from './model';
import type { Operation, RulePatch } from './agent-protocol';

/**
 * Parses one REPL line into an Operation, or `null` for a blank line. Throws an
 * Error with a human-readable message on anything it cannot parse, which the
 * REPL surfaces to the user. This is the CLI's whole command grammar.
 */
export function parseCommand(line: string): Operation | null {
  const tokens = tokenize(line);
  if (tokens.length === 0) {
    return null;
  }
  const [verb, ...rest] = tokens;
  switch (verb) {
    case 'profile':
      return parseProfile(rest);
    case 'rule':
      return parseRule(rest);
    case 'filter':
      return parseFilter(rest);
    case 'resource':
      return parseResource(rest);
    case 'tab':
      return parseTab(rest);
    case 'window':
      return parseWindow(rest);
    case 'pause':
      return { op: 'set-global-pause', paused: parseOnOff(req(rest, 0, 'on|off')) };
    case 'export':
      return { op: 'export-native' };
    case 'import':
      return { op: 'import-native', text: req(rest, 0, 'json') };
    default:
      throw new Error(`Unknown command: ${verb}`);
  }
}

function parseProfile(args: string[]): Operation {
  const [sub, ...rest] = args;
  switch (sub) {
    case 'create':
      return rest[0] === undefined ? { op: 'create-profile' } : { op: 'create-profile', name: rest[0] };
    case 'list':
      return { op: 'list-profiles' };
    case 'get':
      return { op: 'get-profile', profileId: req(rest, 0, 'profileId') };
    case 'rename':
      return { op: 'rename-profile', profileId: req(rest, 0, 'profileId'), name: req(rest, 1, 'name') };
    case 'color':
      return { op: 'recolor-profile', profileId: req(rest, 0, 'profileId'), color: req(rest, 1, 'color') };
    case 'enable':
      return { op: 'toggle-profile', profileId: req(rest, 0, 'profileId'), enabled: true };
    case 'disable':
      return { op: 'toggle-profile', profileId: req(rest, 0, 'profileId'), enabled: false };
    case 'delete':
      return { op: 'delete-profile', profileId: req(rest, 0, 'profileId') };
    default:
      throw new Error(`Unknown profile subcommand: ${sub ?? '(none)'}`);
  }
}

function parseRule(args: string[]): Operation {
  const { positionals, flags } = splitFlags(args, ['action']);
  const [sub, profileId, ...rest] = positionals;
  switch (sub) {
    case 'add':
      return parseRuleAdd(need(profileId, 'profileId'), rest, flags);
    case 'set': {
      const ruleId = req(rest, 0, 'ruleId');
      const patch = parsePatch(rest.slice(1));
      return { op: 'update-rule', profileId: need(profileId, 'profileId'), ruleId, patch };
    }
    case 'enable':
      return { op: 'toggle-rule', profileId: need(profileId, 'profileId'), ruleId: req(rest, 0, 'ruleId'), enabled: true };
    case 'disable':
      return { op: 'toggle-rule', profileId: need(profileId, 'profileId'), ruleId: req(rest, 0, 'ruleId'), enabled: false };
    case 'remove':
      return { op: 'remove-rule', profileId: need(profileId, 'profileId'), ruleId: req(rest, 0, 'ruleId') };
    default:
      throw new Error(`Unknown rule subcommand: ${sub ?? '(none)'}`);
  }
}

function parseRuleAdd(profileId: string, rest: string[], flags: Flags): Operation {
  const type = req(rest, 0, 'type');
  const action = parseAction(flags.action);
  switch (type) {
    case 'request-header':
    case 'response-header':
      return {
        op: 'add-rule',
        profileId,
        rule: { type, action, header: req(rest, 1, 'header'), value: req(rest, 2, 'value'), enabled: true },
      };
    case 'cookie':
      return {
        op: 'add-rule',
        profileId,
        rule: {
          type: 'cookie',
          target: parseCookieTarget(req(rest, 1, 'request|response')),
          action,
          name: req(rest, 2, 'name'),
          value: req(rest, 3, 'value'),
          enabled: true,
        },
      };
    case 'redirect':
      return {
        op: 'add-rule',
        profileId,
        rule: {
          type: 'redirect',
          mode: flags.regex ? 'regex-substitution' : 'static',
          target: req(rest, 1, 'target'),
          enabled: true,
        },
      };
    default:
      throw new Error(`Unknown rule type: ${type}`);
  }
}

function parseFilter(args: string[]): Operation {
  const { positionals, flags } = splitFlags(args, []);
  const [sub, profileId, ...rest] = positionals;
  switch (sub) {
    case 'add':
      return {
        op: 'add-url-filter',
        profileId: need(profileId, 'profileId'),
        filter: {
          mode: flags.regex ? 'regex' : 'wildcard',
          direction: flags.exclude ? 'exclude' : 'include',
          pattern: req(rest, 0, 'pattern'),
        },
      };
    case 'remove':
      return {
        op: 'remove-url-filter',
        profileId: need(profileId, 'profileId'),
        index: parseIndex(req(rest, 0, 'index')),
      };
    default:
      throw new Error(`Unknown filter subcommand: ${sub ?? '(none)'}`);
  }
}

function parseResource(args: string[]): Operation {
  const { positionals, flags } = splitFlags(args, ['include', 'exclude']);
  return {
    op: 'set-resource-types',
    profileId: req(positionals, 0, 'profileId'),
    include: csv(flags.include),
    exclude: csv(flags.exclude),
  } as Operation;
}

function parseTab(args: string[]): Operation {
  const [sub, profileId, ...rest] = args;
  if (sub === 'clear') {
    return { op: 'clear-tab-filter', profileId: need(profileId, 'profileId') };
  }
  if (sub === 'set') {
    const tabId = parseIntStrict(req(rest, 0, 'tabId'), 'tabId');
    return rest[1] === undefined
      ? { op: 'set-tab-filter', profileId: need(profileId, 'profileId'), tabId }
      : { op: 'set-tab-filter', profileId: need(profileId, 'profileId'), tabId, label: rest[1] };
  }
  throw new Error(`Unknown tab subcommand: ${sub ?? '(none)'}`);
}

function parseWindow(args: string[]): Operation {
  const [sub, profileId, ...rest] = args;
  if (sub === 'clear') {
    return { op: 'clear-window-filter', profileId: need(profileId, 'profileId') };
  }
  if (sub === 'set') {
    const windowId = parseIntStrict(req(rest, 0, 'windowId'), 'windowId');
    const tabIds = req(rest, 1, 'tabIds').split(',').map((s) => parseIntStrict(s, 'tabId'));
    return rest[2] === undefined
      ? { op: 'set-window-filter', profileId: need(profileId, 'profileId'), windowId, tabIds }
      : { op: 'set-window-filter', profileId: need(profileId, 'profileId'), windowId, tabIds, label: rest[2] };
  }
  throw new Error(`Unknown window subcommand: ${sub ?? '(none)'}`);
}

// --- tokenising and flag helpers -------------------------------------------

type Flags = Record<string, string | true>;

/** Splits a line into tokens, treating a double-quoted run as one token. */
function tokenize(line: string): string[] {
  const tokens: string[] = [];
  const re = /"([^"]*)"|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    tokens.push(m[1] !== undefined ? m[1] : m[2]);
  }
  return tokens;
}

/** Pulls `--flag`/`--flag value` out of the token list, leaving positionals.
 * A flag named in `valueFlags` consumes the following token as its value; any
 * other `--flag` is a boolean. */
function splitFlags(tokens: string[], valueFlags: string[]): { positionals: string[]; flags: Flags } {
  const positionals: string[] = [];
  const flags: Flags = {};
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.startsWith('--')) {
      const name = t.slice(2);
      if (valueFlags.includes(name)) {
        const value = tokens[++i];
        if (value === undefined) throw new Error(`Flag --${name} needs a value`);
        flags[name] = value;
      } else {
        flags[name] = true;
      }
    } else {
      positionals.push(t);
    }
  }
  return { positionals, flags };
}

function parsePatch(pairs: string[]): RulePatch {
  const patch: Record<string, unknown> = {};
  for (const pair of pairs) {
    const eq = pair.indexOf('=');
    if (eq <= 0) throw new Error(`Expected field=value, got: ${pair}`);
    patch[pair.slice(0, eq)] = pair.slice(eq + 1);
  }
  if (Object.keys(patch).length === 0) throw new Error('rule set needs at least one field=value');
  return patch as RulePatch;
}

function parseAction(value: string | true | undefined): HeaderAction {
  if (value === undefined) return 'set';
  if (value === 'set' || value === 'append' || value === 'remove') return value;
  throw new Error(`Invalid --action: ${String(value)} (expected set|append|remove)`);
}

function parseCookieTarget(value: string): 'request' | 'response' {
  if (value === 'request' || value === 'response') return value;
  throw new Error(`Invalid cookie target: ${value} (expected request|response)`);
}

function parseOnOff(value: string): boolean {
  if (value === 'on') return true;
  if (value === 'off') return false;
  throw new Error(`Expected on|off, got: ${value}`);
}

function parseIndex(value: string): number {
  return parseIntStrict(value, 'index');
}

function parseIntStrict(value: string, name: string): number {
  const n = Number(value);
  if (!Number.isInteger(n)) throw new Error(`Expected an integer for ${name}, got: ${value}`);
  return n;
}

function csv(value: string | true | undefined): string[] {
  return typeof value === 'string' && value.length > 0 ? value.split(',') : [];
}

/** Reads a required positional by index, throwing a clear error when absent. */
function req(args: string[], index: number, name: string): string {
  const value = args[index];
  if (value === undefined) throw new Error(`Missing argument: ${name}`);
  return value;
}

function need(value: string | undefined, name: string): string {
  if (value === undefined) throw new Error(`Missing argument: ${name}`);
  return value;
}
