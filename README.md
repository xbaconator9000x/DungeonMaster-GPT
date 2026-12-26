# DungeonMaster GPT

A ChatGPT-led, persistent solo D&D campaign: the player talks to the DM in chat, and a rules engine tracks the world, rolls, combat, characters, companions, and consequences. The browser board and character screens are optional views of the same campaign, not the primary way to play. Based on the revised 2024 rules family (SRD 5.2.1); this is a playable prototype, not a complete rules implementation or a one-click ChatGPT integration.

## Quick start
**Playing in ChatGPT?** Start with [the player quickstart and paste-ready DM cards](docs/CHAT_QUICKSTART.md). You need a private, tool-enabled ChatGPT session with the checkout, Node.js 20+ and a writable private save directory; ordinary chat alone does not connect to the engine.

For the direct engine CLI (not needed by the player), use Node.js 20+. There are no dependencies. Set `DUNGEONMASTER_PRIVATE_DIR` to an existing private directory outside the checkout.

    npm test
    node cli.mjs new "$DUNGEONMASTER_PRIVATE_DIR/private-save.json"
    node cli.mjs hud "$DUNGEONMASTER_PRIVATE_DIR/private-save.json"
    node cli.mjs apply "$DUNGEONMASTER_PRIVATE_DIR/private-save.json" '{"id":"start-1","expectedRevision":0,"type":"start","participants":["pc","mira","aldric","nyssa","raider"]}'

The repository is public: never commit real campaign saves, prompts, personal data, commercial sourcebook text, or signing material. The public repository contains code, original examples and attributed open content.

## Waymark map maker

[Waymark](map-maker/README.md) is a standalone overhead battle-map editor. Draw walls, enclosed rooms and paths by dragging. Turn on **Snap** for grid-aligned walls, tile-based paths and doors that snap to tile edges. Add doors where you want them, pinch to zoom, and place, rotate or resize props from [13 original asset packs](map-maker/ASSET_CATALOG.md).

