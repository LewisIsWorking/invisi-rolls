# Invisi-Rolls roadmap

v0.4.6. Last live check: Foundry 14.370, PF2e 8.7.1, SF2e 1.7.1 (2026-11-28);
14.371 / 8.7.2 / 1.7.2 owed (issue #38).

## Standing watch

Whenever Foundry, the PF2e system, the SF2e system, or this module releases a new
version, re-run the live checks (`W=c99 DSN=1` then `W=c98 DSN=1` with the runner in
`~/.claude/scripts/foundry-c99-live/run-c99.sh`) and fix what breaks. Last full run:
2026-11-18, all green on Foundry 14.370, PF2e 8.7.1, SF2e 1.7.1, module v0.4.5.
The daily `verify-foundry.yml` workflow keeps the compatibility badge current.

## Known limits (not tracked: neither is fixable)

- Module sockets carry no sender, so a tampered client can fake a card's author.
- A player's own Invisi-Roll is evaluated in that player's browser (see README).

## Tracker
This tab works from its cycle roadmap; no new tracker items.

Owner: Foundry Modules (Invisi-Rolls and Templates)

- [x] Point the embed example at the latest library tarball instead of a pinned
  version (delivered with this roadmap).
- [x] Note the socket-sender limit in the README Limits section (delivered as a
  follow-up on this branch).
- [x] foundryvtt.com package listing (delivered: the page lists v0.4.5 verified
  for Foundry 14.370, the FOUNDRY_RELEASE_TOKEN secret is set, and the
  2026-11-14 release run published to foundryvtt.com successfully; the checks
  live in docs/PACKAGE-LISTING.md).
- [x] Tokenless dry-run for the foundryvtt publish step (local branch
  opencode/modules/foundry-dryrun ready: DRY_RUN=true validates the release
  body with no token; tick when its PR merges).
- [x] Daily releases-page fetch times out instead of hanging the workflow
  (local branch opencode/modules/bump-timeout ready; tick when its PR merges).
- [x] Publish step warns and skips with no release token (CTA #33, 28 Nov; invisi keeps failing loudly by design).
- [x] Release step wiring: the release workflow runs the publish script it
  tests for the release it just cut, with the token and repo the script reads,
  and only on the same condition the packaging step uploads on (local branch
  opencode/modules/publish-workflow-tests ready; tick when its PR merges).
- [x] README install snippet and module.json release URLs agree, so a stale
  pinned release cannot ship in a copy-paste install (local branch
  opencode/modules/readme-install-guard ready; tick when its PR merges).
- [x] Workflow jobs time out instead of hanging for hours (local branch
  opencode/modules/workflow-timeouts ready; tick when its PR merges).
- [x] Unit-cover the GM-local message lifecycle (local branch
  opencode/modules/localmsg-tests ready; tick when its PR merges).
- [x] Test the release stamp that rewrites version, manifest and download, so
  a stray tag or a missing VERSION cannot ship (local branch
  opencode/modules/stamp-tests ready; tick when its PR merges).
- [x] Prove the em-dash guard still catches escapes, so a narrowed escape or
  skip list cannot pass CI (local branch opencode/modules/emdash-guard-tests
  ready; tick when its PR merges).
- [x] Notice a new Foundry, PF2e or SF2e release without a person looking: a
  daily workflow compares them with docs/upstream.json and opens one issue
  (local branch opencode/modules/upstream-watch ready; tick when its PR
  merges).
- [x] Add a lightweight CI guard that validates docs/upstream.json shape and the
  upstream-watch script on pull requests.
- [x] Add a small helper script to record a green live-check stack in
  docs/upstream.json (foundry/pf2e/sf2e/checked/note) with validation tests.
- [x] Print the Foundry, PF2e and SF2e versions a live-check world really ran, with
  the `record:live-check` command already filled in, so the baseline cannot be
  recorded from memory with the wrong stack (delivered on this branch).
About 25 guard tests pin the release, docs and workflow surfaces (Nov 2026); see `tests/`.
