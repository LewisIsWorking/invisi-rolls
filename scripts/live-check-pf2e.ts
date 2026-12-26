/**
 * Do a system's card buttons work on an Invisi card? PF2e's "Apply damage" is the test: it looks the
 * card's message up with game.messages.get, reads its DamageRoll and applies it to the controlled
 * token. The button is CLICKED, not called, because the likeliest failure (the button not finding
 * its message) only shows up through the real DOM path.
 *
 * Needs a running Foundry v14 world on the pf2e system at FOUNDRY_URL, with this module installed.
 * See docs/LIVE-CHECK.md. Creates a scene, an NPC and a token: never point it at a real game.
 */
import { chromium, type Browser, type Page } from 'playwright';
import { summarizeLiveCheck, type LiveCheckResult } from '../src/live-check-result.ts';
import { stackReport } from '../src/live-check-record.ts';

const URL = process.env['FOUNDRY_URL'] ?? 'http://localhost:30077';
const PASSWORD = process.env['FOUNDRY_PASSWORD'] ?? '';
// A real world usually has its own "Gamemaster" already; name the test GM account instead.
const GM = process.env['FOUNDRY_GM'] ?? 'Gamemaster';
// Players too, for a world that already has users called Player or Other.
const PLAYER = process.env['FOUNDRY_PLAYER'] ?? 'Player';
const SLOW = { timeout: 600_000, polling: 1000 };
const SECRET = /MARK_PF2E_INVISI/;

interface Client {
  page: Page;
  frames: string[];
}

/**
 * Signs in and waits for the world. The join form can redraw while it is being filled, when someone
 * else connects, and that empties the user picker: an empty pick is tried again. Any other refusal
 * fails at once with Foundry's own message, rather than after the long wait.
 */
async function signIn(page: Page, name: string): Promise<void> {
  const refused = 'must select a user|invalid password|does not exist';
  const picker = page.locator('select[name=userId]');
  for (let attempt = 1; ; attempt++) {
    if (await picker.count()) await picker.selectOption({ label: name });
    else await page.fill('input[name=username]', name);
    // A server reachable from the internet needs passwords; the throwaway one does not.
    if (PASSWORD) await page.fill('input[name=password]', PASSWORD);
    await page.click('button[name=join]', { noWaitAfter: true });
    await page.waitForFunction(
      (re) => (globalThis as any).game?.ready === true || new RegExp(re, 'i').test(document.querySelector('#notifications')?.textContent ?? ''),
      refused,
      SLOW,
    );
    if (await page.evaluate(() => (globalThis as any).game?.ready === true)) return;
    const said = await page.evaluate(() => String(document.querySelector('#notifications')?.textContent ?? ''));
    if (!/must select a user/i.test(said) || attempt === 3) {
      throw new Error(`Foundry refused the sign-in for ${name}: ${said.trim().slice(0, 200)} (check FOUNDRY_PASSWORD, and that only one user has that name)`);
    }
    await page.evaluate(() => document.querySelectorAll('#notifications li').forEach((n) => n.remove()));
  }
}

async function join(browser: Browser, name: string, canvas: boolean): Promise<Client> {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  if (!canvas) {
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('core.noCanvas', 'true');
      } catch {
        /* ignore */
      }
    });
  }
  ctx.setDefaultTimeout(600_000);
  const page = await ctx.newPage();
  const frames: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(`[${name} ${m.type()}] ${m.text().slice(0, 300)}`);
  });
  page.on('pageerror', (e) => console.log(`[${name} page error] ${String(e).slice(0, 300)}`));
  page.on('websocket', (ws) => ws.on('framereceived', (f) => frames.push(String(f.payload))));
  // A query string: the COO server sends a bare /join to its own portal; Foundry ignores the query.
  await page.goto(`${URL}/join?live-check`, { waitUntil: 'domcontentloaded', timeout: 600_000 });
  // Foundry 14.369 lists the users in a dropdown; earlier builds had a name box.
  await page.waitForSelector('select[name=userId], input[name=username]', { timeout: 300_000 });
  await signIn(page, name);
  await ready(page);
  return { page, frames };
}

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => (globalThis as any).game?.ready === true, null, SLOW);
  await page.evaluate((pw) => ((globalThis as any).__pw = pw), PASSWORD);
}

