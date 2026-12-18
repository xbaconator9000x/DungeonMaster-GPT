# DungeonMaster GPT • v0.7

A local, GM-assisted 2024-rules-family gameplay prototype. Builds on v0.6, retaining the existing retrieval databases and offline rules engine. No new commercial material acquired. The user-supplied corpus stays separate.

## Start playing

Extract into a writable directory (Python 3.10+, standard library only for normal play). Copy the playable database first if you want to retain a pristine save.

```sh
python local_server.py demo-v07-playable.sqlite3
```

Open `http://127.0.0.1:8765` in your browser. The original opening adventure, *The Lantern at Low Water*, now starts with character personas, private NPC knowledge and purchased ordinary gear. The demo's completed save also contains a second original scenario, *A Letter at Dusk*. Other included saves are unchanged. Ctrl+C stops the server. The console is trusted-GM-only on loopback; party and character perspectives are display projections, not security boundaries or multiplayer authorization.

## Development additions

- Persistent personas (voice, traits, goals, fears and boundaries), explicit memory knowers, disclosure, private/public dialogue, GM-selected social checks and session summaries. No autonomous model-generated roleplaying without a model or external human.
- Bounded companion/opponent combat automation stops at manual PCs, ambiguous commands, encounter outcome review or a turn cap. No general autonomous GM or unrestricted actions.
- Explicit 5-ft opportunity attack/decline policies for voluntary movement, including interruption when a mover is incapacitated. No general reaction queue or reach/special-reaction automation.
- Nick and Cleave implemented as approved ordinary-weapon combinations. Combined with six v0.6 masteries, all eight have executable **subsets**, not exhaustive interactions. Multiattack, two-weapon fighting styles, magic weapons and alternate profiles require review.
- Eight additional executable spell subsets (36 registry entries): Vicious Mockery, Ray of Sickness, Burning Hands, Shatter, Lightning Bolt, Cone of Cold, Disintegrate and Power Word Kill. Flat-grid center-point area geometry; GM confirms complete area, visibility, cover and unusual effects. Object interactions, environmental effects, special resistances, revival and many other spell interactions remain manual. Timed effects remain encounter-scoped.
- Ordinary equipment catalog: 38 weapons and 13 armor/shield entries, exact copper accounting, purchase/sale, ownership and training gates, standard AC and strength speed penalty, approved weapon profile updates. Gear does not infer magic effects, ammunition, alternate AC or encumbrance. Other manually approved attack profiles are retained, not checked for equipped-hand legality. Fixed-damage Blowgun remains outside the dice-profile subset. Gear changes clear mastery/combination approval; reapprove if needed. Direct build edits involving managed gear are intentionally rejected pending explicit reconciliation.
- Selected advanced single-class features: Monk martial arts bonus attacks, Flurry, Patient Defense, Step of the Wind, Focus and rest recovery; Bardic Inspiration for checks/saves, Font of Inspiration and rest recovery; Sorcerer slot/point conversion and optional Sorcerous Restoration. Not all level-dependent benefits, subclasses, multiclassing or Metamagic are implemented. Bard duration uses approximate six-second rounds plus world minutes. The created-slot guard blocks level/build editing until a Long Rest. Resource and context conditions are GM confirmed.
- SRD low/moderate/high encounter XP budgets for all 20 levels; single-type encounter candidates, not certified balanced encounters. Group rest advances the campaign clock. Completed scenes can rotate into a new scenario without wiping party/world state. Scenario author must avoid cyclic reward exploitation.
- Browser session desk, character perspective, dialogue, group rest, encounter planner, gear and class command templates, and GM proposal review/commit. Templates require review, not silent execution.

## Narrative model integration

No account/API key required for the offline console. In the session desk, enter player intent and click **Prepare GM request**, copy the JSON into your chosen narrative model, paste the returned proposal, review it, then explicitly approve its commands. Review doesn't roll or mutate state. Commit binds the exact proposal to a revision and state hash, applies the complete command batch atomically, and returns the committed snapshot. Proposed narration is not itself a confirmed outcome.

Optional `model_adapter.py` uses the OpenAI Responses API. It is a CLI adapter, not an automatically connected chat or browser button. No live API request was made during testing; simulated API responses exercised parsing, consent, rejection and commit flow. An API account/key and a supported model ID are required; API billing is separate. Read the preview before approving outbound context: it includes private GM information, and `store:false` does not guarantee zero retention. Never put keys into campaign data or paste them in chat. See V07-COMMANDS.md for examples. API documentation: https://developers.openai.com/api/reference/resources/responses/methods/create and https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses.

## Validation

```sh
make test ARCHIVE=/path/to/your/authorized/source/archive.zip
make verify
make browser  # optional development dependencies: Playwright and Chromium
```

369 Python checks passed (359 unit/integration tests plus 10 retrieval/archive tests), 44 browser checks (12 + 16 + 16), seven included campaign saves verified. The new two-scenario demo has 57 journal events, two completed quests, two sessions and four automated turns, and was replayed exactly. Browser tests used a test-only DOM transport to the real local HTTP server because direct Chromium navigation is restricted in the development environment. Android operation and live remote model connection remain unverified. One version-dependent registry assertion in the prior v0.6 suite was adapted to check the original 28 entries plus the expanded registry; old saves remain unchanged.

See `v07-results.json`, `v07-test.log`, `v07-replay.log`, `browser-v07-results.json`, `demo-v07-results.json` and `screenshots/`. Older releases and command documents remain for history; their status tables describe those versions, not v0.7.

## Licensing

Open mechanics derive from SRD 5.2.1; see `srd/ATTRIBUTION.txt` for required CC-BY-4.0 attribution. Original scenarios and code changes are separate from third-party source material. Existing catalogs retain metadata and pointers; other sourcebook licensing is not independently verified. The proprietary corpus is not included, and imported definitions do not automatically become executable mechanics. No external source acquisition or model transmission occurred in this build.