- **Web:** Open `map-maker/index.html` from a local checkout, or serve the repository with `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000/map-maker/](http://localhost:8000/map-maker/). The separate web preview is not hosted on GitHub Pages.
- **Android:** [Build the standalone offline app](map-maker-android/README.md). Version 0.4.0 source supports an upgrade only with the original signing key; the separate Waymark Preview build can be installed alongside the original on Android 8 and later. This repository contains the build source, not the APK; installation is not claimed.
- **Custom props:** Use **Assets → Make a prop** to design a reusable textured prop for this map, or export it as a transparent PNG.
- **Maps:** Save editable JSON to back up or move a map. Export a PNG with the grid off for D&D Beyond Maps or another VTT. Waymark does not open or change a DungeonMaster GPT campaign.

Desktop and touch-browser checks cover editing, wall and door placement, local saves, and PNG and JSON export. Android device installation and a live D&D Beyond upload have not been verified.


Run `node demo.mjs` for a randomized initiative/companion demonstration that stops at the player's turn. `npm test` runs the engine, catalogue, board, save and adjudication regression checks.

For the DM/operator command contract, see [Play in a chat](docs/CHAT_PLAY.md). The original Waypost adventure runs without a browser. A different tool session needs the exact private save plus its matching handoff receipt. If a player roll is already pending, [transfer the pending stage too](docs/CHAT_PLAY.md#pause-while-waiting-for-a-player-roll) to keep the same dice request.

For a short original browser adventure, serve the repository with `python3 -m http.server 8000`, open [the 3D tabletop](http://localhost:8000/web/board.html), and choose **Play the waypost adventure**. Fight, travel, save a session checkpoint and report back. You can [download and restore a private save](docs/ADJUDICATION_AND_SHARED_SAVE.md); no account or cloud sync is required or provided.

## Implemented
Revision-checked transactional state, event journal, initiative, grid movement with difficult terrain, basic attacks and criticals, HP and death saves, action/bonus tracking, basic checks, five starter spells (Cure Wounds, Healing Word, Magic Missile, Fire Bolt, Bless), spell slots, Bless attack bonuses and concentration saves, basic autonomous NPC tactical proposals, potions, rests (eligibility adjudicated), calendar, quests, rewards, knowledge, companion profiles and HUD projection.

## Current limits
The browser board, map editor, owner-controlled Steel Defender, reaction windows, local shared browser save and reviewed DM rulings have working subsets. Full legal character building and level-up, complete class/spell/item effects, a complete adventure, authenticated multiplayer, private cross-device persistence, and automatic ChatGPT execution/resume remain unfinished. Unsupported mechanics require an explicit DM ruling or manual tracking, not a silent approximation. See [adjudication and shared save](docs/ADJUDICATION_AND_SHARED_SAVE.md) and [roadmap](docs/ROADMAP.md).

## Rules attribution
Based on System Reference Document 5.2.1 (SRD 5.2.1), Wizards of the Coast LLC, https://www.dndbeyond.com/srd, licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). This project adapts a subset of the mechanics and is not affiliated with Wizards of the Coast.

## v0.2 — Sourcebook-aware rules and creation drafts

See [sourcebook policy](docs/SOURCEBOOKS.md). Twenty-plus official sources indexed, revised-first compatibility, player-approved rules profile transactions, persistent source provenance, level-one character drafts for all 12 core classes using standard array/point buy, directional companion relationship history. These drafts are not yet playable legal builds. Commercial supplements are reference-only until individual mechanics are verified and coded. Older saves remain readable. Run npm test for the expanded regression suite.

## v0.3 — Reaction windows and core actions

Movement now pauses before leaving an enemy's melee reach for an opportunity-attack decision. Pending reactions survive saves; declining retains the reaction; attacking spends it until the actor's next turn. NPC proposals can resolve NPC reaction windows but never a player window. Added Dodge, Disengage and proficiency-aware saving throws. Still a simplified 5-ft grid with one attack profile per creature, no complete conditions/feat/spell reaction system, no automatic forced movement, and simplified line of sight. Node CLI remains to be independently smoke-tested.

## v0.4
Artificer draft (2025 source, five subclass choices, Intelligence casting metadata); nine supported condition labels with partial automatic effects; typed damage resistance/immunity/vulnerability; standing from prone; Fighter Second Wind and rest recovery; approved loot grants and party transfers; companion secret knowledge removed from HUD. Conditions are DM-adjudicated and manually removed until a source-specific duration system is implemented. No full playable character finalization yet. Artificer features beyond draft remain unimplemented. See roadmap.

## v0.5 — Restricted starter character vertical slice

A player-approved Human Soldier Fighter draft can now be finalized into an engine actor, choosing skills, languages and size within the supported loadout (Defense, Tough, sword and shield). Implements derived AC/HP, Second Wind and Longsword Sap; a regression scenario runs creation → combat → victory → XP/loot → rest → serialize/reload. This is a constrained starter, not full RAW finalization: Savage Attacker and Heroic Inspiration reroll choice handling, alternate weapons/masteries, encumbrance, pack contents and complete gear economy are still manual or pending. Artificer remains a draft only.

CI workflow runs regression tests and the standalone CLI smoke test on pushes; CI status must be checked before claiming a pass. Additional regression fixes: attack advantage/disadvantage cancellation with Sap and unconscious targets. Starter coin accounting remains simplified.

## v0.6 — Configurable campaigns
Independent campaign creation from an authored blueprint; persistent DM preferences, XP/milestone progression queues, individual/equal-party XP and deduplicated meaningful skill-check awards; layered maps with linked locations and fog projection; NPC personality profiles, conflicts and explicit DM rulings. See docs/CAMPAIGN_CONFIG.md. Map rendering, encounter spawning on new maps, full level-up and complete class features remain unfinished.

## v0.7 — Layered map renderer and encounter spawning
Dependency-free SVG renderer using the projected map, with ground textures, wall courses, rough terrain, cover, furniture, trees, doors, stairs, lighting markers, fog and tokens. See assets/tollhouse-map.svg and campaign/mapped-demo.json. Use `node cli.mjs map campaign/mapped-demo.json > map.svg`. Local maps can spawn validated enemy stat blocks and preserve actors across scene transitions. This is a deterministic map drawing, not generated artwork; illustrated preference is reserved for optional art integration. Full LoS, vertical levels, automatic visibility and dynamic object mechanics remain pending.

### Mobile map previews
The SVG source is formatted one element per line for readable source views. Use the PNG preview at `assets/tollhouse-map.png` when generated; SVG remains authoritative. The preview workflow rasterizes the checked-in SVG using CairoSVG at 2× size. It does not modify campaign geometry or saves.

## v0.8 — Tactical geometry
Opt-in map elevation/obstacles/connectors/visionRadius layers, 3D grid distance, ray-sampled cover and independent sight/effect blocking, stairs and ladders, pathfinding and moveTo/exploreTo transactions, optional BG3-inspired ±2 ranged modifiers at 10 ft difference, automatic geometric vision on configured maps. Old maps retain their original behavior. Elevation is one walkable surface per cell, not stacked floors; falling, flying, jumping, destruction, full lighting and spell area geometry are not yet implemented. Cover is a sampled approximation; creature cover and fine-grained physical shapes remain pending.

## v0.9 — Interactive tactical demo
Run `python -m http.server 8000` in the repository root and open `http://localhost:8000/web/` in a browser. Drag or tap a destination, confirm the path through the real engine, end turns, resolve attacks/reactions and save/load locally. The demo uses pointer events for touch/mouse and no external JS dependency. It is not connected to the private cloud campaign. Native chat drag integration is still pending. See assets/watchtower-map.svg for a deterministic geometry example. Browser interaction has automated Chromium checks; physical touch testing remains pending.