const results: LiveCheckResult[] = [];
const check = (name: string, ok: boolean, detail = '') => {
  results.push([name, ok]);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

/** Stage a scene with one NPC token, controlled by the GM. Returns the actor id. */
const stage = (page: Page) =>
  page.evaluate(async () => {
    const g = globalThis as any;
    let scene = g.game.scenes.getName('Invisi Test');
    if (!scene) scene = await g.Scene.create({ name: 'Invisi Test', width: 1000, height: 1000 });
    if (!scene.active) await scene.activate();
    let actor = g.game.actors.getName('Invisi Dummy');
    if (!actor) actor = await g.Actor.create({ name: 'Invisi Dummy', type: 'npc' });
    await actor.update({ 'system.attributes.hp.max': 100, 'system.attributes.hp.value': 100 });
    if (!scene.tokens.some((t: any) => t.actorId === actor.id)) {
      const td = await actor.getTokenDocument({ x: 200, y: 200 });
      await scene.createEmbeddedDocuments('Token', [td.toObject()]);
    }
    return actor.id as string;
  });

const control = (page: Page, actorId: string) =>
  page.waitForFunction(
    (id) => {
      const g = globalThis as any;
      const token = g.canvas?.tokens?.placeables?.find((t: any) => t.actor?.id === id);
      if (!token) return false;
      token.control({ releaseOthers: true });
      if (g.canvas.tokens.controlled.length !== 1) return false;
      // Selection made: stop rendering. Software WebGL on a GPU-less host starves the whole browser.
      g.canvas.app.ticker.stop();
      return true;
    },
    actorId,
    SLOW,
  );

/**
 * HP of the TOKEN's actor. An NPC token is unlinked by default, so damage lands on the token's own
 * copy, and the world actor's HP never moves: reading that made a working button look broken.
 */
const hp = (page: Page, actorId: string) =>
  page.evaluate((id) => {
    const g = globalThis as any;
    const token = g.game.scenes.active.tokens.find((t: any) => t.actorId === id);
    return token.actor.system.attributes.hp.value as number;
  }, actorId);

/** HP once it reaches `expected`, or whatever it is after 90 s. A fixed wait failed on a busy VM. */
async function hpBecomes(page: Page, actorId: string, expected: number): Promise<number> {
  const deadline = Date.now() + 90_000;
  let value = await hp(page, actorId);
  while (value !== expected && Date.now() < deadline) {
    await page.waitForTimeout(1000);
    value = await hp(page, actorId);
  }
  return value;
}

/** Click the Apply Damage button on the newest Invisi card. */
async function clickApply(page: Page, cardSelector = '#chat li.chat-message.invisi-roll'): Promise<boolean> {
  const card = page.locator(cardSelector).last();
  const button = card.locator('button[data-action="applyDamage"][data-multiplier="1"]');
  if ((await button.count()) === 0) return false;
  // A real click event through PF2e's own listener. Playwright's pointer click refuses: the chat
  // log's scroll container reports the button as outside the viewport.
  await button.first().evaluate((b) => (b as HTMLElement).click());
  return true;
}

const browser = await chromium.launch();
try {
  const gm = await join(browser, GM, true);
  console.log(stackReport(await gm.page.evaluate(() => {
    const g = (globalThis as any).game;
    return { foundry: g?.version, system: g?.system?.id, systemVersion: g?.system?.version };
  })));
  const needsReload = await gm.page.evaluate(async (player) => {
    const g = (globalThis as any).game;
    if (!g.users.getName(player)) await (globalThis as any).User.create({ name: player, role: 1, password: (globalThis as any).__pw });
    const config = g.settings.get('core', 'moduleConfiguration');
    if (config['invisi-rolls']) return false;
    await g.settings.set('core', 'moduleConfiguration', { ...config, 'invisi-rolls': true });
    return true;
  }, PLAYER);
  if (needsReload) {
    await gm.page.reload({ waitUntil: 'domcontentloaded' });
    await ready(gm.page);
  }
  // Starfinder 2e shares PF2e's damage cards and Apply Damage button, so the same check covers it.
  check('system is pf2e or sf2e and module is active', await gm.page.evaluate(() => {
    const g = (globalThis as any).game;
    return ['pf2e', 'sf2e'].includes(g.system.id) && g.modules.get('invisi-rolls')?.active === true;
  }));

  const actorId = await stage(gm.page);
  await control(gm.page, actorId);
  const player = await join(browser, PLAYER, false);

  // CONTROL: the same click on an ordinary public damage card. If this fails too, the fault is the
  // test setup (selection, canvas), not the module, and the Invisi results below mean nothing.
  // Full HP first: damage stays on the token between runs, and at 0 HP a working button looks broken.
  await gm.page.evaluate(async (id) => {
    const g = globalThis as any;
    const token = g.game.scenes.active.tokens.find((t: any) => t.actorId === id);
    await token.actor.update({ 'system.attributes.hp.value': token.actor.system.attributes.hp.max });
  }, actorId);
  const before = await hp(gm.page, actorId);
  await gm.page.evaluate(async () => {
    const g = globalThis as any;
    const DamageRoll = g.CONFIG.Dice.rolls.find((r: any) => r.name === 'DamageRoll');
    await new DamageRoll('3[fire]').toMessage({ flavor: 'CONTROL_PUBLIC' }, { messageMode: 'public' });
  });
  await gm.page.waitForTimeout(5000);
  console.log('controlled tokens:', await gm.page.evaluate(() => (globalThis as any).game.user.getActiveTokens().map((t: any) => t.name)));
  check('control: Apply Damage button on a public card', await clickApply(gm.page, '#chat li.chat-message:not(.invisi-roll)'));
  const controlHp = await hpBecomes(gm.page, actorId, before - 3);
  check('control: public Apply Damage took 3 HP', controlHp === before - 3, `${before} -> ${controlHp}`);

  const start = await hp(gm.page, actorId);
  await gm.page.evaluate(async () => {
    const g = globalThis as any;
    const DamageRoll = g.CONFIG.Dice.rolls.find((r: any) => r.name === 'DamageRoll');
    await new DamageRoll('7[fire]').toMessage({ flavor: 'MARK_PF2E_INVISI' }, { messageMode: 'invisi' });
  });
  await gm.page.waitForTimeout(5000);

  const local = await gm.page.evaluate(() => {
    const g = globalThis as any;
    const m = g.game.messages.contents.find((x: any) => String(x.flavor).includes('MARK_PF2E_INVISI'));
    return m ? { local: g.game.modules.get('invisi-rolls').api.isLocal(m), cls: m.constructor.name, rolls: m.rolls.length } : null;
  });
  check('the Invisi card is a GM-local PF2e message with its roll', !!local?.local && local.rolls === 1, JSON.stringify(local));

  check('Apply Damage button exists on the Invisi card', await clickApply(gm.page));
  const afterFirst = await hpBecomes(gm.page, actorId, start - 7);
  check('Apply Damage took 7 HP off the token', afterFirst === start - 7, `${start} -> ${afterFirst}`);

  // A card button writing back to its message: must stay local and survive a reload.
  await gm.page.evaluate(async () => {
    const g = globalThis as any;
    const m = g.game.messages.contents.find((x: any) => String(x.flavor).includes('MARK_PF2E_INVISI'));
    await m.setFlag('invisi-rolls', 'probe', 'kept');
  });

  await gm.page.reload({ waitUntil: 'domcontentloaded' });
  await ready(gm.page);
  await control(gm.page, actorId);
  await gm.page.waitForTimeout(3000);
  check('after a GM reload the card is back, with the flag a button wrote', await gm.page.evaluate(() => {
    const g = globalThis as any;
    const m = g.game.messages.contents.find((x: any) => String(x.flavor).includes('MARK_PF2E_INVISI'));
    return m?.getFlag('invisi-rolls', 'probe') === 'kept';
  }));
  check('Apply Damage still works after the reload', await clickApply(gm.page));
  const afterSecond = await hpBecomes(gm.page, actorId, afterFirst - 7);
  check('second Apply Damage took another 7 HP', afterSecond === afterFirst - 7, `${afterFirst} -> ${afterSecond}`);

  // A blacked out Reveal: the card's name and formula are GM-only, so the player's browser must get the
  // card and its total, and never those. The GM's Apply Damage must still use the real roll.
  const framesBeforeReveal = player.frames.length;
  const revealedId = await gm.page.evaluate(async () => {
    const g = globalThis as any;
    const DamageRoll = g.CONFIG.Dice.rolls.find((r: any) => r.name === 'DamageRoll');
    const roll = await new DamageRoll('(1d1 + 8)[fire]', {}, { showBreakdown: false }).evaluate();
    const seen = new Set(g.game.messages.contents.map((m: any) => m.id));
    await roll.toMessage(
      { flavor: '<h4 class="action"><span data-visibility="gm">MARK_BLACKOUT</span></h4>' },
      { messageMode: 'invisi' },
    );
    const api = g.game.modules.get('invisi-rolls').api;
    for (let i = 0; i < 40; i++) {
      const m = g.game.messages.contents.find((x: any) => !seen.has(x.id));
      if (m && api.isLocal(m)) {
        await api.reveal(m);
        return g.game.messages.contents.find((x: any) => x._source.flags['invisi-rolls']?.blackout)?.id ?? null;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    return null;
  });
  await gm.page.waitForTimeout(5000);
  const revealFrames = player.frames.slice(framesBeforeReveal);
  check('the player received the blacked out card', !!revealedId && revealFrames.some((f) => f.includes(revealedId)));
  check('no frame to the player holds the hidden name or formula', !revealFrames.some((f) => /MARK_BLACKOUT|1d1/.test(f)));
  const drawn = (page: Page) =>
    page.evaluate((id) => {
      const card = document.querySelector(`#chat [data-message-id="${id}"]`);
      return { text: card?.textContent ?? '', total: card?.querySelector('.dice-total')?.textContent?.trim() ?? '' };
    }, revealedId);
  const playerCard = await drawn(player.page);
  check('the player sees the total and no hidden text', playerCard.total.startsWith('9') && !/MARK_BLACKOUT|1d1/.test(playerCard.text), JSON.stringify(playerCard));
  const gmCard = await drawn(gm.page);
  check('the GM card still holds the hidden name and formula', /MARK_BLACKOUT/.test(gmCard.text) && /1d1/.test(gmCard.text), JSON.stringify(gmCard));
  check('Apply Damage button exists on the blacked out card', await clickApply(gm.page, '#chat li.chat-message.invisi-blackout'));
  const afterReveal = await hpBecomes(gm.page, actorId, afterSecond - 9);
  check('Apply Damage on the blacked out card took 9 HP', afterReveal === afterSecond - 9, `${afterSecond} -> ${afterReveal}`);

  // A secret check (the secret trait, as Recall Knowledge or Seek carry) with the setting at its
  // default: PF2e would send it as a core GM roll that reaches the player; it must be Invisi instead.
  const framesBefore = player.frames.length;
  const secretCheck = await gm.page.evaluate(async (id) => {
    const g = globalThis as any;
    const token = g.game.scenes.active.tokens.find((t: any) => t.actorId === id);
    const seen = new Set(g.game.messages.contents.map((m: any) => m.id));
    await token.actor.perception.roll({ extraRollOptions: ['secret'], skipDialog: true });
    for (let i = 0; i < 40; i++) {
      const m = g.game.messages.contents.find((x: any) => !seen.has(x.id));
      if (m) {
        return { local: g.game.modules.get('invisi-rolls').api.isLocal(m), secret: m.flags[g.game.system.id]?.context?.secret === true || !!m.flags[g.game.system.id]?.context?.options?.includes('secret') };
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    return null;
  }, actorId);
  check('a secret check becomes a GM-local Invisi card', !!secretCheck?.local && !!secretCheck?.secret, JSON.stringify(secretCheck));
  await gm.page.waitForTimeout(5000);
  const secretFrames = player.frames.slice(framesBefore).filter((f) => f.includes('"secret":true'));
  check('player received no frame of the secret check', secretFrames.length === 0, `${secretFrames.length} frames`);

  check('player received no frame with the Invisi card', !player.frames.some((f) => SECRET.test(f)));
  check('player holds no Invisi document', !(await player.page.evaluate(() =>
    JSON.stringify((globalThis as any).game.messages.contents.map((m: any) => m.toObject())),
  )).match(SECRET));
} finally {
  await browser.close();
}

const summary = summarizeLiveCheck(results);
console.log(`\n${summary.passed}/${summary.total} passed`);
process.exitCode = summary.exitCode;
