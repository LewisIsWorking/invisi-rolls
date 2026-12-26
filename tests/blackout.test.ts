import { describe, expect, it } from 'vitest';

import {
  blackOut,
  blackoutKey,
  flattenRoll,
  hiddenPhrases,
  hiddenRolls,
  isBlackoutRecord,
  prune,
  publicSystemFlags,
  type Censored,
} from '../src/blackout.ts';

const die = (number: number, faces: number, results: number[]) => ({
  class: 'Die',
  number,
  faces,
  evaluated: true,
  results: results.map((result) => ({ result, active: true })),
});
const instance = (flavor: string | undefined, term: unknown, total: number, options = {}) => ({
  class: 'DamageInstance',
  options: { ...(flavor ? { flavor } : {}), ...options },
  dice: [],
  formula: 'x',
  terms: [term],
  total,
  evaluated: true,
});
const damage = (rolls: any[], terms: string[], options = {}) => ({
  class: 'DamageRoll',
  options: { rollerId: 'gm-1', showBreakdown: false, damage: { name: 'Wall of Fire' }, degreeOfSuccess: 2, ...options },
  dice: [],
  formula: `{${terms.join(',')}}`,
  terms: [{ class: 'InstancePool', options: {}, evaluated: true, terms, modifiers: [], rolls, results: [] }],
  total: rolls.reduce((sum, r) => sum + r.total, 0),
  evaluated: true,
});
/** The card from the request: 4d6 + 4 slashing rolled 16, plus 1d6 persistent bleed already rolled as a 5. */
const wall = () =>
  damage(
    [
      instance('slashing', { class: 'ArithmeticExpression', operator: '+', operands: [die(4, 6, [1, 2, 3, 6]), 4] }, 16),
      instance('persistent,bleed', die(1, 6, [5]), 0),
    ],
    ['(4d6 + 4)[slashing]', '1d6[persistent,bleed]'],
  );

describe('hiddenRolls', () => {
  it('is the rolls whose breakdown the system keeps from players, as strings or objects', () => {
    const open = { options: { showBreakdown: true } };
    expect(hiddenRolls([JSON.stringify(wall()), open, {}, wall()])).toEqual([0, 3]);
  });
});

describe('flattenRoll', () => {
  it('keeps what players are shown (totals, types, the persistent formula) and no dice', () => {
    const flat = flattenRoll(JSON.stringify(wall()));
    expect(flat['total']).toBe(16);
    expect(flat['formula']).toBe('{16[slashing],1d6[persistent,bleed]}');
    expect(flat['options']).toEqual({ showBreakdown: false, rollerId: 'gm-1' });
    const pool = flat['terms'][0];
    expect(pool.terms).toEqual(['16[slashing]', '1d6[persistent,bleed]']);
    expect(pool.rolls[0]).toMatchObject({ class: 'DamageInstance', options: { flavor: 'slashing' }, total: 16 });
    expect(pool.rolls[0].terms).toEqual([{ class: 'NumericTerm', options: { flavor: 'slashing' }, evaluated: true, number: 16 }]);
    const text = JSON.stringify(flat);
    expect(text).not.toContain('4d6');
    expect(text).not.toContain('Wall of Fire');
    expect(text).not.toContain('"result":5');
  });

  it('gives away nothing of a roll that is all persistent, which players see as ???', () => {
    const flat = flattenRoll(damage([instance('persistent,fire', die(2, 6, [3, 4]), 0)], ['2d6[persistent,fire]']));
    expect(flat['formula']).toBe('{0[persistent,fire]}');
    expect(JSON.stringify(flat)).not.toContain('2d6');
  });

  it('treats persistent damage being rolled now as the plain result it is, and copes with no type', () => {
    const now = instance('persistent,fire', die(1, 6, [4]), 4, { evaluatePersistent: true });
    const flat = flattenRoll(damage([now, instance(undefined, 3, 3)], ['1d6[persistent,fire]', '3']));
    expect(flat['formula']).toBe('{4[persistent,fire],3}');
    expect(flat['terms'][0].rolls[1].options).toEqual({});
  });

  it('falls back to the instance formula when the pool lists no terms', () => {
    const roll = wall();
    delete (roll.terms[0] as any).terms;
    expect(flattenRoll(roll)['terms'][0].terms).toEqual(['16[slashing]', 'x']);
  });

  it('turns a check into its total, without the natural d20 or the modifier', () => {
    const check = {
      class: 'CheckRoll',
      options: { showBreakdown: false, type: 'attack-roll', totalModifier: 19, identifier: 'x.longsword.melee' },
      formula: '1d20 + 19',
      terms: [die(1, 20, [11]), { class: 'OperatorTerm', operator: '+' }, { class: 'NumericTerm', number: 19 }],
      total: 30,
    };
    expect(flattenRoll(check)).toEqual({
      class: 'CheckRoll',
      options: { showBreakdown: false, type: 'attack-roll' },
      dice: [],
      formula: '30',
      terms: [{ class: 'NumericTerm', options: {}, evaluated: true, number: 30 }],
      total: 30,
      evaluated: true,
    });
  });

  it('never passes on a shape it does not know', () => {
    expect(flattenRoll({ class: 'DamageRoll', terms: [die(1, 6, [6])], total: 6 })).toMatchObject({ class: 'Roll', formula: '6' });
    expect(flattenRoll({ class: 'Roll', secret: 'x' })).toMatchObject({ formula: '0', total: 0 });
    const odd = flattenRoll(damage([{ class: 'DamageInstance', terms: [], total: 'x' }], ['a']));
    expect(odd['terms'][0].rolls[0].total).toBe(0);
  });
});

