/**
 * The only test that can prove the module's promise: a real Foundry, a GM and two players in real
 * browsers, and EVERY websocket frame each player receives recorded. A roll is invisible only if
 * its marker appears in none of those frames, live or after a reload.
 *
 * Needs a running Foundry v14 world at FOUNDRY_URL (default http://localhost:30077) with this module
 * installed and Gamemaster/Player/Other users without passwords (the script creates the players and
 * enables the module if needed). See docs/LIVE-CHECK.md for a throwaway setup.
 *
 * INVISI_EMBEDDED=1 checks the LIBRARY instead: the world's system embeds Invisi-Rolls (src/index.ts)
 * and exposes its api as `game.system.api.invisiRolls`, and the module must be OFF. Same promise, same
 * checks, on the system's own socket and flag scope.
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
const OTHER = process.env['FOUNDRY_OTHER'] ?? 'Other';
// A second GM, to prove a Reveal clears every GM's copy, not only the clicker's.
const GM2 = process.env['FOUNDRY_GM2'] ?? 'Gamemaster (2)';
const SLOW = { timeout: 300_000, polling: 1000 };
const EMBEDDED = process.env['INVISI_EMBEDDED'] === '1';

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

async function join(browser: Browser, name: string): Promise<Client> {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  // No GPU here: a drawn scene through software WebGL starves the page for minutes.
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('core.noCanvas', 'true');
    } catch {
      /* ignore */
    }
  });
  // Where the api lives depends on who runs Invisi-Rolls: the module, or the system embedding it.
  // An init script, so it survives the reloads below.
  await ctx.addInitScript((embedded) => {
    const g = globalThis as any;
    g.__invisiApi = () => (embedded ? g.game.system.api?.invisiRolls : g.game.modules.get('invisi-rolls')?.api);
  }, EMBEDDED);
  ctx.setDefaultTimeout(600_000);
  const page = await ctx.newPage();
  const frames: string[] = [];
  page.on('websocket', (ws) => ws.on('framereceived', (f) => frames.push(String(f.payload))));
  // A query string: the COO server sends a bare /join to its own portal; Foundry ignores the query.
  await page.goto(`${URL}/join?live-check`, { waitUntil: 'domcontentloaded', timeout: 300_000 });
  // Foundry 14.369 lists the users in a dropdown; earlier builds had a name box.
  await page.waitForSelector('select[name=userId], input[name=username]', { timeout: 300_000 });
  await signIn(page, name);
  await page.evaluate((pw) => ((globalThis as any).__pw = pw), PASSWORD);
  return { page, frames };
}

const ready = (c: Client) => c.page.waitForFunction(() => (globalThis as any).game?.ready === true, null, SLOW);

/** Matches only the Invisi markers, never module names or descriptions that also say Invisi. */
const SECRET = /MARK_(GM|PLAYER|SELECTOR)_INVISI|MARK_LATE_HOOK/;
const leaks = (text: string) => SECRET.test(text);

