# invisi-rolls

## 0.4.7

### Patch Changes

- [#34](https://github.com/LewisIsWorking/invisi-rolls/pull/34) [`19e8e24`](https://github.com/LewisIsWorking/invisi-rolls/commit/19e8e244bf189842675f8135b6195a2c48eaf848) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Failure-proof the daily Foundry check: the releases page fetch now times out after 30 s instead of hanging the workflow.

- [#43](https://github.com/LewisIsWorking/invisi-rolls/pull/43) [`880a05b`](https://github.com/LewisIsWorking/invisi-rolls/commit/880a05b79e212e75cc1c6d0d08c923c418b7a4d7) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - CI now fails a pull request that changes the module without adding a changeset.

- [#39](https://github.com/LewisIsWorking/invisi-rolls/pull/39) [`1b8cd55`](https://github.com/LewisIsWorking/invisi-rolls/commit/1b8cd55368b3c728088ee73f4ee572608173d419) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Add release-check guards: the live checks exit non-zero when any check fails or none ran, `npm run record:live-check` validates and records a green stack in docs/upstream.json, and tests pin the upstream-watch workflow, the verify order and the workflows' Node/install order.

- [#40](https://github.com/LewisIsWorking/invisi-rolls/pull/40) [`18b72c6`](https://github.com/LewisIsWorking/invisi-rolls/commit/18b72c6d4605938030c05e179adbc5c3b130a1e2) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Guard the package script surface, live-check script exit wiring, upstream baseline shape, live-check documentation, repo hygiene files and workflow timeouts, and print the Foundry/PF2e/SF2e stack each live check ran with the `record:live-check` command filled in, so release checks cannot drift unnoticed.

- [#42](https://github.com/LewisIsWorking/invisi-rolls/pull/42) [`2928ad3`](https://github.com/LewisIsWorking/invisi-rolls/commit/2928ad3a1d61c03095450f0380c19d5f038135ca) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - The upstream watch now exits with watch-failed status when foundryvtt.com or the releases API cannot be reached or times out, instead of reporting a live check as owed.

## 0.4.6

### Patch Changes

- [#29](https://github.com/LewisIsWorking/invisi-rolls/pull/29) [`6102622`](https://github.com/LewisIsWorking/invisi-rolls/commit/6102622b34964b726aa2521351c71bd665cba9c2) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Docs: add a roadmap with a Tracker, and point the embed example at the latest library tarball.

- Verified for Foundry 14.371.

## 0.4.5

### Patch Changes

- [#28](https://github.com/LewisIsWorking/invisi-rolls/pull/28) [`5dca405`](https://github.com/LewisIsWorking/invisi-rolls/commit/5dca40546ec50ee576d8f8760828b3cb81a7c3eb) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Make Reveal safe. The card is now removed only once the public message has actually been posted: if another module cancels the post, or it fails, the GM keeps the card and sees a warning instead of losing it. A second click while a reveal is on its way is ignored, and Reveal waits (up to 30 seconds) while Dice So Nice is still rolling the card, so modules that finish a card when its dice land are not cut off.

- [#26](https://github.com/LewisIsWorking/invisi-rolls/pull/26) [`6ee0b02`](https://github.com/LewisIsWorking/invisi-rolls/commit/6ee0b0271c22811b472cf1c18dc044f589244259) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Fix a hidden roll reaching every player through PF2e's spell variant buttons. Choosing a variant on a cast card (a save, for example) in Invisi mode rebuilt the card and wrote it into the existing chat message, which every player already had. That update is now stopped, and the rebuilt card goes to the GMs as an Invisi card instead. A normal chat message that carries the Invisi mark now shows the GM a warning, not the "no player can see this" badge.

## 0.4.4

### Patch Changes

- [#24](https://github.com/LewisIsWorking/invisi-rolls/pull/24) [`9815d62`](https://github.com/LewisIsWorking/invisi-rolls/commit/9815d62db940c1e7e66ea29b736d9ccaa141522e) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Clean the HTML of every Invisi card the way Foundry's server cleans ordinary chat. A card never reaches the server, so a tampered player client could otherwise run script on the GM's screen.

- [#24](https://github.com/LewisIsWorking/invisi-rolls/pull/24) [`9815d62`](https://github.com/LewisIsWorking/invisi-rolls/commit/9815d62db940c1e7e66ea29b736d9ccaa141522e) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Clear Chat Log works again while a GM holds Invisi cards. Foundry asked the server to delete the cards too, the server refused, and nothing was cleared.

## 0.4.3

### Patch Changes

- Verified for Foundry 14.370.

## 0.4.2

### Patch Changes

- [#20](https://github.com/LewisIsWorking/invisi-rolls/pull/20) [`e7add17`](https://github.com/LewisIsWorking/invisi-rolls/commit/e7add171145b6b160cc53dea642b3f7ba3cff700) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Verified for Foundry 14.369.

## 0.4.1

### Patch Changes

- [#16](https://github.com/LewisIsWorking/invisi-rolls/pull/16) [`60da850`](https://github.com/LewisIsWorking/invisi-rolls/commit/60da850b41b950bd4734f4635564a39dfa55b9a5) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Revealing a card now removes it from every GM's chat, not only the GM who clicked Reveal.

## 0.4.0

### Minor Changes

- [#14](https://github.com/LewisIsWorking/invisi-rolls/pull/14) [`1d5a105`](https://github.com/LewisIsWorking/invisi-rolls/commit/1d5a105a37ea83bc32d644196b25e45451dad7ca) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Invisi cards have a Reveal button for the GM: it posts the roll to everyone as a normal chat message and removes the hidden copy.

## 0.3.0

### Minor Changes

- [#11](https://github.com/LewisIsWorking/invisi-rolls/pull/11) [`5261dfd`](https://github.com/LewisIsWorking/invisi-rolls/commit/5261dfd5895421acdfe077b2962e577eac20622b) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - PF2e and SF2e secret checks (Recall Knowledge, Seek, Sense Motive and the like) are now Invisi-Rolls, so players' browsers never receive them. A world setting turns this off.

## 0.2.0

### Minor Changes

- [#9](https://github.com/LewisIsWorking/invisi-rolls/pull/9) [`b8f2ab5`](https://github.com/LewisIsWorking/invisi-rolls/commit/b8f2ab5a71d276b488c51851fd2391aab8789175) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - A game system can now ship Invisi-Rolls built in: each release attaches a library package (invisi-rolls.tgz) with embedInvisiRolls, which runs on the system's own socket and flag scope and stands aside if the standalone module is active.

### Patch Changes

- [#7](https://github.com/LewisIsWorking/invisi-rolls/pull/7) [`ea3264e`](https://github.com/LewisIsWorking/invisi-rolls/commit/ea3264e74481e2fa474d5c2eacfa95901e5057a6) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Verified on Foundry 14.368, and each release now publishes itself to foundryvtt.com.

## 0.1.3

### Patch Changes

- [#4](https://github.com/LewisIsWorking/invisi-rolls/pull/4) [`6f1e2fd`](https://github.com/LewisIsWorking/invisi-rolls/commit/6f1e2fdfeb32a2b8b4119b24897ed31e0a19a1bf) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Keep what other modules add to a message in their own preCreate hooks, such as PF2e Toolbelt's target rows on damage cards. Invisi-Rolls now takes the message only after every module has finished it.

## 0.1.2

### Patch Changes

- [#2](https://github.com/LewisIsWorking/invisi-rolls/pull/2) [`8863bde`](https://github.com/LewisIsWorking/invisi-rolls/commit/8863bde304968c8b70d17b27c2c212e100c79a90) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Fix the GM's own Invisi-Rolls from PF2e character and NPC sheets (strikes and other checks) failing with "An Invisi-Roll arrived but could not be shown". PF2e leaves a function in those messages' data, which the browser refused to copy.

## 0.1.1

### Patch Changes

- [`3d305bd`](https://github.com/LewisIsWorking/invisi-rolls/commit/3d305bd9f5160e76fabf3d96635c604d38889668) Thanks [@LewisIsWorking](https://github.com/LewisIsWorking)! - Dice So Nice no longer rolls an Invisi-Roll's dice twice on the GM's screen.
