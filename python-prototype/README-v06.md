# DungeonMaster GPT • v0.6

Offline GM-assisted 2024-rules-family gameplay prototype. This release builds directly on v0.5 and retains the previous source-aware retrieval databases, expansion importer, character draft, tactical map, journal and campaign features. No new commercial source material was acquired. The user-provided source archive remains separate.

## Start the new demo

Python 3.10+ and standard-library modules are sufficient for normal operation; browser development tests additionally require Playwright and Chromium. Extract this archive into a writable directory, then run:

```sh
python local_server.py demo-v06-playable.sqlite3
```

Open `http://127.0.0.1:8765` in your browser. The demo save is writable; copy it first if you want to keep a pristine starting state. On Android/Termux, use `cd` to enter the extracted directory before running the command. The server only binds to loopback. The entire interface is intended for a trusted GM on the same device, not remote or multiplayer access. Stop with Ctrl+C.

The opening scenario, **The Lantern at Low Water**, contains eight original scenes, choice branches, a Perception check, a two-opponent encounter and victory/defeat paths. The demo campaign has a manual Fighter and an opt-in Cleric companion. Use the scene buttons to choose a path, resolve checks and launch combat. Combat rewards, quest completion and relationship changes are applied through the journal. The original v0.5 demos also remain included.

## New mechanics

- 13 more executable spell entries (28 total): Bless, Bane, Hold Person, Shield of Faith, Guidance, Blindness/Deafness, Misty Step, Mass Healing Word, Heal, Mass Heal, Scorching Ray, Blight and Chill Touch. See `V06-COMMANDS.md` for individual inputs.
- Concentration-linked effects propagate to multiple targets. Concentration loss, replacement, incapacitation, manual removal, repeat saves, and round-based expiration are supported. Same-name modifiers do not stack. Existing manual conditions remain independent of timed spell conditions. **New timed effects are encounter-scoped**: they are cleared on encounter end; duration carryover outside combat, simultaneous timing edge cases, creature-specific immunities and unusual spell interactions require GM adjudication. Guidance uses explicit skill selection during combat, not general noncombat timing. Blight supports creature targets only; Scorching Ray skips already-defeated targets rather than retargeting them automatically. Misty Step uses conservative 2D wall visibility.
- Six opt-in weapon masteries: Graze, Push, Sap, Slow, Topple, Vex. Profiles are mapped to SRD weapon identities and require GM-confirmed unlocks. Push is limited to clear cardinal/diagonal paths with size confirmation; Cleave and Nick remain unsupported.
- Rogue Sneak Attack (configured eligible weapons, own-turn use, advantage or qualifying nearby ally, critical dice) and Steady Aim. Reaction-based Sneak Attack, Cunning Strike, and general reaction queue remain unimplemented.
- Four healing potion tiers. Inventory is consumed only on successful command transaction; GM confirms access/touch. Healing-prevention effect applies normally.
- Opt-in companion and opponent automation with GM confirmation, multiattack and legal-target reselection; companions with Healing Word may use it on injured allies when components are approved. This is a deterministic policy, not an autonomous language model. It does not infer class effects, senses, concealment, spell choices, or NPC dialogue.

## New scene and GM integration

`adventure.py` validates an original GM-authored scene graph with branching checks, encounter templates, reward operations, and journalled scene history. The demo is an example, not an official published adventure. Cyclic graphs are allowed; the author must avoid repeated reward loops. `example-adventure.json` is the editable original scenario fixture.

`gm_context.py` exposes bounded GM and party projections. The party projection omits GM-only facts, notes, exact enemy statistics, and scene notes. It is **not a security or visibility boundary**: the loopback GM server exposes full state and the projection does not implement complete fog of war. Do not serve it publicly.

```sh
python gm_context.py demo-v06-playable.sqlite3 --role party
python gm_protocol.py demo-v06-playable.sqlite3 request
python gm_protocol.py demo-v06-playable.sqlite3 review example-gm-proposal.json
```

The handoff protocol produces JSON context and an allowlist of commands. A narrative agent (or human) can return a proposal. Review computes a checksum over the exact proposal. After human approval, pass that checksum to `commit`:

```sh
python gm_protocol.py demo-v06-playable.sqlite3 commit example-gm-proposal.json --checksum REVIEW_CHECKSUM --approve
```

Replace `REVIEW_CHECKSUM` with the actual checksum from the review result. Any changed revision, proposal, unapproved operation or unresolved review note blocks commit. Engine legality is checked atomically on commit. No remote GPT service is connected and no API key is required. The protocol is a human-reviewed integration contract, not a sandbox for arbitrary external tools. Do not treat proposed narration as confirmed state. See `V06-COMMANDS.md`.

## Validation

```sh
make test ARCHIVE=/path/to/your/authorized/source/archive.zip
make verify
make browser  # optional developer dependencies; see browser_smoke.py
```

Development run: 242 unit/integration tests + 10 original archive/retrieval checks = **252 Python tests**, all passing. Original browser 12/12 and new browser 16/16 checks passed. Browser tests used a test-only DOM fetch transport to a real loopback HTTP server because direct Chromium navigation is restricted in the build environment. Android operation has not been directly verified. All five included demo saves replay exactly; the new completed demo has 30 journal events and ends with all three quest objectives complete.

See `v06-results.json`, `v06-test.log`, `v06-replay.log`, `browser-test-results.json` and `browser-v06-results.json`. The source archive is not included. To reproduce the full archive checks, provide your own authorized archive. See `RETRIEVAL.md`, `EXPANSIONS.md`, `README-v05.md` and `COMMANDS.md` for earlier architecture and commands.

## Licensing

The open mechanical implementation derives from SRD 5.2.1. Original scenario and code changes are separate from third-party sources. See `srd/ATTRIBUTION.txt` for the required CC-BY-4.0 attribution. The existing catalog contains metadata and pointers to separately supplied material; licensing of other sourcebooks remains unverified and is not expanded by this release. Imported data never automatically gains executable mechanics.
