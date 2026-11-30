# Invisi-Rolls roadmap

v0.4.5. Verified for Foundry 14.370. Live checks run in the C99 (PF2e) and C98 (SF2e)
test worlds on the VPS: 27 core checks, 13 PF2e card-button checks, 5 Dice So Nice
checks, plus the 345-check Creature Template Applier run in the same worlds.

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
- [ ] Publish step warns and skips with no release token (local branch
  opencode/modules/publish-skip ready; tick when its PR merges). For
  creature-template-applier, which has no token yet; Invisi-Rolls has its token
  and live package page now, so its release step keeps failing loudly when the
  token is missing.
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
- [x] Guard module.json against a wrong repository, a manifest or download
  URL off releases/latest, or a dropped socket flag (local branch
  opencode/modules/manifest-guard ready; tick when its PR merges).
- [x] Test the release stamp that rewrites version, manifest and download, so
  a stray tag or a missing VERSION cannot ship (local branch
  opencode/modules/stamp-tests ready; tick when its PR merges).
- [x] Guard the packaging step: stamped before zipped, zip carries dist and
  lang, a re-run overwrites (local branch
  opencode/modules/release-workflow-tests ready; tick when its PR merges).
- [x] Prove the em-dash guard still catches escapes, so a narrowed escape or
  skip list cannot pass CI (local branch opencode/modules/emdash-guard-tests
  ready; tick when its PR merges).
- [x] Notice a new Foundry, PF2e or SF2e release without a person looking: a
  daily workflow compares them with docs/upstream.json and opens one issue
  (local branch opencode/modules/upstream-watch ready; tick when its PR
  merges).
- [x] Guard the verified-foundry bump's build selection, so a regex or sort
  change cannot ship a stale or wrong-major badge (local branch
  opencode/modules/verified-bump-tests ready; tick when its PR merges).
- [x] Guard the foundryvtt publish step's release body and install URLs, so a
  wrong tag, a missing compatibility field or a URL pointing at another repo
  cannot ship unnoticed (local branch opencode/modules/publish-tests ready;
  tick when its PR merges).
- [x] Guard package.json and module.json stay consistent (id, version, esmodules,
  styles, socket, compatibility), so metadata drift cannot ship.
- [x] Guard README install/manifest URLs, badge targets and repo links stay current
  against module.json and package.json.
- [x] Guard the built dist contains the files module.json declares (esmodules and
  styles), so a build output rename cannot ship a broken install.
- [x] Add a lightweight CI guard that validates docs/upstream.json shape and the
  upstream-watch script on pull requests.
- [x] Guard the upstream-watch workflow shape (schedule/dispatch, check-upstream
  script, one-issue policy, close-on-catchup, permissions), so a workflow edit
  cannot silently disable the watch.
- [x] Guard package.json verify runs lint, typecheck, coverage, build, dist-file
  check and build:lib in order, so a script reorder cannot skip a gate.
- [x] Add a small helper script to record a green live-check stack in
  docs/upstream.json (foundry/pf2e/sf2e/checked/note) with validation tests.
- [x] Guard CI and release workflows use the same Node major version and run
  npm ci before build/test steps.
- [x] Guard all three live-check scripts exit non-zero when any check fails or
  no checks ran, so an empty or red C99/C98 run cannot be recorded as green.
- [x] Guard package.json exposes the documented check and record scripts
  (check:upstream, 
ecord:live-check, check:live, check:live:pf2e,
  check:live:dsn), so a script rename cannot strand the workflow.
- [x] Guard README and LIVE-CHECK.md document the `record:live-check` command,
ecord:live-check command,
  so the green-run recording workflow cannot drift from the script.
- [x] Guard all three live-check scripts import summarizeLiveCheck and exit
  through summary.exitCode, so a script edit cannot bypass the red-run guard.
- [x] Guard docs/upstream.json is a valid checked baseline with an ISO
  checked date and foundry/pf2e/sf2e versions, so a malformed manual edit
  cannot hide upstream drift.
- [x] Guard README documents the `check:upstream` and `check:live` commands,
  so the live-check workflow cannot drift from the documented commands.
- [x] Guard `.changeset/config.json` keeps `baseBranch` `main` and the
  GitHub changelog repo, so releases cannot publish from the wrong branch.
- [x] Guard `package.json` `prepack` runs `build:lib`, so a packed library
  cannot ship stale dist output.
- [x] Guard `scripts/check-upstream.ts` is the command behind
  `check:upstream` and reads `docs/upstream.json`, so the watch cannot drift
  from its baseline file.
- [x] Guard `docs/LIVE-CHECK.md` documents `check:live:pf2e` and
  `check:live:dsn`, so the live-check command surface cannot drift from the
  docs.
- [x] Guard every GitHub workflow job declares `timeout-minutes`, so a stuck
  job cannot hang CI indefinitely.
- [x] Guard README links to `docs/LIVE-CHECK.md` for the live-check flow, so
  the documented check entry point cannot drift.
- [x] Guard `docs/PACKAGE-LISTING.md` exists and links to the foundryvtt.com
  package page, so the live listing record cannot disappear silently.
- [x] Guard `LICENSE` exists, so the module cannot ship without its license
  file.
- [x] Guard `.gitignore` ignores `node_modules/`, `dist/` and `coverage/`, so
  generated files cannot be committed by accident.
- [x] Print the Foundry, PF2e and SF2e versions a live-check world really ran, with
  the `record:live-check` command already filled in, so the baseline cannot be
  recorded from memory with the wrong stack (delivered on this branch).

- [x] Guard `module.json` `compatibility.minimum` equals `compatibility.maximum`,
  so a manifest cannot advertise a cross-major Foundry range.
- [x] Guard `docs/LIVE-CHECK.md` latest-verified Foundry/PF2e/SF2e versions and
  date agree with `docs/upstream.json`, so the docs cannot drift from the
  checked baseline.
- [x] Guard `module.json` `compatibility.verified` is not older than the last
  live-checked Foundry version in `docs/upstream.json`, so the compatibility
  badge cannot move backwards.