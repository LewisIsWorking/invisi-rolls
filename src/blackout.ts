/**
 * Pure rules for revealing a card with its GM-only parts blacked out. No Foundry globals and no DOM.
 *
 * Covering text on screen hides nothing: the server sends the whole document to every client
 * (docs/WHY.md). So the public message is built WITHOUT the hidden data, and what was taken out is a
 * record kept in the GMs' browsers only, for the GM to read on hover.
 */
import type { StoredMessage } from './history.ts';
import { toWire } from './routing.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- message data is untyped JSON. */
type Data = Record<string, any>;

/** What was taken out of one public message. `_id` is the PUBLIC message's id. */
export interface BlackoutRecord extends StoredMessage {
  /** The hidden pieces of HTML; the message's bar number N stands for bars[N]. */
  bars: string[];
  /** The original rolls, as JSON strings. */
  rolls: string[];
  /** The original flags of the game system. */
  system: Data;
  /** The sender's real name when players may not see it. */
  sender: string | null;
}

export function blackoutKey(worldId: string): string {
  return `invisi-rolls.blackout.${worldId}`;
}

/** A record can arrive over a socket, which any client can write to, so its shape is checked. */
export function isBlackoutRecord(value: unknown): value is BlackoutRecord {
  if (!isObject(value)) return false;
  const strings = (list: unknown): boolean => Array.isArray(list) && list.every((s) => typeof s === 'string');
  return (
    typeof value['_id'] === 'string' &&
    value['_id'] !== '' &&
    typeof value['timestamp'] === 'number' &&
    strings(value['bars']) &&
    strings(value['rolls']) &&
    isObject(value['system']) &&
    (value['sender'] === null || typeof value['sender'] === 'string')
  );
}

function isObject(value: unknown): value is Data {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseRoll(roll: unknown): Data {
  return (typeof roll === 'string' ? JSON.parse(roll) : toWire(roll)) as Data;
}

/** PF2e and SF2e mark a roll whose formula, dice and modifiers are GM-only with `showBreakdown: false`. */
export function hiddenRolls(rolls: unknown[]): number[] {
  return rolls.flatMap((roll, i) => (parseRoll(roll)['options']?.showBreakdown === false ? [i] : []));
}

const number = (value: number, flavor?: string): Data => ({
  class: 'NumericTerm',
  options: flavor ? { flavor } : {},
  evaluated: true,
  number: value,
});

/** Drop every die result. A persistent damage formula is public, but its dice are already rolled. */
function withoutResults(value: any): any {
  if (Array.isArray(value)) return value.map(withoutResults);
  if (!isObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === 'results' ? [] : withoutResults(v)]));
}

/**
 * One damage type of a PF2e damage roll, holding only what players are shown: its total and type.
 * Persistent damage has no total yet, so players are shown its formula instead, unless the whole roll
 * is persistent, when they are shown nothing.
 */
function flattenInstance(instance: Data, term: string, showPersistent: boolean): { term: string; roll: Data } {
  const flavor = String(instance['options']?.flavor ?? '');
  const tag = flavor ? `[${flavor}]` : '';
  const base = { class: instance['class'], options: flavor ? { flavor } : {}, dice: [], evaluated: true };
  const persistent = /\b(persistent|bleed)\b/.test(flavor) && instance['options']?.evaluatePersistent !== true;
  if (persistent && showPersistent) {
    return { term, roll: { ...base, formula: term, terms: withoutResults(instance['terms']), total: 0 } };
  }
  const total = persistent ? 0 : Number(instance['total']) || 0;
  const formula = `${total}${tag}`;
  return { term: formula, roll: { ...base, formula, terms: [number(total, flavor)], total } };
}

/**
 * The same roll holding only its result. A damage roll keeps the total of each damage type, which
 * players are shown anyway, so its Apply Damage buttons still respect resistances and weaknesses.
 * Anything not recognised becomes a plain number: unknown data is never passed on.
 */
export function flattenRoll(source: unknown): Data {
  const roll = parseRoll(source);
  const from = roll['options'] ?? {};
  const options: Data = { showBreakdown: false };
  for (const key of ['rollerId', 'splashOnly', 'increasedFrom', 'type']) {
    if (from[key] !== undefined) options[key] = from[key];
  }
  const total = Number(roll['total']) || 0;
  const pool = roll['terms']?.[0];
  if (Array.isArray(pool?.rolls) && pool.rolls.length > 0) {
    const allPersistent = pool.rolls.every((r: Data) => /\b(persistent|bleed)\b/.test(String(r['options']?.flavor)));
    const parts = pool.rolls.map((r: Data, i: number) => flattenInstance(r, String(pool.terms?.[i] ?? r['formula']), !allPersistent));
    return {
      class: roll['class'],
      options,
      dice: [],
      formula: `{${parts.map((p: any) => p.term).join(',')}}`,
      terms: [
        {
          class: pool.class,
          options: {},
          evaluated: true,
          terms: parts.map((p: any) => p.term),
          modifiers: [],
          rolls: parts.map((p: any) => p.roll),
          results: parts.map((p: any) => ({ result: p.roll.total, active: true })),
        },
      ],
      total,
      evaluated: true,
    };
  }
  // A DamageRoll must hold a pool, so an old one without it can only survive as a core Roll.
  const cls = roll['class'] === 'DamageRoll' ? 'Roll' : roll['class'];
  return { class: cls, options, dice: [], formula: String(total), terms: [number(total)], total, evaluated: true };
}

