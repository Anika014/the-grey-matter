# The Grey Matter V62 (gm62-2db1d736)

## Deploy (5 minutes)
1. Keep your V61 backup (Settings -> Backup) and your current site files as rollback.
2. Upload EVERYTHING inside `deploy/` to your host, replacing the old files. Do not upload `tests/`, `tools/`, `app/` or SQL.
3. Open the app once online. You'll see an "Update ready" banner -> tap Reload. Your data migrates automatically; the V61 snapshot stays untouched in the browser for rollback.
4. **No Supabase SQL changes are needed.** Your corrected SQL stays as is.

## Rebuilding after you edit source
`node tools/build.js` (edits in `app/`) regenerates `deploy/` with a new content hash, which versions the service-worker cache automatically.

## What was tested, and how
| Area | Status |
|---|---|
| Unit logic (scheduler, revision, stats, planner, importers, Anki reader, compaction) - 18 + 21 tests | PASSED (Node) |
| Build determinism, placeholders, cache naming | PASSED |
| Browser flows (28 + 24 + 55 checks), desktop Chromium, 390x800 phone viewport emulated | PASSED - SIMULATED |
| V61 -> V62 same-browser upgrade via service-worker update, V61 backup restore | PASSED - SIMULATED (10 checks) |
| Sync/login/push/pull | SIMULATED against a MOCK Supabase only |
| **Live Supabase project, real auth, real image bucket** | **NOT TESTED** |
| **Physical iPhone (Safari, Add to Home Screen, offline, back-gesture, storage eviction)** | **NOT TESTED** |
| **Real Anki exports** (fixtures are synthetic files in Anki's legacy schema) | **NOT TESTED** |
| Phone-speed performance (numbers measured on desktop Node/Chromium only) | NOT TESTED |

Do a first live sync with a fresh backup downloaded, and check one record on each device.

## Known limits
- No lecture inventory was invented: inventory.json still covers the 5 subjects from your package (345 lectures).
- Question/card bank is empty by design. Imports are marked *unverified* unless you tick "trust verified column" or verify cards yourself; verified-only mocks use only verified items.
- Anki import: text, cloze, deck/tag->subject. Images and Anki scheduling are not imported; newer .apkg (anki21b) is refused with export instructions (use "Support older Anki versions" or notes-as-text).
- Old-format service worker caches are deleted on update; if a mixed-version load is detected the app reloads (max twice) then shows an error.