### Environmental interaction
Doors have persistent open/closed/locked state and change collision and both occlusion channels. An adjacent actor may open/close an unlocked door using one free object interaction per turn (additional Utilize actions not implemented). `forcedDrop` resolves a DM-confirmed adjacent ledge displacement, typed fall damage and prone per 2024 rules, not an automatic shove or jumping implementation. Source: https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary . The browser now renders a ghost token while dragging before confirmation.

## Isometric map view
The browser demo now defaults to a 2.5D isometric projection, with an optional overhead toggle. Raised platforms, wall faces, stairs, obstacles and tokens derive from the same projected map and movement state. Click/drag picking uses data coordinates on SVG faces. See assets/watchtower-isometric.svg and the mobile PNG artifact when generated. This is a depth-sorted 2D renderer, not stacked-floor 3D; browser/touch QA remains pending.

## Modular scene assets
16 reusable asset definitions; `editScene` batches place, transform, duplicate and remove operations outside combat with explicit DM approval. Integer grid footprints, 90-degree rotation, height resizing, deterministic collision/cover/elevation compilation and door-state synchronization. Stairs connect adjacent 5-ft elevation steps; overlaps and edits beneath occupied actors are rejected. No arbitrary continuous collision meshes or stacked floors. Asset instances are stored in campaign maps. Private DM commands are not authenticated network requests.

## Lightweight 3D modular tabletop
Serve repository root with `python -m http.server 8000` and open `/web/board.html`. Native WebGL, orthographic orbit/tilt/pan/zoom, low-poly procedural reusable mesh catalogue, depth-tested face picking, local player movement and DM asset editing. The fictional Ashen Gate example uses persistent asset transforms and compiled tactical geometry. The local DM toggle is not authentication; multiplayer/private save bridge and browser QA remain pending. Visual detail is intentionally simplified; wall and object collision occupies grid cells, not precise mesh outlines. Use `node board-test.mjs` for pure scene/projection tests.

DM asset dragging now has Move and Resize footprint modes; height is editable in feet. The asset anchor stays fixed when resizing. Both modes preview numeric transforms and require Apply to commit. Browser QA workflow uses headless Chromium and uploads screenshot evidence; inspect the workflow before claiming it passed.

## DM reference catalogue
Offline searchable SRD 5.2.1 library imported from a CC BY 4.0 community transcription. Counts: {"monster":330,"magic-item":260,"spell":339,"weapon":38,"armor":13,"gear":81}. See `data/srd/manifest.json` for provenance and limitations, `catalogue.mjs` for query and dice APIs, and `/web/catalogue.html` for reference browser. Entries are reference-only; full source audit, direct combat actions, item effects, supplemental data and equipment subentries remain pending. No commercial sourcebook text is bundled. Consult the full source before applying a conditional attack. Dice roller is separate from authoritative combat and not a saved transaction.

Catalogue taxonomy: weapons/ammunition and armour/shields include magical versions; magical status, rarity and attunement are independent filters. Other items are grouped as potions, rings, rods, staffs, wands, scrolls or wondrous items. Stable reference IDs are unchanged; embedded summon records are linked to their parent item. Animal action section import repaired. The manifest supersedes older count summaries.

Initial catalogue-to-encounter bridge: monsterTemplate supports Bandit, Guard and Skeleton from the imported references, with their simple melee/ranged actions, long range disadvantage, initiative/save modifiers, source IDs and typed defenses. It refuses other monsters rather than silently omitting conditional effects. Spawn the returned template using the revision-checked spawnEncounter command. It is not a complete rules audit (ammunition/weapon handling, equipment loot, size and more complex actions remain manual). 