describe('publicSystemFlags', () => {
  const context = {
    type: 'damage-roll',
    sourceType: 'save',
    actor: 'a1',
    token: 't1',
    target: { actor: 'Actor.b' },
    outcome: 'criticalSuccess',
    options: ['item:slug:wall-of-fire', 'item:trait:fire', 'item:magical', 'self:condition:frightened', 7],
    dc: { value: 30 },
    notes: [{ text: 'secret' }],
  };

  it('is an allow list: enough to apply damage, nothing that names or counts anything', () => {
    const flags = { context, modifiers: [{ label: 'Paper Pusher' }], origin: { uuid: 'Actor.a.Item.b' } };
    expect(publicSystemFlags(flags, true)).toEqual({
      context: {
        type: 'damage-roll',
        sourceType: 'save',
        actor: 'a1',
        token: 't1',
        target: { actor: 'Actor.b' },
        domains: [],
        options: ['item:trait:fire', 'item:magical'],
        notes: [],
        traits: [],
        outcome: 'criticalSuccess',
      },
    });
  });

  it('drops the outcome of a check, which may be the hidden part', () => {
    expect(publicSystemFlags({ context: { type: 'attack-roll', outcome: 'failure' } }, true)['context']).toEqual({
      type: 'attack-roll', actor: null, token: null, target: null, domains: [], options: [], notes: [], traits: [], outcome: null,
    });
    expect(publicSystemFlags({ context: { type: 'damage-roll' } }, true)['context'].outcome).toBeNull();
  });

  it('keeps the item pointer on an item card, whose buttons need it, without its roll options', () => {
    const origin = { actor: 'Actor.a', uuid: 'Actor.a.Item.b', type: 'spell', castRank: 4, rollOptions: ['item:slug:x'] };
    expect(publicSystemFlags({ origin }, false)).toEqual({
      origin: { actor: 'Actor.a', uuid: 'Actor.a.Item.b', type: 'spell', castRank: 4 },
    });
  });
});

describe('hiddenPhrases and prune', () => {
  it('finds a hidden name as written and as a slug, and skips what would match by accident', () => {
    expect(hiddenPhrases(['(Wall of Fire)', ' ', '+4', 'AC', '1d20 + 19'])).toEqual(['wall of fire', 'wall-of-fire']);
  });

  it('removes only the strings that carry it, wherever they are', () => {
    const flags = {
      toolbelt: { targets: ['t1'], options: ['item:wall-of-fire', 'item:fire'], name: 'Wall of Fire', dc: 25, none: null },
      'wall-of-fire': 1,
    };
    expect(prune(flags, ['wall of fire', 'wall-of-fire'])).toEqual({
      toolbelt: { targets: ['t1'], options: ['item:fire'], dc: 25, none: null },
    });
  });
});

