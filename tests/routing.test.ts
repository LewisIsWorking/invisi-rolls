import { describe, expect, it } from 'vitest';

import {
  MODE,
  MODULE_ID,
  REVEAL_ROLLING_GRACE_MS,
  SOCKET,
  applyChanges,
  badgeFor,
  cleanHtmlFields,
  decideRoute,
  gmRecipients,
  isInvisi,
  isSecretCheck,
  revealSource,
  isPayload,
  makePayload,
  makeRevealPayload,
  revealCheck,
  revealPosted,
  standaloneActive,
  takeMarked,
  toWire,
  updateMarksInvisi,
} from '../src/routing.ts';

describe('isInvisi', () => {
  it('recognises the mode passed as messageMode', () => {
    expect(isInvisi({ messageMode: MODE }, {})).toBe(true);
  });

  it('recognises the legacy rollMode option', () => {
    expect(isInvisi({ rollMode: MODE }, {})).toBe(true);
  });

  it('recognises the flag our mode handler writes, with no option at all', () => {
    expect(isInvisi({}, { flags: { [MODULE_ID]: { invisi: true } } })).toBe(true);
  });

  it('leaves every core mode alone', () => {
    for (const mode of ['public', 'gm', 'blind', 'self', 'ic', 'blindroll', 'gmroll']) {
      expect(isInvisi({ messageMode: mode }, {})).toBe(false);
    }
  });

  it('is false with nothing to go on, and for a flag that is not exactly true', () => {
    expect(isInvisi(undefined, undefined)).toBe(false);
    expect(isInvisi({}, { flags: { [MODULE_ID]: { invisi: 'yes' } } })).toBe(false);
    expect(isInvisi({}, { flags: { other: { invisi: true } } })).toBe(false);
  });

  it('reads the flag under the scope of the host, when a system embeds it', () => {
    // Embedded in a system, the flag lives under the system's id: Foundry rejects a scope that is not
    // the system or an active module, and the standalone module is not installed.
    expect(isInvisi({}, { flags: { coo: { invisi: true } } }, 'coo')).toBe(true);
    expect(isInvisi({}, { flags: { [MODULE_ID]: { invisi: true } } }, 'coo')).toBe(false);
  });
});

describe('standaloneActive', () => {
  const modules = (active: boolean) => ({ get: (id: string) => (id === MODULE_ID ? { active } : undefined) });

  it('is true only when the standalone module is installed AND active', () => {
    expect(standaloneActive(modules(true))).toBe(true);
    expect(standaloneActive(modules(false))).toBe(false);
    expect(standaloneActive({ get: () => undefined })).toBe(false);
    expect(standaloneActive(undefined)).toBe(false);
  });
});

describe('gmRecipients', () => {
  const users = [
    { id: 'gm1', isGM: true, active: true },
    { id: 'gm2', isGM: true, active: false },
    { id: 'gm3', isGM: true, active: true },
    { id: 'p1', isGM: false, active: true },
  ];

  it('is the connected GMs only: never a player, never an offline GM', () => {
    expect(gmRecipients(users, 'p1')).toEqual(['gm1', 'gm3']);
  });

  it('leaves out the sender, who already has the roll', () => {
    expect(gmRecipients(users, 'gm1')).toEqual(['gm3']);
  });
});

describe('decideRoute', () => {
  it('shows a GM roll locally and forwards it to the other GMs', () => {
    expect(decideRoute(true, ['gm3'])).toEqual({ kind: 'gm', forwardTo: ['gm3'] });
    expect(decideRoute(true, [])).toEqual({ kind: 'gm', forwardTo: [] });
  });

  it('sends a player roll to the GMs only', () => {
    expect(decideRoute(false, ['gm1'])).toEqual({ kind: 'player', sendTo: ['gm1'] });
  });

  it('REFUSES a player roll with no GM connected rather than falling back to anything visible', () => {
    expect(decideRoute(false, [])).toEqual({ kind: 'refuse' });
  });
});