/** A roll whose breakdown players may see: only the options naming things they may not are dropped. */
function trimRoll(source: unknown): Data {
  const roll = parseRoll(source);
  const options = { ...roll['options'] };
  for (const key of ['damage', 'result', 'identifier', 'degreeOfSuccess']) delete options[key];
  return { ...roll, options };
}

/** The roll options worth sending: facts about the item that decide resistances, and nothing by name. */
const PUBLIC_OPTION = /^(damaging-effect|area-damage|area-effect|item:(magical|type:[\w-]+|trait:[\w-]+))$/;

/**
 * The system flags a blacked out message may carry. An allow list: PF2e's context names the item, the
 * DC, the outcome, every modifier and every condition on the attacker.
 */
export function publicSystemFlags(flags: Data, hasRolls: boolean): Data {
  const out: Data = {};
  const context = flags['context'];
  if (isObject(context)) {
    out['context'] = {
      type: context['type'],
      ...(context['sourceType'] === undefined ? {} : { sourceType: context['sourceType'] }),
      actor: context['actor'] ?? null,
      token: context['token'] ?? null,
      target: context['target'] ?? null,
      domains: [],
      options: (Array.isArray(context['options']) ? context['options'] : []).filter(
        (o: unknown) => typeof o === 'string' && PUBLIC_OPTION.test(o),
      ),
      notes: [],
      traits: [],
      // A damage card names its outcome in the header; a check's may be the very thing hidden.
      outcome: context['type'] === 'damage-roll' ? (context['outcome'] ?? null) : null,
    };
  }
  // An item card's buttons (a spell's save, say) find their item through this pointer.
  const origin = flags['origin'];
  if (!hasRolls && isObject(origin)) {
    out['origin'] = { actor: origin['actor'], uuid: origin['uuid'], type: origin['type'], castRank: origin['castRank'] };
  }
  return out;
}

const slug = (text: string): string => text.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

/** The hidden texts as they could turn up elsewhere: as written and as a slug, lower case. */
export function hiddenPhrases(texts: string[]): string[] {
  const phrases = new Set<string>();
  for (const text of texts) {
    const bare = text.toLowerCase().replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    // Too short, or only numbers: it would match by accident and break unrelated data.
    if (bare.length < 4 || !/\p{L}{3}/u.test(bare)) continue;
    phrases.add(bare);
    phrases.add(slug(bare));
  }
  return [...phrases];
}

/** Remove every string that contains a hidden phrase, and nothing else, from another module's flags. */
export function prune(value: any, phrases: string[]): any {
  const leaks = (v: unknown): boolean =>
    typeof v === 'string' && phrases.some((phrase) => v.toLowerCase().includes(phrase));
  if (Array.isArray(value)) return value.filter((v) => !leaks(v)).map((v) => prune(v, phrases));
  if (!isObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([k, v]) => !leaks(k) && !leaks(v))
      .map(([k, v]) => [k, prune(v, phrases)]),
  );
}

/** What the GM's own card showed as GM-only, read off the screen by src/blackout-dom.ts. */
export interface Censored {
  flavor: string;
  content: string;
  bars: string[];
  /** Every piece of hidden text, for finding copies of it elsewhere in the message. */
  texts: string[];
  /** The sender's name is GM-only: show players the author instead. */
  hideSender: boolean;
}

/**
 * Split a revealed card into the public message and the GMs' record of what it leaves out. `source` is
 * already cleaned for posting (revealSource). Null when nothing on the card is GM-only: a plain reveal.
 */
export function blackOut(
  source: Data,
  censored: Censored,
  host: { id: string; systemId: string; flagScope: string; authorName: string },
): { message: Data; record: BlackoutRecord } | null {
  const rolls: unknown[] = Array.isArray(source['rolls']) ? source['rolls'] : [];
  const hidden = hiddenRolls(rolls);
  if (censored.bars.length === 0 && hidden.length === 0 && !censored.hideSender) return null;

  const { [host.systemId]: system = {}, ...others } = toWire(source['flags'] ?? {}) as Data;
  const message: Data = {
    ...toWire(source),
    _id: host.id,
    flavor: censored.flavor,
    content: censored.content,
    rolls: rolls.map((roll, i) => JSON.stringify(hidden.includes(i) ? flattenRoll(roll) : trimRoll(roll))),
    flags: prune(others, hiddenPhrases(censored.texts)),
  };
  delete message['title'];
  message['flags'][host.systemId] = publicSystemFlags(system, rolls.length > 0);
  message['flags'][host.flagScope] = {
    ...message['flags'][host.flagScope],
    revealed: true,
    blackout: true,
    hiddenRolls: hidden,
  };
  const alias = source['speaker']?.alias;
  if (censored.hideSender) message['speaker'] = { ...message['speaker'], alias: host.authorName };

  return {
    message,
    record: {
      _id: host.id,
      timestamp: Number(source['timestamp']) || 0,
      bars: censored.bars,
      rolls: rolls.map((roll) => (typeof roll === 'string' ? roll : JSON.stringify(roll))),
      system,
      sender: censored.hideSender ? String(alias ?? '') : null,
    },
  };
}