describe('blackOut', () => {
  const host = { id: 'pub-1', systemId: 'pf2e', flagScope: 'invisi-rolls', authorName: 'lewis' };
  const censored = (extra: Partial<Censored> = {}): Censored => ({
    flavor: '<span class="invisi-bar"></span>',
    content: '16',
    bars: ['<h4>Wall of Fire</h4>'],
    texts: ['Wall of Fire'],
    hideSender: false,
    ...extra,
  });
  const source = () => ({
    author: 'gm-1',
    timestamp: 5,
    title: 'Wall of Fire',
    speaker: { alias: 'Dr. Nutty', actor: 'a1' },
    flavor: '<h4>Wall of Fire</h4>',
    content: '16',
    rolls: [JSON.stringify(wall())],
    flags: {
      pf2e: { origin: { uuid: 'Actor.a.Item.b' }, context: { type: 'damage-roll', options: ['item:slug:wall-of-fire'] } },
      other: { label: 'Wall of Fire', keep: 1 },
      'invisi-rolls': { revealed: true },
    },
  });

  it('posts a message with none of the hidden data, and records all of it', () => {
    const cut = blackOut(source(), censored(), host)!;
    const sent = JSON.stringify(cut.message);
    for (const secret of ['Wall of Fire', 'wall-of-fire', '4d6', 'Item.b']) expect(sent).not.toContain(secret);
    expect(cut.message).toMatchObject({ _id: 'pub-1', content: '16', speaker: { alias: 'Dr. Nutty' } });
    expect(cut.message['flags'].other).toEqual({ keep: 1 });
    expect(cut.message['flags']['invisi-rolls']).toEqual({ revealed: true, blackout: true, hiddenRolls: [0] });
    expect(cut.record).toEqual({
      _id: 'pub-1',
      timestamp: 5,
      bars: ['<h4>Wall of Fire</h4>'],
      rolls: source().rolls,
      system: source().flags.pf2e,
      sender: null,
    });
    expect(isBlackoutRecord(cut.record)).toBe(true);
  });

  it('is null when nothing on the card is GM-only, so the reveal is a plain one', () => {
    const plain = { ...source(), rolls: undefined };
    expect(blackOut(plain, censored({ bars: [], texts: [] }), host)).toBeNull();
  });

  it('keeps a roll players may see, minus the options that name the item or the result', () => {
    const open = { class: 'CheckRoll', formula: '1d20 + 5', options: { showBreakdown: true, identifier: 'x', degreeOfSuccess: 1 } };
    const cut = blackOut({ rolls: [open] }, censored(), host)!;
    expect(JSON.parse(cut.message['rolls'][0])).toEqual({ class: 'CheckRoll', formula: '1d20 + 5', options: { showBreakdown: true } });
    expect(cut.record.rolls).toEqual([JSON.stringify(open)]);
    expect(cut.record.timestamp).toBe(0);
  });

  it('swaps a hidden sender for the author, and records the name for the GMs', () => {
    const cut = blackOut(source(), censored({ bars: [], texts: [], hideSender: true }), host)!;
    expect(cut.message['speaker']).toEqual({ alias: 'lewis', actor: 'a1' });
    expect(cut.record.sender).toBe('Dr. Nutty');
    expect(blackOut({}, censored({ hideSender: true }), host)!.record.sender).toBe('');
  });

  it('keeps its own mark when a system embeds the module and the two share a flag scope', () => {
    const cut = blackOut(source(), censored(), { ...host, flagScope: 'pf2e' })!;
    expect(cut.message['flags'].pf2e).toMatchObject({ blackout: true, context: { options: [] } });
  });
});

describe('isBlackoutRecord', () => {
  const good = { _id: 'a', timestamp: 1, bars: [], rolls: ['{}'], system: {}, sender: 'x' };

  it('refuses anything a tampered client could send in its place', () => {
    expect(isBlackoutRecord(good)).toBe(true);
    for (const bad of [
      null,
      [],
      { ...good, _id: 1 },
      { ...good, _id: '' },
      { ...good, timestamp: '1' },
      { ...good, bars: 'x' },
      { ...good, bars: [1] },
      { ...good, rolls: null },
      { ...good, system: [] },
      { ...good, sender: 1 },
    ]) {
      expect(isBlackoutRecord(bad)).toBe(false);
    }
  });

  it('is kept per world, apart from the Invisi cards', () => {
    expect(blackoutKey('w')).toBe('invisi-rolls.blackout.w');
  });
});