describe('payload', () => {
  it('round-trips through isPayload', () => {
    expect(isPayload(makePayload({ content: 'x' }))).toBe(true);
  });

  it('rejects anything that is not a version 1 roll payload', () => {
    for (const bad of [null, 'roll', {}, { v: 2, type: 'roll', message: {} }, { v: 1, type: 'x', message: {} }, { v: 1, type: 'roll', message: null }]) {
      expect(isPayload(bad)).toBe(false);
    }
  });

  it('round-trips a reveal through isPayload', () => {
    expect(isPayload(makeRevealPayload('abc123'))).toEqual(true);
    expect(makeRevealPayload('abc123')).toEqual({ v: 1, type: 'reveal', id: 'abc123' });
  });

  it('rejects a reveal without a usable id', () => {
    for (const bad of [{ v: 1, type: 'reveal' }, { v: 1, type: 'reveal', id: '' }, { v: 1, type: 'reveal', id: 7 }, { v: 2, type: 'reveal', id: 'a' }]) {
      expect(isPayload(bad)).toBe(false);
    }
  });

  it('travels on the module socket channel Foundry relays for socket-enabled modules', () => {
    expect(SOCKET).toBe('module.invisi-rolls');
  });
});

describe('toWire', () => {
  // A PF2e strike's message data holds a predicate function; structuredClone threw DataCloneError on it.
  const strike = {
    flavor: 'Strike',
    flags: { pf2e: { context: { test: (x: number) => x > 1, options: ['a', 'b'] } } },
    rolls: ['{"formula":"1d20+9"}'],
  };

  it('turns a message holding a function into data structuredClone accepts', () => {
    expect(() => structuredClone(strike)).toThrow();
    expect(() => structuredClone(toWire(strike))).not.toThrow();
  });

  it('drops only what a socket would drop and keeps the rest', () => {
    expect(toWire(strike)).toEqual({
      flavor: 'Strike',
      flags: { pf2e: { context: { options: ['a', 'b'] } } },
      rolls: ['{"formula":"1d20+9"}'],
    });
  });
});

describe('takeMarked', () => {
  it('removes the marked items from the SAME array and returns them in order', () => {
    const batch = ['a', 'INVISI-1', 'b', 'INVISI-2', 'INVISI-3'];
    const sent = batch;
    expect(takeMarked(batch, (x) => x.startsWith('INVISI'))).toEqual(['INVISI-1', 'INVISI-2', 'INVISI-3']);
    expect(sent).toEqual(['a', 'b']);
  });

  it('can empty the batch, which tells Foundry to send nothing', () => {
    const batch = ['INVISI'];
    takeMarked(batch, () => true);
    expect(batch).toHaveLength(0);
  });

  it('leaves an unmarked batch alone', () => {
    const batch = [1, 2, 3];
    expect(takeMarked(batch, () => false)).toEqual([]);
    expect(batch).toEqual([1, 2, 3]);
  });
});

describe('isSecretCheck', () => {
  it('is true when the system marks the check context secret', () => {
    expect(isSecretCheck({ flags: { pf2e: { context: { secret: true } } } }, 'pf2e')).toBe(true);
  });

  it('is true when the roll options carry the secret trait', () => {
    expect(isSecretCheck({ flags: { sf2e: { context: { options: ['action:seek', 'secret'] } } } }, 'sf2e')).toBe(true);
  });

  it('is false for an ordinary check', () => {
    expect(isSecretCheck({ flags: { pf2e: { context: { secret: false, options: ['action:strike'] } } } }, 'pf2e')).toBe(false);
  });

  it('only reads the given system scope', () => {
    expect(isSecretCheck({ flags: { pf2e: { context: { secret: true } } } }, 'dnd5e')).toBe(false);
  });

  it('is false without flags or context', () => {
    expect(isSecretCheck(undefined, 'pf2e')).toBe(false);
    expect(isSecretCheck({}, 'pf2e')).toBe(false);
    expect(isSecretCheck({ flags: { pf2e: {} } }, 'pf2e')).toBe(false);
  });
});