## Optional content / Homebrew
`artificer-expanded` registers the revised Artificer and six subclass references as a campaign-selectable Homebrew pack. Published provenance is retained (Eberron 2025; Reanimator in Ravenloft 2026). Use `homebrewPack` with `enabled:true`, `pack:'artificer-expanded'`, `playerApproved:true` outside combat before drafting. The draft lists all six options. Pack enablement adds reference sources and does not pretend mechanics are automated; disabling the pack does not revoke independently enabled sourcebooks or existing references. No full proprietary text copied. The supplied Classes index is a discovery link, not a blanket import of every linked page.

Optional-content browser: `/web/homebrew.html`. Preview pack enablement and navigate source references; actual campaign changes use `homebrewPack`. Pack-owned references become inactive when disabled; independently registered references remain available. Existing sourcebook enablement remains unchanged.

## Character import
Reviewed canonical JSON (`campaign/character-import-example.json`) and a conservative D&D Beyond JSON review adapter are supported by engine.importSpec, engine.ddbReview and engine.importComparison. The initial `importCharacter` transaction requires explicit player and manual-mechanics approval and refuses to replace an existing character. Imported values are snapshots, not a character-legality audit. Multiclass mixed hit dice, multiclass spellcasting and Pact Magic are blocked from activation; class features and magical item effects remain manual. PDF and URL import are not yet integrated. Never commit real character data to this public repository. Expanded Artificer is officially supplemental; historical pack identifiers remain compatible.

Character import UI: serve the repo locally and open `/web/import.html`. Review user-supplied JSON or fictional example, validate final canonical values and explicitly initialise a separate downloadable demo save. No upload or third-party endpoint access. For PDF export, use D&D Beyond's character header export, then `python -m pip install pypdf` and `python tools/extract_sheet_pdf.py character.pdf > character-review.json` to extract fields/text locally; inspect the sheet and manually populate the reviewed canonical format. This utility does not map PDF fields to authoritative stats, and has not been tested against a real D&D Beyond export. Direct URL import and existing-campaign reimport/merge remain pending.

### PDF export compatibility update
The local extractor now reads both the document AcroForm registry and page-level widget annotations, including exports that lack an AcroForm registry. It normalizes inconsistent whitespace in field names, retains conflicting field values for review, parses character stats, attack rows, equipment, attunements, spell rows and slot headers, and retains raw fields. It does not invent current HP, spent resources or prepared spell choices, automatically merge repeated inventory rows, or convert the result to a playable save. The import UI accepts the resulting review JSON. Run `python tools/test_extract_sheet_pdf.py` with pypdf installed. Real-sheet validation was performed privately; the checked-in test is synthetic. Never commit real character data or extracted reviews.

## Player-owned companions
`registerPet` creates a persistent actor linked to its player owner. Steel Defender uses revised 2025 Battle Smith owner-derived HP, AC, attack, repair and proficiency; explicit `syncPet` and combat entry refresh stats, preserving damage and spent hit dice. Generic custom pets use reviewed stats and action policy. Owned pets are excluded from autonomous NPC proposals and require player approval for movement/actions/reactions. Combat currently uses a phase immediately after the owner (shared initiative; not fully interleaved). `commandPet` spends the owner's bonus action, default Dodge if unused; `petRepair` supports Steel Defender healing; `petTransfer`, `petAttune`, `petUpgrade` track separate ownership and manual upgrades. Deflect Attack, Extra Attack substitution, full interleaving, revival, custom item effects and browser token controls remain pending. No real character data is included.

Owned companion sheet: `/web/pets.html` loads private campaign JSON and displays individual owner-linked stats, items, attunement and manual upgrades. Player controls issue revision-checked movement, command, attack, Dodge, Repair, opportunity reaction and end-phase transactions. Download the revised private save to continue elsewhere. The companion sheet and board can share a local campaign in the same browser origin. It is not authenticated or synchronized across devices; independent physical touch QA remains pending.

### Shared owner/companion turn
New combats create a shared turn group for each owner and owned companions. `focusCompanion` with player approval switches between available actors without resetting action, movement, bonus or reaction budgets. Ending an actor's phase closes that actor; the next initiative entry starts only once the group finishes. Existing saves with older sequential combat remain supported. Deflect Attack and attack substitution remain separate work.

Battle Smith level 5: normal weapon Attack action allows two attacks; commandRend trades one for the defender's Rend (not Repair), preserving the owner's bonus action. Deflect Attack opens a saved pre-roll player decision on eligible ordinary attack actions, spending the pet's reaction only on acceptance. Opportunity and spell attack interrupts are not yet wired, and the implementation currently filters hostile attackers. See tests for scope.