const results: LiveCheckResult[] = [];
const check = (name: string, ok: boolean, detail = '') => {
  results.push([name, ok]);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const browser = await chromium.launch();
try {
  const gm = await join(browser, GM);
  console.log(stackReport(await gm.page.evaluate(() => {
    const g = (globalThis as any).game;
    return { foundry: g?.version, system: g?.system?.id, systemVersion: g?.system?.version };
  })));
  const needsReload = await gm.page.evaluate(async ([embedded, gm2, player, other]) => {
    const g = (globalThis as any).game;
    for (const [name, role] of [[player, 1], [other, 1], [gm2, 4]] as const) {
      if (!g.users.getName(name)) await (globalThis as any).User.create({ name, role, password: (globalThis as any).__pw });
    }
    const config = g.settings.get('core', 'moduleConfiguration');
    // Embedded, the module must be OFF: with it on, the system's copy stands aside by design.
    if (!!config['invisi-rolls'] === !embedded) return false;
    await g.settings.set('core', 'moduleConfiguration', { ...config, 'invisi-rolls': !embedded });
    return true;
  }, [EMBEDDED, GM2, PLAYER, OTHER] as const);
  if (needsReload) {
    await gm.page.reload({ waitUntil: 'domcontentloaded' });
    await ready(gm);
  }
  if (EMBEDDED) {
    check('module is off, and the system runs the embedded copy', await gm.page.evaluate(
      () => (globalThis as any).game.modules.get('invisi-rolls')?.active !== true && !!(globalThis as any).__invisiApi(),
    ));
  } else {
    check('module is active', await gm.page.evaluate(() => (globalThis as any).game.modules.get('invisi-rolls')?.active === true));
  }
  check('mode is registered', await gm.page.evaluate(() => 'invisi' in (globalThis as any).CONFIG.ChatMessage.modes));

  const player = await join(browser, PLAYER);
  const other = await join(browser, OTHER);
  const gm2 = await join(browser, GM2);
  const settle = () => gm.page.waitForTimeout(3000);
  const roll = (c: Client, formula: string, flavor: string, mode?: string) =>
    c.page.evaluate(
      ([f, fl, m]) => new (globalThis as any).Roll(f).toMessage({ flavor: fl }, m ? { messageMode: m } : {}),
      [formula, flavor, mode] as const,
    );
  const gmLog = () => gm.page.evaluate(() => document.querySelector('#chat')?.textContent ?? '');
  const docs = (c: Client) =>
    c.page.evaluate(() => JSON.stringify((globalThis as any).game.messages.contents.map((m: any) => m.toObject())));

  // Control: a public roll DOES reach players, so a missing marker below means hidden, not unrecorded.
  await roll(gm, '1d1+8000', 'MARK_PUBLIC');
  await settle();
  check('control: public roll reaches the player', player.frames.some((f) => f.includes('MARK_PUBLIC')));

  // 1. GM rolls in Invisi mode.
  await roll(gm, '1d1+8100', 'MARK_GM_INVISI', 'invisi');
  // 2. A player rolls in Invisi mode.
  await roll(player, '1d1+8200', 'MARK_PLAYER_INVISI', 'invisi');
  // 3. The mode picked in the chat selector, with no option passed (how most systems roll).
  await gm.page.evaluate(() => (globalThis as any).game.settings.set('core', 'messageMode', 'invisi'));
  await roll(gm, '1d1+8300', 'MARK_SELECTOR_INVISI');
  await gm.page.evaluate(() => (globalThis as any).game.settings.set('core', 'messageMode', 'public'));
  // Wait for all three rather than a fixed time: on a busy machine the player's socket hop is slow.
  await gm.page
    .waitForFunction(
      () => ['MARK_GM_INVISI', 'MARK_PLAYER_INVISI', 'MARK_SELECTOR_INVISI'].every((m) => document.querySelector('#chat')?.textContent?.includes(m)),
      null,
      { timeout: 120_000, polling: 1000 },
    )
    .catch(() => undefined);
  await settle();

  // 4. Another module finishing the message in a LATER preCreate hook, registered just before the
  // roll, the way PF2e Toolbelt adds its target rows when Damage is clicked. Its flag must survive.
  const lateFlag = await gm.page.evaluate(async () => {
    const g = globalThis as any;
    g.Hooks.once('preCreateChatMessage', (m: any) => {
      m.updateSource({ flags: { 'late-module': { targets: ['MARK_TARGET'] } } });
    });
    await new g.Roll('1d1+8400').toMessage({ flavor: 'MARK_LATE_HOOK' }, { messageMode: 'invisi' });
    for (let i = 0; i < 30; i++) {
      const m = g.game.messages.contents.find((x: any) => x.flavor === 'MARK_LATE_HOOK');
      if (m) return { local: g.__invisiApi().isLocal(m), flag: m.flags['late-module']?.targets };
      await new Promise((r) => setTimeout(r, 500));
    }
    return null;
  });
  check("a later module's preCreate flag is kept on the Invisi card", !!lateFlag?.local && lateFlag.flag?.[0] === 'MARK_TARGET', JSON.stringify(lateFlag));

  const log = await gmLog();
  check('GM sees their own Invisi-Roll', log.includes('MARK_GM_INVISI'));
  check("GM sees the player's Invisi-Roll", log.includes('MARK_PLAYER_INVISI'));
  check('GM sees a selector-mode Invisi-Roll', log.includes('MARK_SELECTOR_INVISI'));
  // The badge needs the flag read under the right scope AND the strings loaded: embedded, the host's
  // manifest lists no lang file, so this is what proves they came with the library.
  check("GM's Invisi cards carry the badge, in words", log.includes('no player can see this'));
  // The GM holds each Invisi message as a GM-LOCAL document (so card buttons work). None may be a
  // server document: those are the ones every client receives.
  const gmHeld = await gm.page.evaluate((source) => {
    const g = globalThis as any;
    const re = new RegExp(source);
    const api = g.__invisiApi();
    const matching = g.game.messages.contents.filter((m: any) => re.test(JSON.stringify(m.toObject())));
    return { count: matching.length, allLocal: matching.every((m: any) => api.isLocal(m)) };
  }, SECRET.source);
  check('GM holds all four, every one GM-local, none on the server', gmHeld.count === 4 && gmHeld.allLocal, JSON.stringify(gmHeld));

  for (const [label, c] of [[PLAYER, player], [OTHER, other]] as const) {
    check(`${label} received no Invisi frame`, !c.frames.some(leaks));
    check(`${label} holds no Invisi document`, !leaks(await docs(c)));
  }

  other.frames.length = 0;
  await other.page.reload({ waitUntil: 'domcontentloaded' });
  await ready(other);
  check('Other still has nothing after a reload', !other.frames.some(leaks) && !leaks(await docs(other)));

  check('history recorded all three on the GM browser', await gm.page.evaluate(
    () => (globalThis as any).__invisiApi().history().length >= 3,
  ));

  // Reveal: the GM posts an Invisi card to everyone. Before the click the player has nothing of it;
  // after, the player holds it as an ordinary message and no GM keeps a local copy. The marker is new
  // each run: revealed cards are public, so an earlier run's stay in the world's chat.
  const REVEAL = `MARK_REVEAL_${Date.now()}`;
  /** Each copy of the card this client holds: true for a GM-local one, false for a public one. */
  const copies = (c: Client) =>
    c.page.evaluate((marker) => {
      const g = globalThis as any;
      const api = g.__invisiApi();
      return g.game.messages.contents.filter((m: any) => m.flavor === marker).map((m: any) => api.isLocal(m)) as boolean[];
    }, REVEAL);
  /** Wait until this client holds exactly one copy of the card, of the wanted kind. */
  const settleTo = (c: Client, local: boolean) =>
    c.page
      .waitForFunction(
        ([marker, wantLocal]) => {
          const g = globalThis as any;
          const api = g.__invisiApi();
          const held = g.game.messages.contents.filter((m: any) => m.flavor === marker);
          return held.length === 1 && api.isLocal(held[0]) === wantLocal;
        },
        [REVEAL, local] as const,
        { timeout: 120_000, polling: 1000 },
      )
      .catch(() => undefined);
  await roll(gm, '1d1+8500', REVEAL, 'invisi');
  await Promise.all([settleTo(gm, true), settleTo(gm2, true)]);
  await settle();
  check('player has nothing of a card before it is revealed', !player.frames.some((f) => f.includes(REVEAL)));
  const before = await copies(gm2);
  check('the second GM holds a local copy before the Reveal', before.length === 1 && before[0] === true, JSON.stringify(before));
  const clicked = await gm.page.evaluate((marker) => {
    const card = [...document.querySelectorAll('.chat-message.invisi-roll')].find((c) => c.textContent?.includes(marker));
    const button = card?.querySelector('.invisi-roll-reveal') as HTMLElement | null;
    button?.click();
    return !!button;
  }, REVEAL);
  check('the Invisi card has a Reveal button', clicked);
  // The second GM got the card by socket forward; the Reveal must take that copy away too.
  await Promise.all([settleTo(player, false), settleTo(gm, false), settleTo(gm2, false)]);
  const seen = await copies(player);
  check('after Reveal the player has the roll', seen.length === 1, JSON.stringify(seen));
  const first = await copies(gm);
  check('after Reveal the GM holds one public copy and no local one', first.length === 1 && first[0] === false, JSON.stringify(first));
  const second = await copies(gm2);
  check('after Reveal the second GM also holds one public copy and no local one', second.length === 1 && second[0] === false, JSON.stringify(second));

  // A tampered client can put anything in the socket payload, and that payload never meets the server
  // that cleans every other message's HTML. Both HTML fields carry a trap that fires if it is rendered.
  const HOSTILE = `MARK_HOSTILE_${Date.now()}`;
  const [gmId, channel] = await gm.page.evaluate((embedded) => {
    const g = (globalThis as any).game;
    return [g.user.id as string, embedded ? `system.${g.system.id}` : 'module.invisi-rolls'];
  }, EMBEDDED);
  await player.page.evaluate(([marker, id, ch]) => {
    const g = globalThis as any;
    const trap = (field: string) => `<img src="x" onerror="globalThis.__invisiHostile='${field}'">`;
    const message = { _id: g.foundry.utils.randomID(), author: g.game.user.id, timestamp: Date.now(), flavor: trap('flavor'), content: `${marker}${trap('content')}` };
    g.game.socket.emit(ch, { v: 1, type: 'roll', message }, { recipients: [id] });
  }, [HOSTILE, gmId, channel] as const);
  await gm.page
    .waitForFunction((marker) => document.querySelector('#chat')?.textContent?.includes(marker), HOSTILE, { timeout: 120_000, polling: 1000 })
    .catch(() => undefined);
  await settle();
  check('a card sent straight over the socket still shows, as text', (await gmLog()).includes(HOSTILE));
  const fired = await gm.page.evaluate(() => (globalThis as any).__invisiHostile ?? null);
  check('HTML in a card sent straight over the socket does not run on the GM', fired === null, String(fired));

  // Clear Chat Log. This deletes the world's chat, so only point this script at a test world.
  const flush = (): Promise<string> =>
    gm.page.evaluate(() =>
      (globalThis as any).ChatMessage.implementation.deleteDocuments([], { deleteAll: true }).then(
        () => 'ok',
        (err: Error) => err.message,
      ),
    );
  const held = (c: Client) =>
    c.page.evaluate(() => {
      const g = globalThis as any;
      const api = g.__invisiApi();
      return { local: g.game.messages.contents.filter((m: any) => api.isLocal(m)).length, shown: document.querySelectorAll('#chat .invisi-roll').length };
    });
  const empty = (h: { local: number; shown: number }) => h.local === 0 && h.shown === 0;
  await roll(gm, '1d1+8600', 'MARK_CLEAR_PUBLIC');
  await roll(gm, '1d1+8601', 'MARK_CLEAR_WITH_PUBLIC', 'invisi');
  await settle();
  const withPublic = await flush();
  await settle();
  const afterPublic = [await held(gm), await held(gm2)] as const;
  check('Clear Chat Log clears every GM\'s Invisi cards', withPublic === 'ok' && empty(afterPublic[0]) && empty(afterPublic[1]), `${withPublic} ${JSON.stringify(afterPublic)}`);
  check('Clear Chat Log clears the stored cards', await gm.page.evaluate(() => (globalThis as any).__invisiApi().history().length === 0));

  // The log now holds no world messages, so nothing on the server can be deleted.
  await roll(gm, '1d1+8602', 'MARK_CLEAR_ALONE', 'invisi');
  await settle();
  const alone = await flush();
  await settle();
  const afterAlone = [await held(gm), await held(gm2)] as const;
  check('Clear Chat Log clears every GM\'s Invisi cards when no other message exists', alone === 'ok' && empty(afterAlone[0]) && empty(afterAlone[1]), `${alone} ${JSON.stringify(afterAlone)}`);
  check('Clear Chat Log clears the stored cards when no other message exists', await gm.page.evaluate(() => (globalThis as any).__invisiApi().history().length === 0));
} finally {
  await browser.close();
}

const summary = summarizeLiveCheck(results);
console.log(`\n${summary.passed}/${summary.total} passed`);
process.exitCode = summary.exitCode;
