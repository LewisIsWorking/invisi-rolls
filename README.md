# Invisi-Rolls

**The free, open-source module for rolls that are truly invisible to players.**

Foundry VTT v14. Works with any game system.

## The problem

Core Foundry's Blind, GM and Self rolls only hide a roll on screen. Players still get a "privately
rolled some dice" card, Dice So Nice still throws the dice across their screen, and the full result
is sitting in their browser. Any player can open the console and read it:

```js
game.messages.contents.at(-1).rolls[0].total
```

That is not a bug in those modes; it is how Foundry works. **The server sends every world document
to every connected client**, whatever its whisper list or ownership. We measured it: see
[docs/WHY.md](docs/WHY.md). Modules that remove the card from the chat log after it arrives (the old
`hide-gm-rolls`, and most forum snippets) fix the screen, but the data is still in the player's
browser.

## What Invisi-Rolls does

It adds an **Invisi-Roll** mode to the chat mode selector, next to Blind, GM and Self. A message made
in that mode **never becomes a chat document at all**:

1. The module cancels the message just before Foundry would create it.
2. It carries the message to the connected GMs over a socket with an explicit recipient list.
   Foundry's server delivers those to the named users only, so no player's browser receives a byte
   of it.
3. Each GM's browser holds it as a **GM-local chat message**: a real ChatMessage that exists in
   that GM's browser only. The card renders in the normal chat log, and with Dice So Nice the dice
   roll on that GM's screen only.

Because the GM-local message is a real ChatMessage, **system card buttons work**: PF2e's Apply
Damage, for example, finds the card's message and applies its damage to your selected token as
usual. If a button writes back to its card, the change stays in your browser too.

| | Core Blind roll | Invisi-Roll |
|---|---|---|
| Card in a player's chat log | "privately rolled some dice" | nothing |
| Dice So Nice on a player's screen | dice tumble | nothing |
| Result in a player's browser (console) | yes | **no** |
| Still there after the player reloads | yes | **no** |

Rolls in the core modes are untouched.

## Revealing a card

**Reveal** on an Invisi card posts it to everyone. Whatever is GM-only on your copy (the parts PF2e
shades grey, such as an NPC's modifiers, damage formula or DC, and what PF2e Workbench and PF2e
Toolbelt hide) is replaced by black bars. The result, damage types and traits stay visible.

- The hidden parts are **not in the message**, so players cannot dig them out of the console. The dice
  and modifiers are gone too: the public roll holds only its totals.
- You still have them: hover over a bar to read it. A screenshot of your own chat log is safe to share.
- They live in your browser, like the Invisi cards. Other GMs connected at the time get them too. In
  any other browser, a GM sees the plain black bars.
- **All** posts the card with nothing blacked out. It appears only when there is something to hide.

Apply Damage works on a revealed card. Yours uses the full original roll. A player's uses the totals by
damage type, so rarer cases such as precision immunity are best applied by the GM.

A spell card's save button keeps its DC in the message, because a player's browser needs it to roll.
And a player can still look through an NPC's sheet data in the console, as in any Foundry world: the
bars protect the card, not the actor.

## Player Invisi-Rolls

A player can roll in Invisi mode too, for checks the player should not know the result of. The
roll goes to the GMs only; the player gets a short "sent to the GM" notice and no card. **If no GM
is connected, the roll is refused** rather than falling back to something visible.

Honest limit: a player's roll is still evaluated in that player's browser, because that is where
Foundry rolls dice. Nothing is displayed or stored there, and no other player ever receives it, but
a determined player could intercept their own roll with a debugger. If that matters, roll it as
the GM.

## GM history

Nothing is stored in the world, because every player's browser downloads the world. Instead each
GM's browser keeps its own Invisi cards (the last 200 per world), and puts them back **in place in
the chat log** when you reload, buttons and all.

- Clear Chat Log clears them too.
- `/invisi clear` removes them from this browser only.

They do not follow you to another browser or device. With two GMs, each GM's browser keeps its own
copy, and a button one GM presses changes only that GM's copy.

## Limits

- Some systems create chat messages their own way. If a system builds a message without going
  through Foundry's message modes, it cannot be intercepted. Reports welcome.
- What a card button does to the WORLD is normal and visible: applying damage changes the target's
  hit points, which players with permission can see, exactly as with a blind roll.
- Foundry sockets carry no sender, so a tampered client could fake a card's author.
  Treat the author line as advisory, the way you would any player-supplied label.

## Install

Manifest URL:

```
https://github.com/LewisIsWorking/invisi-rolls/releases/latest/download/module.json
```

## Built into a game system

A system can ship Invisi-Rolls built in, so its players never install the module. Each release
attaches `invisi-rolls.tgz`, a library package; depend on it by URL:

```json
"invisi-rolls": "https://github.com/LewisIsWorking/invisi-rolls/releases/latest/download/invisi-rolls.tgz"
```

then start it from the system's `init` hook, and set `"socket": true` in its system.json:

```ts
import { embedInvisiRolls } from 'invisi-rolls';

Hooks.once('init', () => {
  embedInvisiRolls({ socket: `system.${game.system.id}`, flagScope: game.system.id });
});
```

The strings and styles come with it. If the standalone module is also active in a world, the
embedded copy does nothing, so a roll is never handled twice.

## Development

```sh
npm install
npm run verify       # prose guard, typecheck, unit tests at 100% coverage, module + library builds
npm run check:live   # the real proof, against a running Foundry: see docs/LIVE-CHECK.md
npm run check:upstream # has Foundry, PF2e or SF2e moved since the last live check (docs/upstream.json)?
npm run record:live-check # after a green C99/C98 run, validate and record the stack (see docs/LIVE-CHECK.md)
```

MIT licensed. Issues and pull requests welcome.