describe('revealSource', () => {
  const card = {
    _id: 'abc123',
    flavor: 'Seek',
    rolls: ['{"total":17}'],
    whisper: ['gm1', 'gm2'],
    blind: true,
    flags: { [MODULE_ID]: { invisi: true }, pf2e: { context: { secret: true } } },
  };

  it('makes a public message: no id, no whisper list, not blind', () => {
    const out = revealSource(card, MODULE_ID);
    expect(out['_id']).toBeUndefined();
    expect(out['whisper']).toEqual([]);
    expect(out['blind']).toBe(false);
  });

  it('swaps the Invisi mark for a revealed mark, so it is not taken again', () => {
    const out = revealSource(card, MODULE_ID);
    expect(out['flags'][MODULE_ID]).toEqual({ revealed: true });
  });

  it('keeps the rolls, flavor and system flags', () => {
    const out = revealSource(card, MODULE_ID);
    expect(out['rolls']).toEqual(card.rolls);
    expect(out['flavor']).toBe('Seek');
    expect(out['flags'].pf2e).toEqual({ context: { secret: true } });
  });

  it('copes with a card that has no flags at all', () => {
    const out = revealSource({ _id: 'x', content: 'hi' }, MODULE_ID);
    expect(out).toEqual({ content: 'hi', whisper: [], blind: false });
  });

  it('leaves the flags of other modules alone when ours are missing', () => {
    const out = revealSource({ flags: { other: { a: 1 } } }, MODULE_ID);
    expect(out['flags']).toEqual({ other: { a: 1 } });
  });

  it('leaves the card it was given untouched', () => {
    revealSource(card, MODULE_ID);
    expect(card._id).toBe('abc123');
    expect(card.flags[MODULE_ID]).toEqual({ invisi: true });
  });
});

describe('cleanHtmlFields', () => {
  const clean = (html: string) => html.replace(/<img[^>]*>/g, '');

  it('cleans both HTML fields', () => {
    const data = { content: 'a<img onerror="x">', flavor: '<img onerror="y">b' };
    cleanHtmlFields(data, clean);
    expect(data).toEqual({ content: 'a', flavor: 'b' });
  });

  it('leaves every other field alone', () => {
    const data = { speaker: { alias: '<img>' }, content: 'a' };
    cleanHtmlFields(data, clean);
    expect(data.speaker.alias).toBe('<img>');
  });

  it('skips a field that is missing, null or empty', () => {
    const data: Record<string, unknown> = { content: null, flavor: '' };
    cleanHtmlFields(data, () => 'changed');
    expect(data).toEqual({ content: null, flavor: '' });
    const none: Record<string, unknown> = {};
    cleanHtmlFields(none, () => 'changed');
    expect(none).toEqual({});
  });

  it('empties a field that is not a string, so it cannot be stringified into HTML later', () => {
    const data: Record<string, unknown> = { content: ['<img onerror="x">'] };
    cleanHtmlFields(data, clean);
    expect(data['content']).toBe('');
  });
});

