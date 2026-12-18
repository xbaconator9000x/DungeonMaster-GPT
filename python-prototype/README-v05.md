# DungeonMaster GPT v0.5 — playable offline vertical slice

A local GM-assisted game engine for the openly licensed SRD 5.2.1 (2024 rules). Includes the prior source-aware metadata catalog, a persistent mechanics engine, a browser console, class progression, partial monster headers, and an offline expansion importer. No LLM service, internet or third-party Python dependencies are required to play. This is not a complete 5e implementation or an autonomous GM.

## Quick start: play the existing encounter

Extract this ZIP into a folder. From that folder:

```sh
python local_server.py demo-v05-playable.sqlite3
```

Open `http://127.0.0.1:8765` in the browser on the same device. The local server is intentionally not exposed to the network. It is a GM-only interface, including private GM notes and complete state. Don't use it as a public multiplayer server.

The included save starts a three-actor encounter in an original adventure. Click a reachable map square to move; select a target and attack, cast or choose a class feature; advance turns; and let the GM-approved NPC planner act on an enemy turn. For advanced commands, paste JSON in the console. Confirm context-dependent facts rather than assuming the engine fully simulates them. The original included save is mutable; copy it if you want a clean backup.

On Android/Termux, Python is sufficient to run the server. Extract the archive with your file manager or `unzip`, open the extracted folder in Termux, run the server and use the browser on the same phone. Use Ctrl+C in Termux to stop it.

## Reproduce the finished campaign

```sh
python demo_v05.py my-new-campaign.sqlite3
python campaign.py my-new-campaign.sqlite3 verify
python campaign.py my-new-campaign.sqlite3 state
```

Use a new filename. The deterministic original scenario finishes two encounters and a three-objective quest, awards XP and a milestone, advances both characters to level 6 and updates an NPC relationship. The shipped `demo-v05-finished.sqlite3` is the completed 80-event journal; `demo-v05-results.json` is its proof. The shipped playable save starts at event 15.

## New functionality since v0.4

| System | v0.5 implementation |
| --- | --- |
| Tactical geometry | Conservative wall line-of-sight, Dijkstra reachable squares, difficult terrain, occupied squares, corner checks and avoidance of basic opportunity triggers |
| Attack sequences | GM-approved attacks per action, explicit target per strike, atomic validation, optional stop-on-defeat |
| NPC combat | Deterministic movement and single-attack/dodge planner, explicit GM visibility/cover approval; no autonomous NPC dialogue |
| Spellcasting | 15 executable spells total, with timed combat effects, area targeting and save/damage resolution for selected spells |
| Class progression | 240 rows across 12 core SRD classes, levels 1–20; spell slot tables, feature labels and resource counters |
| Class features | Selected Fighter Second Wind and Action Surge, Rogue Cunning Action (Dash/Disengage), Paladin Lay on Hands; optional single-class attack-count/slot progression and Warlock short-rest pact-slot recovery |
| Monsters | 330 parsed SRD stat headers, 129 simple-attack candidates, explicit incomplete-record warnings; one printed anomaly requires GM review |
| Character integration | GM-approved draft-to-actor and monster-header-to-actor adapters; build updates preserve spent slots |
| Campaign | Locations/travel, quest objectives, NPC personality/goal/relationship records, facts, session number, inventory transfers, milestone/XP level advancement, actor deployment and encounter reset |
| Persistence | Atomic command batches and fork from a historical verified revision; original v0.4 demo still replays |
| Browser | Interactive map, actions, spell and class resources, HP, journal, source-aware lookup and raw JSON commands |
| Expansion | Separate local SQLite packs, exact source/parent/version resolution, idempotent import, explicit conflicts, source-allowlisted conversion of supplied local structured JSON |

## Run tests

```sh
python -m unittest -v test_mechanics test_tables test_v05 test_packs
python test_engine.py --archive /path/to/DungeonMaster-Corpus-v2.zip
```

The latter command needs your original authorised archive for the complete integrity/pointer check. Omit `--archive` for a reduced test that skips that check. The included results record 158 mechanics/data/pack tests and 10 original retrieval tests with the archive, all passed. `browser_smoke.py` is an optional development test requiring Playwright and Chromium. Direct Chromium navigation was blocked by the build environment; the browser smoke test used a test-only fetch bridge to the real loopback server, whose HTTP endpoints were independently tested. All 12 browser checks passed; mobile horizontal overflow and browser errors were checked. Screenshots are included in `screenshots/`.

## Architecture and safety

`mechanics.py` is the authoritative state transition layer. `campaign.py` persists each accepted command, deterministic dice outcome, revision and state hash in SQLite. `local_server.py` exposes a loopback-only interface with host validation, a session-specific GM token for writes, and required revision checks. `tactical.py`, `extensions.py`, `story.py`, `builds.py`, and `class_features.py` implement specialised operations. `engine.py` and `bridge.py` retain exact-source retrieval. `expansion_packs.py` imports user-provided local definitions into a separate store without interpreting them as executable code.

See `COMMANDS.md` for operations, `EXPANSIONS.md` for local packs, and `RETRIEVAL.md` for the historical v0.3 retrieval architecture. `README-v04.md` documents the previous release and is retained for comparison, not the current feature list.

### Boundaries and known limitations

- Not every spell, class feature, feat, item effect or monster ability is implemented. The new monster records are headers, not full executable stat blocks; no automatic legendary actions, special attack riders, creature footprint/size, flying or underwater movement. Only explicitly GM-approved simple attack profiles are loaded. Young White Dragon's printed INT save is unsigned `2` on SRD p.340; the parser records the literal positive value with an anomaly flag and requires explicit review before spawn. No errata verification is implied.
- Two-dimensional grid geometry is conservative, not full 5e line of sight or creature cover. Area spells need GM-confirmed target sets, including allies and caster when applicable; environmental effects and Shield reactions are GM-managed. Magic Missile has an explicit shared/per-dart damage-roll policy and grouped damage per creature. NPC automation uses one simple attack at a time; complex Multiattack requires explicit commands.
- Attack sequences are atomic and do not support moving between individual attacks or retaining unused attacks. Action Surge must be enabled and is currently invoked after spending the regular action. Class features and spell slots are single-class subsets; multiclassing and subclass feature legality are not automated. Level-up still requires a GM-supplied HP gain and manual build choices.
- The browser console is a functional GM prototype, not a player-facing VTT, cloud service, multiplayer system or finished app. It has no GPT API integration, AI-generated NPC dialogue or autonomous commercial adventure execution. It is intentionally local and includes all GM state. Opening directly from a real mobile browser is not independently tested here.
- The deterministic journal provides reproducibility and accidental-corruption checks, not a cryptographic anti-cheat system. Future rule changes may require explicit migration or legacy replay support; only the supplied v0.4 example and test fixtures are confirmed compatible.
- No additional commercial source files have been acquired. The original corpus is not bundled, and its licensing scope has not been independently verified. Expansion imports require user-confirmed authorisation and retain provenance; they do not magically implement the mechanics of those records. The unresolved expansion reference report is still relevant.

## Attribution

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

Changes include PDF text extraction, indexing, normalization, structured partial data extraction and selected executable rules implementations. Other source catalog entries are locators and metadata, not a grant of rights to commercial content.
