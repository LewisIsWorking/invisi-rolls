/**
 * Blacked out reveals inside Foundry: the GMs' records in browser storage, and the drawing of a
 * blacked out card on every client.
 *
 * On a GM's client the original rolls and system flags are put back on the message INSTANCE, never on
 * its source. PF2e then draws the real formula and its Apply Damage button uses the real roll, while
 * anything written back to the server is still compared with the blacked out source.
 */
import { drawBlackout } from './blackout-dom.ts';
import { blackoutKey, isBlackoutRecord, type BlackoutRecord } from './blackout.ts';
import { clearHistory, readHistory, removeHistory, upsertHistory } from './history.ts';
import { storage } from './local-message.ts';
import { MODULE_ID } from './routing.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- Foundry ships no types; this file is the boundary. */
declare const game: any;
declare const CONFIG: any;
declare const foundry: any;

const key = (): string => blackoutKey(game.world.id);

export function saveBlackout(record: BlackoutRecord): void {
  upsertHistory(storage(), key(), record);
}

export function dropBlackout(id: string): void {
  removeHistory(storage(), key(), id);
}

export function clearBlackouts(): void {
  clearHistory(storage(), key());
}

function findBlackout(id: string): BlackoutRecord | undefined {
  if (!game.user.isGM) return undefined;
  return readHistory(storage(), key())
    .filter(isBlackoutRecord)
    .find((record) => record._id === id);
}

function putBack(message: any, record: BlackoutRecord): void {
  const system = game.system.id;
  message.rolls = record.rolls.map((roll) => foundry.dice.Roll.fromJSON(roll));
  message.flags[system] = { ...message.flags[system], ...foundry.utils.deepClone(record.system) };
}

/** Wrap the message class's drawing. Call in `setup`, before the chat log first renders. */
export function installBlackout(flagScope: string, label: () => string): void {
  const prototype = CONFIG.ChatMessage.documentClass.prototype;
  const original = prototype.renderHTML;
  prototype.renderHTML = async function (this: any, ...args: unknown[]): Promise<HTMLElement> {
    const flags = this._source.flags?.[flagScope];
    if (flags?.blackout !== true) return original.apply(this, args);
    let record = findBlackout(this.id);
    if (record) {
      try {
        putBack(this, record);
      } catch (err) {
        console.warn(`${MODULE_ID} | could not restore a blacked out card; showing it as players see it`, err);
        this.reset();
        record = undefined;
      }
    }
    const html: HTMLElement = await original.apply(this, args);
    const hidden = Array.isArray(flags.hiddenRolls) ? flags.hiddenRolls : [];
    drawBlackout(html, hidden, record, foundry.utils.cleanHTML, label());
    return html;
  };
}