describe('updateMarksInvisi', () => {
  // PF2e's spell variant buttons rebuild a card with Item#toMessage({ create: false }), which applies
  // the GM's current message mode, then UPDATE the existing world message with the result. In Invisi
  // mode that wrote the Invisi mark into a message every player already had.
  const variantUpdate = {
    _id: null,
    author: 'gm1',
    content: '<div>Shadow Blast (Reflex)</div>',
    whisper: [],
    blind: true,
    flags: { pf2e: { origin: { variant: { overlays: ['abc'] } } }, [MODULE_ID]: { invisi: true } },
  };

  it('spots the mark in a nested update, the shape PF2e sends', () => {
    expect(updateMarksInvisi(variantUpdate)).toBe(true);
  });

  it('spots the mark written with dotted keys, the way setFlag and many update calls write it', () => {
    expect(updateMarksInvisi({ [`flags.${MODULE_ID}.invisi`]: true })).toBe(true);
    expect(updateMarksInvisi({ [`flags.${MODULE_ID}`]: { invisi: true } })).toBe(true);
    expect(updateMarksInvisi({ flags: { [`${MODULE_ID}.invisi`]: true } })).toBe(true);
  });

  it('reads the host flag scope, when a system embeds Invisi-Rolls', () => {
    expect(updateMarksInvisi({ flags: { coo: { invisi: true } } }, 'coo')).toBe(true);
    expect(updateMarksInvisi({ flags: { [MODULE_ID]: { invisi: true } } }, 'coo')).toBe(false);
  });

  it('leaves ordinary updates alone: other modules, our reveal mark, a mark that is not exactly true', () => {
    expect(updateMarksInvisi({ flags: { 'pf2e-toolbelt': { targetHelper: { targets: ['a'] } } } })).toBe(false);
    expect(updateMarksInvisi({ flags: { [MODULE_ID]: { revealed: true } } })).toBe(false);
    expect(updateMarksInvisi({ [`flags.${MODULE_ID}.invisi`]: false })).toBe(false);
    expect(updateMarksInvisi({ [`flags.${MODULE_ID}`]: null })).toBe(false);
    expect(updateMarksInvisi({ content: 'x' })).toBe(false);
    expect(updateMarksInvisi(undefined)).toBe(false);
  });
});

describe('applyChanges', () => {
  const world = {
    _id: 'world1',
    author: 'player1',
    content: '<div>Shadow Blast</div>',
    whisper: [],
    blind: false,
    flags: {
      pf2e: { origin: { variant: { overlays: [] } }, casting: { id: 'entry' } },
      'pf2e-toolbelt': { targetHelper: { targets: ['t1', 't2', 't3'] } },
    },
  };

  it('is the message the update would have made, keeping everything the update left out', () => {
    const out = applyChanges(world, {
      author: 'gm1',
      content: '<div>Shadow Blast (Reflex)</div>',
      blind: true,
      flags: { pf2e: { origin: { variant: { overlays: ['abc'] } } }, [MODULE_ID]: { invisi: true } },
    });
    expect(out['author']).toBe('gm1');
    expect(out['content']).toBe('<div>Shadow Blast (Reflex)</div>');
    expect(out['blind']).toBe(true);
    expect(out['flags'].pf2e).toEqual({ origin: { variant: { overlays: ['abc'] } }, casting: { id: 'entry' } });
    expect(out['flags']['pf2e-toolbelt']).toEqual({ targetHelper: { targets: ['t1', 't2', 't3'] } });
    expect(out['flags'][MODULE_ID]).toEqual({ invisi: true });
  });

  it('replaces arrays rather than merging them, as Foundry does', () => {
    const out = applyChanges(world, { flags: { 'pf2e-toolbelt': { targetHelper: { targets: ['t9'] } } } });
    expect(out['flags']['pf2e-toolbelt'].targetHelper.targets).toEqual(['t9']);
  });

  it('expands dotted keys and honours Foundry deletion keys', () => {
    const out = applyChanges(world, {
      'flags.pf2e.casting.id': 'other',
      'flags.pf2e-toolbelt': { '-=targetHelper': null },
    });
    expect(out['flags'].pf2e.casting).toEqual({ id: 'other' });
    expect(out['flags']['pf2e-toolbelt']).toEqual({});
  });

  it('honours Foundry replacement keys, and merges a path written both ways', () => {
    const out = applyChanges(world, {
      flags: { pf2e: { '==origin': { item: 'x' } } },
      'flags.pf2e-toolbelt': { targetHelper: { save: 'reflex' } },
      'flags.pf2e-toolbelt.targetHelper': { options: [] },
    });
    expect(out['flags'].pf2e).toEqual({ origin: { item: 'x' }, casting: { id: 'entry' } });
    expect(out['flags']['pf2e-toolbelt'].targetHelper).toEqual({ targets: ['t1', 't2', 't3'], save: 'reflex', options: [] });
  });

  it('puts an object where the message had none', () => {
    const out = applyChanges({ content: 'x' }, { flags: { pf2e: { a: 1 } } });
    expect(out['flags']).toEqual({ pf2e: { a: 1 } });
  });

  it('drops the id, so the card can never be mistaken for the world message', () => {
    expect(applyChanges(world, { _id: 'world1' })['_id']).toBeUndefined();
  });

  it('changes neither the message nor the update it was given', () => {
    const changes = { flags: { pf2e: { casting: { id: 'x' } } } };
    applyChanges(world, changes);
    expect(world.flags.pf2e.casting).toEqual({ id: 'entry' });
    expect(world._id).toBe('world1');
    expect(changes).toEqual({ flags: { pf2e: { casting: { id: 'x' } } } });
  });
});

