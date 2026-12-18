# v0.5 command reference

Use the browser's Advanced commands panel or `python campaign.py GAME.sqlite3 apply '<JSON object>'`. Use `batch` with a JSON array for an all-or-nothing sequence. Commands below are examples, not a complete schema. Use IDs that exist in your game. GM approvals must reflect actual adjudications.

## Campaign and build operations

```json
{"op":"session_start"}
{"op":"location_add","key":"town","name":"Town","description":"GM-authored description"}
{"op":"travel","key":"town","minutes":30}
{"op":"quest_add","key":"q1","title":"Find a key","objectives":["Find it","Return it"]}
{"op":"quest_update","key":"q1","objective":0,"note":"Found the key"}
{"op":"npc_add","key":"keeper","name":"Keeper","personality":"Reserved","goal":"Protect the town"}
{"op":"relationship","key":"keeper","delta":10,"reason":"Helped the keeper"}
{"op":"fact","text":"The door is locked","visibility":"party"}
{"op":"inventory","id":"bran","name":"Key","delta":1}
{"op":"transfer","id":"bran","target":"mira","name":"Key","quantity":1}
{"op":"milestone","key":"quest_done","actors":["bran","mira"],"reason":"Quest complete"}
{"op":"level_up","id":"bran","method":"milestone","milestone":"quest_done","hp_gain":8,"gm_confirmed":true}
{"op":"encounter_reset","gm_confirmed":true}
{"op":"deploy","positions":{"bran":[1,2],"mira":[1,4]}}
```

`encounter_reset` removes all non-PCs and clears encounter terrain/initiative, so confirm outside combat. `level_up` supports `method:"xp"` as well; XP eligibility is checked and the milestone cannot be reused. The character's remaining class choices are GM-managed.

`create_draft` accepts `draft` equal to the JSON structure in `sample-character.json`, plus `id`, `name`, `position`, optional `team`, `spell_ability`, `spells`, `slots` and `gm_confirmed:true`. A partial draft remains partial after spawning. `spawn_srd` requires the GM to confirm stat-header limitations and single-square abstraction; it accepts explicit selected `simple_attacks` and/or `gm_attacks` profiles, and manual damage resistance/immunity/vulnerability lists.

```json
{"op":"spawn_srd","id":"armor","monster":"Animated Armor","position":[6,3],"gm_confirmed":true,"gm_single_square":true,"simple_attacks":["Slam"],"attacks_per_action":2,"immune":["poison","psychic"]}
{"op":"enable_class","id":"bran","class_name":"Fighter","sync_attacks":true,"sync_slots":false,"gm_confirmed":true}
{"op":"update_build","id":"bran","gm_confirmed":true,"changes":{"ac":18}}
```

The imported creature does not automatically receive omitted traits, condition immunities or special actions. Inspect SRD page evidence first. `enable_class` opts into the supported single-class subset; slot sync on Warlock means Pact Magic only, not Mystic Arcanum or multiclassing. Updating build scores, equipment and attacks requires the GM to supply all affected derived fields.

## Combat operations

```json
{"op":"start"}
{"op":"tactical_attack","id":"bran","target":"armor","weapon":"Blade","clear_path":true}
{"op":"attack_sequence","id":"bran","attacks":[{"target":"armor","weapon":"Blade","clear_path":true},{"target":"armor","weapon":"Blade","clear_path":true}],"stop_on_defeat":true}
{"op":"second_wind","id":"bran"}
{"op":"action_surge","id":"bran"}
{"op":"cunning_action","id":"rogue","choice":"dash"}
{"op":"lay_on_hands","id":"paladin","target":"bran","heal":5,"cure_poison":false,"gm_touch":true}
{"op":"next"}
{"op":"npc_turn","id":"armor","gm_confirmed":true,"gm_visibility_cover_confirmed":true}
{"op":"end"}
```

`tactical_attack` and `tactical_cast` add wall geometry checks; original `attack` and `cast` still accept GM-adjudicated clear paths. Movement is a list of adjacent squares, e.g. `{"op":"move","id":"bran","path":[[2,2],[3,3]]}`. The GUI calculates reachable paths. Contextual modifiers, cover, visibility and opportunity attacks are not automatically fully adjudicated. An attack sequence must list valid living targets; if a target dies during the sequence and `stop_on_defeat:true`, the rest are forfeited.

### Executable spells (15)

| Spell | Supported scope |
| --- | --- |
| Fire Bolt, Sacred Flame | Single target attack/save and scaling (v0.4) |
| Cure Wounds, Healing Word | Single target healing and upcasting (v0.4) |
| Ray of Frost | Attack, damage, timed speed reduction |
| Shocking Grasp | Attack, damage, timed opportunity-attack restriction |
| Guiding Bolt | Attack, damage, next-attack advantage and expiry |
| Poison Spray | Ranged spell attack and scaling |
| Inflict Wounds | CON save, half damage on success, upcasting |
| False Life | Self temporary HP, upcasting |
| Lesser Restoration | Remove eligible condition, bonus action |
| Spare the Dying | Stabilisation, level-based range |
| Magic Missile | Explicit dart allocations, upcasting, grouped damage |
| Fireball | GM-confirmed area target set, shared roll, DEX saves and half damage |
| Acid Splash | GM-confirmed area target set and DEX saves |

Examples:

```json
{"op":"tactical_cast","id":"mira","target":"armor","spell":"Guiding Bolt","slot":1,"components_ok":true,"clear_path":true,"visible":true}
{"op":"cast","id":"wizard","spell":"Magic Missile","slot":1,"targets":["enemy1","enemy1","enemy2"],"components_ok":true,"clear_path":true,"visible":true,"gm_no_shield":true,"roll_mode":"shared"}
{"op":"cast","id":"wizard","spell":"Fireball","slot":3,"center":[5,4],"targets":["enemy1","enemy2","ally1"],"gm_area_confirmed":true,"components_ok":true,"clear_path":true,"save_cover":{"enemy2":2}}
{"op":"cast","id":"mira","target":"bran","spell":"Lesser Restoration","slot":2,"condition":"poisoned","components_ok":true,"clear_path":true}
```

The `targets` set of an area spell must be complete as adjudicated by the GM, including applicable friendly creatures; the candidate set is conservative. Shield, burning objects, specialised areas, elevation and nonimplemented spell riders are not simulated. The supported spell list is not a full legal character spell list; GM confirms eligibility.

## Save management

```sh
python campaign.py GAME.sqlite3 verify
python campaign.py GAME.sqlite3 journal
python campaign.py GAME.sqlite3 fork ALTERNATE.sqlite3 --revision 15
python campaign.py GAME.sqlite3 batch '[{"op":"note","text":"New session"},{"op":"session_start"}]' --revision 15
```

Use the current revision, not always 15. The branch is independently replayable and the source journal is not overwritten. Existing destination files are rejected. To back up a live campaign, stop the local server before copying the database, or use `fork` for a consistent journal branch.