3D board now supports selecting and dragging owned companion tokens, shared-turn focus, command/Rend substitution, self-Repair, Dodge and Deflect Attack decisions. The fictional companion demo is selectable separately from the original castle example; it is not a real player save. Private live campaign synchronization remains pending. Browser regression verifies actor selection and companion movement; physical touch QA pending.

Shared-turn focus and Deflect Attack prompts are also available on the standalone companion sheet. Browser CI verification is separate from engine tests.

## Adventure modules
Published campaign registry, private source-linked branching module format, review gate, progress ledger, discovery projection and adaptation log. See docs/ADVENTURE_MODULES.md. Curse of Strahd and Descent into Avernus are registered but not playable from their source until the DM has authorized source access and prepares nodes. Heliana Parts 1 and 2 registered as optional third-party references; no harvesting automation yet.

## Critical Role / Exandria
Opt-in packs: Wildemount (Wizards, 7 reference entries), Tal'Dorei Reborn (Darrington Press, 9 subclass references), Blood Hunter (Matthew Mercer, class and 4 orders). All 21 entries are unreviewed legacy references; neither 2024 conversion nor character creation or automated features are implied. Call of the Netherdeep plus four Wildemount starter adventures added to the adventure registry. Frozen Sick has a public source; all need scene review and private module preparation before play. Netherdeep's source articles describe levels 3–12; the current store describes advancement through 13. Registry uses 3–12 for adventure play, final advancement may be to 13. No proprietary source prose bundled.

Central 5.5e compatibility resolver: eligibility, availability and automation are distinct. Expanded core replacement/rename index; reviewed legacy-origin conversion; early subclass unlock floor; source opt-in and official precedence. See docs/SOURCEBOOKS.md and data/compatibility/replacements.json. Reference-only features still require authorized source review, and full spell/monster/item/feat replacement coverage remains pending.

Expanded compatibility index: all 1,059 independently selectable SRD catalogue records linked, official conversion-guide monster/item renames and suggested substitutes, selected feat mappings. Character source review and optional provenance enforcement for encounter/loot/cast transactions. Unresolved character source references require explicit manualSourceApproved acknowledgement; no silent source substitution. Full commercial catalogue and universal mechanical automation remain outside current coverage.

Import UI displays source-review findings and allows explicit opt-in sources or separate acknowledgement of unresolved references. Tagged transfers preserve provenance and source-profile changes reject disabling sources of tagged owned items/actors. Browser verification pending.

Source access manifest: 44 requested/previously requested titles, 10 publisher indexes verified, selected heading references and explicit missing-content status. `source-locator.mjs` formats section-based citations without claiming access. Commercial prose and private adventure trees are not bundled.


### Optional experimental chat rules

See [Chat play](docs/CHAT_PLAY.md#optional-experimental-creation-and-exploration-rules)
for explicit custom-origin choices, house-rule rolled scores, bounded
Warlock/potion/Guidance actions and the original peaceful Waypost route.
The optional [offline dice tray](docs/DICE_TRAY.md) accepts physical or
browser roll results for reviewed exploration checks. These extensions are
not full published-book automation. Fictional CLI and browser regressions
verify the supported slice; they do not establish a completed live-player
campaign or hosted chat-service integration. Private campaigns stay outside
the repository.

Experimental chat-first player-trusted default weapon attacks, Fire Bolt and single-beam Eldritch Blast now use revision-bound raw d20 and damage dice (see [dice tray guide](docs/DICE_TRAY.md)). DM-requested ordinary saving throws also accept authoritative raw dice and record the result, without applying any unreviewed consequences. Multi-beam spells, other spell effects, reactions, concentration/death saves and initiative remain outside those paths.

### Chat combat movement options
Use a player-approved `{"kind":"dash"}`, `{"kind":"disengage"}`, or `{"kind":"stand"}` on the player character's active turn. Dash spends the normal action to add movement; Disengage spends it to prevent ordinary opportunity attacks for the turn. Neither moves the token: use the existing move intent separately. Standing from prone uses half speed from the remaining movement budget rather than the action. These use the existing grid engine, not bonus-action class features or companion commands. The normal Dodge action uses `{"kind":"dodge"}` (or the explicit controlled companion actor); the saved player HUD marks active Dodge until it expires. Native attacks by a visible attacker have disadvantage, and eligible Dexterity saves have advantage. A blinded defender does not get Dodge disadvantage against an unseen attacker in the supported visibility model; incapacitated or speed-zero actors have no Dodge benefit, and flags clear at combat boundaries. Unsupported senses and special class features remain manual.