describe('badgeFor', () => {
  it('promises secrecy only for a card held in this browser', () => {
    expect(badgeFor(true, true)).toBe('hidden');
  });

  it('WARNS when a world message carries the Invisi mark: every player has that one', () => {
    expect(badgeFor(true, false)).toBe('leaked');
  });

  it('shows nothing on an ordinary message', () => {
    expect(badgeFor(false, false)).toBe('none');
    expect(badgeFor(false, true)).toBe('none');
  });
});

describe('revealCheck', () => {
  const ready = { isGM: true, local: true, busy: false, rolling: false, ageMs: 5_000 };

  it('reveals a card this GM holds, once its dice have landed', () => {
    expect(revealCheck(ready)).toBe('ok');
  });

  it('never reveals for a player, or a card that is not held in this browser', () => {
    expect(revealCheck({ ...ready, isGM: false })).toBe('not-allowed');
    expect(revealCheck({ ...ready, local: false })).toBe('not-allowed');
  });

  it('ignores a second click while the first reveal is still on its way', () => {
    expect(revealCheck({ ...ready, busy: true })).toBe('busy');
  });

  it('waits while Dice So Nice is still rolling the card, when modules are still finishing it', () => {
    expect(revealCheck({ ...ready, rolling: true, ageMs: 1_000 })).toBe('rolling');
    expect(revealCheck({ ...ready, rolling: true, ageMs: REVEAL_ROLLING_GRACE_MS - 1 })).toBe('rolling');
  });

  it('stops waiting on dice that never finish, so a card can always be revealed in the end', () => {
    expect(revealCheck({ ...ready, rolling: true, ageMs: REVEAL_ROLLING_GRACE_MS })).toBe('ok');
  });
});

describe('revealPosted', () => {
  it('is true only when the server gave back the public message', () => {
    expect(revealPosted({ id: 'abc' })).toBe(true);
  });

  it('is false when a module cancelled the create, so the GM keeps the card', () => {
    expect(revealPosted(undefined)).toBe(false);
    expect(revealPosted(null)).toBe(false);
    expect(revealPosted(false)).toBe(false);
    expect(revealPosted({})).toBe(false);
    expect(revealPosted({ id: '' })).toBe(false);
  });
});

describe('a reveal payload with a blackout', () => {
  const blackout = { _id: 'pub', timestamp: 1, bars: [], rolls: [], system: {}, sender: null };

  it('carries the record to the other GMs, and is refused when the record is malformed', () => {
    expect(isPayload(makeRevealPayload('a', blackout))).toBe(true);
    expect(makeRevealPayload('a')).toEqual({ v: 1, type: 'reveal', id: 'a' });
    expect(isPayload({ v: 1, type: 'reveal', id: 'a', blackout: { _id: 'pub' } })).toBe(false);
  });
});
