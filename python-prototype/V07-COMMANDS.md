# v0.7 command quick reference

Commands are JSON journal operations. Use the browser Advanced commands panel or `python campaign.py SAVE.sqlite3 apply 'JSON'`. Use GM confirmations only after reviewing actual circumstances. Most examples assume actors or records from the corresponding demo. A failed command leaves state unchanged. For arrays use the atomic `batch` operation.

## Session and social interaction

```json
{"op":"persona_set","id":"ness","traits":["patient","curious"],"voice":"Warm and direct","goal":"Protect the crossing","fear":"Arriving too late","gm_confirmed":true}
{"op":"memory_add","key":"river_hint","text":"A route lies beside the gate.","knowers":["ferryman"],"visibility":"private","gm_confirmed":true}
{"op":"memory_reveal","key":"river_hint","by":"ferryman","to":["ness"],"gm_confirmed":true}
{"op":"dialogue","id":"ferryman","participants":["ness"],"visibility":"private","text":"Look beside the gate.","gm_confirmed":true}
{"op":"social_check","id":"rowan","npc":"ferryman","skill":"persuasion","dc":12,"proficiency":1,"success_delta":10,"failure_delta":-2,"reason":"Offer of aid","gm_confirmed":true}
{"op":"session_close","visibility":"party","text":"The crossing has been restored.","gm_confirmed":true}
```

Use `memory_reveal` with `party:true` for public disclosure. GM-only memories are not revealable through a character. `GET /api/perspective?id=ness` retrieves the character perspective in the GM-only console. Public personas show voice and traits; full goals/fears/boundaries are GM-context data. The character perspective is not an authentication boundary. Social relationship scores are an original narrative metric, not an official D&D mechanic.

## Combat and class commands

```json
{"op":"auto_run","limit":12,"gm_confirmed":true,"gm_visibility_cover_confirmed":true,"gm_components_confirmed":true}
{"op":"reaction_move","id":"rowan","path":[[2,3],[1,3]],"reactions":{"scav1":"Club","scav2":null},"gm_confirmed":true}
{"op":"enable_combos","id":"rowan","profiles":{"Dagger":{"weapon":"Dagger","ability":"dex","mastery":true},"Shortsword":{"weapon":"Shortsword","ability":"dex","mastery":false}},"gm_confirmed":true}
{"op":"light_sequence","id":"rowan","weapon":"Shortsword","extra_weapon":"Dagger","target":"scav1","extra_target":"scav1","gm_clear_and_visible":true,"gm_confirmed":true}
{"op":"cleave_attack","id":"rowan","weapon":"Greataxe","target":"scav1","extra_target":"scav2","gm_clear_and_visible":true,"gm_confirmed":true}
```

Check `weapon_combo.py` for exact supported weapon/profile prerequisites. The model never chooses reaction policies automatically. Confirm reach, visibility, cover, and all omitted features yourself.

```json
{"op":"enable_advanced_class","id":"monk","gm_confirmed":true}
{"op":"monk_bonus","id":"monk","choice":"flurry","focus":true,"targets":["scav1","scav1"],"gm_unarmored_monk_weapons":true,"gm_clear_and_visible":true,"gm_confirmed":true}
{"op":"monk_bonus","id":"monk","choice":"patient","focus":true,"gm_unarmored_monk_weapons":true,"gm_confirmed":true}
{"op":"sorcery_convert","id":"sorcerer","mode":"to_slot","slot":2,"gm_confirmed":true}
{"op":"sorcery_convert","id":"sorcerer","mode":"to_points","slot":1,"gm_confirmed":true}
{"op":"bard_inspire","id":"bard","target":"rowan","gm_can_see_or_hear":true,"gm_confirmed":true}
{"op":"inspired_test","id":"rowan","test":"check","ability":"wis","skill":"perception","dc":14,"proficiency":1,"use_on_failure":true,"gm_confirmed":true}
{"op":"bard_slot_recovery","id":"bard","slot":1,"gm_confirmed":true}
```

First enable the corresponding base single-class engine using `enable_class`. Sorcerer requires `sync_slots:true`; do not multiclass. `short_rest` may explicitly request `sorcerous_restoration:true` for an eligible Sorcerer. Monk strikes use normal unarmed damage or approved force from level 6, not grapple/shove. Bard inspiration supports a single check/save operation with optional spend on failure; not a general attack or reaction interception.

## New spell templates

The `cast` command still requires executable loadout, components and clear path. Area spells require exactly the computed affected targets (including allies), `gm_area_confirmed:true`, and cardinal/diagonal direction for cone or line, or `center` for Shatter. Example:

```json
{"op":"cast","id":"caster","spell":"Burning Hands","slot":1,"direction":[1,0],"targets":["enemy"],"gm_area_confirmed":true,"components_ok":true,"clear_path":true}
```

Shatter needs approved creature types; Ray of Sickness requires `gm_poison_condition_confirmed:true` and explicit immunity adjudication. Disintegrate and Power Word Kill require visible targets. All eight new spells have limited creature-target effects; see `spell_v07.py`. Citations are stored with spell results (SRD pages).

## Equipment and progression

```json
{"op":"gear_enable","id":"rowan","base_speed":30,"armor_training":["Heavy Armor","Shield"],"gm_confirmed":true}
{"op":"gear_trade","id":"rowan","mode":"buy","name":"Dagger","quantity":1,"gm_stock_confirmed":true,"gm_confirmed":true}
{"op":"gear_trade","id":"rowan","mode":"sell","name":"Dagger","quantity":1,"unit_cp":80,"gm_price_confirmed":true,"gm_stock_confirmed":true,"gm_confirmed":true}
{"op":"gear_equip","id":"rowan","armor":"Chain Mail","shield":true,"weapon":"Longsword","gm_proficient":true,"gm_standard_ac":true,"gm_replace_profile":true,"gm_confirmed":true}
{"op":"party_rest","kind":"short","actors":["rowan","ness"],"hit_dice":{"rowan":1},"gm_uninterrupted":true,"gm_confirmed":true}
```

Trade is outside combat; default buy price is SRD list price, default sale is half, adjusted price requires GM confirmation. No sale or transfer of last equipped copy. Gear equip is full managed loadout replacement, not a single-slot edit; use null to unequip. For another scenario, `scenario_rotate` takes a validated new `definition` and requires terminal current scene. Consult `demo_v07.py` for a complete example. Planner endpoint `/api/encounter-budget?levels=3,3,3,3&difficulty=moderate` returns candidates and limitations.

## Optional model exchange

Manual browser exchange is entirely offline until you copy data elsewhere. The CLI adapter supports an explicitly approved outbound API request. Choose an available model ID from your own API account. These are shell command templates; use an actual model ID and exact checksum.

```sh
python model_adapter.py demo-v07-playable.sqlite3 preview --model MODEL_ID --intent 'Ask about the crossing' --output preview.json
```

Inspect `preview.json` (includes GM-only context). Set `OPENAI_API_KEY` securely in your local environment, not in this file or chat. If you approve the exact payload:

```sh
python model_adapter.py demo-v07-playable.sqlite3 generate preview.json --checksum EXACT_CHECKSUM --approve-outbound --output reply.json
```

The returned `reply.json` contains the inner `proposal` and its review. Extract only `proposal` into the browser proposal field; review and approve again before committing. No remote request is made by the browser. The adapter never executes the returned commands and refuses stale/altered previews, invalid replies and unsupported operations. Live API access was not tested; billing and retention depend on the external service.

SRD 5.2.1 CC-BY-4.0 attribution: see `srd/ATTRIBUTION.txt`.
