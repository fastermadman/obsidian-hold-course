# FORK.md

Fork of [LiveAQuietLife/obsidian-hold-course](https://github.com/LiveAQuietLife/obsidian-hold-course),
rebuilt on upstream **1.18.1**. Only what the fork still needs is re-applied, one item at a time.
The older fork is on `main` and `stack`.

| Carried | Issues | Why |
|---|---|---|
| `plugin.api.update()` with ownership guard, newer-`dataVersion` warning | #137, #84, #63 | ItsWiz syncs through it. Upstream's `api.experimental` has no guard. |
| Manifest id `its-hold-course`, fork name, licence line | #86 | Same plugin folder and `data.json` as before. |
| Tests for the guard, CI, Boox install script | #82, #97 | Fork infrastructure. |

Not carried yet: notes as vault files, Open in Horus, per-lecture time/location/instructor,
calendar extras, the fork's icons. See #41 and the open upstream PRs.
