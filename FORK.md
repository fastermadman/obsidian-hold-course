# FORK.md

This is a fork of [LiveAQuietLife/obsidian-hold-course](https://github.com/LiveAQuietLife/obsidian-hold-course).
Upstream ships `main.js` as one large hand-written file, so what we carry has to stay
easy to find, easy to re-apply, and easy to drop once upstream has it.

- Last upstream release looked at: see `.upstream-seen`. A weekly job
  (`.github/workflows/upstream-watch.yml`) opens an issue when a newer one appears,
  with a dry-run conflict count.
- Plan: carry the fork as a patch stack on top of upstream's latest tag (#104).
- Review of what to take from upstream, and what to offer back: #85, #103.

## The patch stack (#113)

Today the fork lives on branch `stack`; after the switch below it is `main`: upstream's release tag, then our commits, in this order.

1. **Fork-only files** (nothing upstream owns): `test/`, `plans/`, `.github/`, `install.sh`, `CLAUDE.md`, `FORK.md`, `.upstream-seen`, `LICENSE` (owner line added, "LiveAQuietLife" kept), README credit, manifest (`its-hold-course`, version `<upstream>-fm.N`).
2. **One test-hooks commit**: the `Object.assign(module.exports, {…})` block at the end of `main.js`. Every name is `typeof`-guarded, so the block never changes when a feature adds or removes a function; a name not on the stack yet is `undefined` and its tests stay red.
3. **One commit per feature** (#114–#119), subject `<area>: … (Refs #N)`, so a feature can be dropped, reordered or offered upstream on its own.

The pre-stack history is kept as tag `fork-legacy-<date>` on the old `main`.

### Taking a new upstream release

```bash
git config rerere.enabled true                 # once; remembers conflict resolutions
git fetch upstream --tags
git branch stack-backup main                   # cheap undo
git rebase --onto <new tag> <old tag> main     # (`stack` until the switch) old tag = contents of .upstream-seen
# resolve per commit, `git rebase --continue`; rerere replays earlier resolutions
node --check main.js && node --test --test-timeout=20000 test/*.test.js
echo <new tag> > .upstream-seen && git commit -am "fork: upstream <new tag> seen"
git push --force-with-lease origin main   # `stack` until the switch
```

Tests: always pass `--test-timeout=20000`. Until the #66 fix is re-applied, `bulk-lectures-daynum` spins in an unbounded loop (upstream bug, reproduced on 1.15.0) and would hang a plain `node --test`.

### Switching `main` to the stack (#120)

**Status: prepared, not run.** Waits for (1) the rest of #119 (navigation model, Horus button: both open owner decisions) and (2) the owner's device tests on Mac and Boox against real data (backup first, runbook in #86). Only the owner runs steps 2-3: they force-push `main`.

Before: `git tag -l 'fork-legacy-*'` must show the tag (`fork-legacy-20261201`, `8b1ca81`); `node --check main.js && node --test --test-timeout=20000 test/*.test.js` on `stack` reports the same red set as listed in #113 (or fewer).

1. Pause the weekly job (`gh workflow disable upstream-watch`), so it does not run mid-switch.
2. Make `main` the stack. Preferred (the old `main` is archived in the tag, nothing is rebased by hand):
   ```bash
   git fetch origin
   git branch main-legacy origin/main            # local safety copy; the tag is the archive
   git push origin origin/stack:refs/heads/main --force-with-lease=main:<sha of origin/main>
   ```
   GitHub may refuse a force-push to a protected `main`: lift the protection for the push, then restore it.
3. Delete `stack` only after step 2 is checked: `gh api -X DELETE repos/fastermadman/obsidian-hold-course/git/refs/heads/stack`. Open PRs against `stack` are retargeted to `main` first (`gh api -X PATCH repos/.../pulls/N -f base=main`).
4. Verify: `git log origin/main --oneline | head` equals the old `stack` head; `node --check main.js`; tests as above; trigger `gh workflow run upstream-watch` (expect "No new upstream release" while `.upstream-seen` = 1.15.0); `gh workflow enable upstream-watch`.
5. From now on PRs target `main`; `Closes #N` works again (no manual closing). Replace "`stack`" with "`main`" in the recipe above and in `CLAUDE.md`.
6. Close #104, #85 and #103 with one summary comment each; close #113 and #120.
7. Rollback: `git push origin fork-legacy-20261201:refs/heads/main --force` (owner only). The Boox keeps working meanwhile: it runs `install.sh` output, not the branch.

Dry-run the recipe once against a fake newer tag before the switch (goal metric of #113): `git tag 1.15.1-fake upstream/main && git rebase --onto 1.15.1-fake 1.15.0 <scratch copy of stack>`, then delete the tag.

### State of the stack on 1.15.0

Tests are red by design until their feature is re-applied. Green: `class-resource-cleanup` (upstream already has it, ported in #91). Per-test status is listed in #113.

Status: **carried** = only in the fork · **pitch** = worth offering upstream ·
**check** = verify against the newest upstream before keeping.
Rows below were verified against upstream 1.15.0 in #123 (evidence in the comment
there). **static** = read in code, not run; **snippet** = pure CSS, could ship as a
CSS snippet instead of a patch.

Exit route (#123): the one way a row leaves the fork. **Adopt** = upstream takes it ·
**Extend** = a companion plugin or CSS snippet does it through an extension surface ·
**Drop** = not worth carrying (owner's call) · **Carry** = small patch (#104).
Routes marked *(owner)* are open decisions, not findings.

## Fork-only layer (never offered upstream)

| Change | Issues | Exit | Status and evidence |
|---|---|---|---|
| Notes as vault files (`fileIsTruth`), stub frontmatter, per-kind subfolders | #5b | **Carry** | 1.15.0 has template-based notes only (no in-app rendering, no stub frontmatter). Only a "note provider" hook could move part of it to Extend. |
| Open in Horus / quick-open buttons | #22 | **Extend** | Needs upstream's note-action registry (#106). 1.15.0 has no `file-menu` or Horus hook, and `file-menu` doesn't reach HC's own rows. Without the hook this falls back to Carry. Not on the stack: #106 is undecided (registry vs. Horus as default reader, horus#215), so there is no Horus code to re-apply yet. |
| In-process API for ItsWiz (`plugin.api.update`), `CURRENT_DATA_VERSION` contract | #84, #63 | **Extend** | Needs an upstream "API for companion plugins". 1.15.0 has no `api`; its `dataVersion` only stamps, no newer-version guard. Without the API this falls back to Carry. Re-applied on the stack in #137 (Carry for now): ItsWiz calls `plugin.api.update()` with `{ userEdits }` and its own version check, so it cannot drop the API without re-implementing the ownership guard. |
| Device-local settings in `device-settings.json` | #10, #28 | **Adopt** | 1.15.0 keeps `einkMode` in `data.json` (`uiScaleMobile` is per-platform but also in `data.json`). The two-device problem is real upstream.  Re-applied on the stack in #114 as decided in #108: only `einkMode` is device-local; time format and scale stay in synced `data.settings`, and the migration never deletes `data.settings`. |
| Install script for the Boox config, BRAT release workflow | #97 | **Carry** | Fork infrastructure; has no upstream home. |

## Worth offering upstream

| Change | Issues | Exit | Status and evidence |
|---|---|---|---|
| Fix: bulk-add hang on an unknown day name | #66 | **Adopt** | Reproduced on 1.15.0 (test killed by 20 s alarm). Small PR, test ready. Re-applied on the stack in #119. |
| Fix: notes text lost on re-render | #73 | **Adopt** | Not reproduced yet (#121). 1.15.0 has no draft capture. On the stack the fork's draft-capture test (`unsaved-notes`) already passes through #118. |
| Fix: chevrons respect hide-done | #34 | **Adopt** | Likely still open in 1.15.0 (static): `assignSorted` ignores `assignShowDone`. **Not yet on the stack:** the fix lives in `_originSequence()`, which arrives with the navigation model (open decision in #119). |
| Selectable text | | **Extend** | Pure CSS (snippet): commit `5caed51` touches only `styles.css`; 1.15.0 has no `user-select: text`. Re-applied on the stack in #119 (one `styles.css`, #110). |
| Time format 12h / 24h / auto | | **Adopt** | 1.15.0 displays by locale ("auto"); picker is 12h only; no setting. On the stack since #114. |
| Calendar: legend-as-filter, weekend auto-hide, ISO week numbers, sticky header, day popover scroll | #68 | **Adopt** | One PR per item. 1.15.0 has none of weekend hide, week numbers or legend filter (it has class, kind and type dropdowns). Its `.hc-toolbar` is already sticky; the fork's sticky header is a different element. Popover has no `max-height`/`overflow`; fork's fix touches JS and CSS. |
| Calendar: today highlight | #94 | **Extend** | Pure CSS (snippet): commit `3cbd5c6` touches only `styles.css`. 1.15.0's highlight exists but is weak. |
| Container-query reflow of grids | | **Extend** | Pure CSS (snippet): commit `73beb36`. 1.15.0 has no `@container` and no `@media`. Re-applied on the stack in #119. |
| Per-lecture time / location / instructor | #41 | **Adopt** | Needs a migration note. 1.15.0 `addLecture` has no such fields. |
| Type, status, class and tab icons; colour rail; next-assignment block; deadline radar incl. exams | #44, #45, #50, #51, #56, #57, #58 | **Adopt** | Pitch the icons first. Icons and colour rail don't exist in 1.15.0; its next-assignment block opens the tab, not the item; radar-with-exams unconfirmed (all static). Re-applied on the stack in #119: type, status, Preparation, tab and class icons (#44, #45, #50, #51, #52). The next-assignment block (#56) already opens the item via #22, the colour rail and the radar with exams came with #117. Left out on purpose: #44's dashboard bucket restyle (urgency on the column rule); the class icon replaces the urgency dot only when a class has one. |
| Leaf-history navigation model | #14, #35 | **Drop or Carry** *(owner)* | Decide in #119. 1.15.0 has only `previousScreen` + `assignmentOrigin`, no history stack. Design doc: `plans/0014-navigation-model.md`. Not on the stack yet: waiting for the owner's call (decision card in the #119 thread). Test files `nav-history`, `origin-sequence`, `global-assignments`, `assignment-open-path` and `open-vault-note` stay red until it lands. |
| Neutral grayscale palette | #9 | **Adopt** *(owner may Drop)* | Not pure CSS (lives in the JS palette, commit `086bb96`). 1.15.0 already has darker same-hue e-ink shades, so only neutral gray is the delta. Low priority; bring contrast numbers. Re-applied on the stack in #119 as `accentEink`/`fillEink` on the palette. Numbers: upstream's six same-hue shades all land at gray luminance 0.098-0.116 (green 0.159); the neutral ladder spans 0.030-0.150, zigzag across slot order, worst contrast on own bg 4.8:1 (green). Not yet confirmed on a Boox panel. |
| Test suite + `module.exports` test hooks, CI | #82 | **Adopt** | Offer only; Carry if not taken. |

## Ported from upstream (so they drop out when we rebase)

Note links follow moves/renames (#89) · class delete and move cleanup (#91, its tests
pass on 1.15.0) · hide completed/dropped classes (#88) · mobile modal fixes (#92).
