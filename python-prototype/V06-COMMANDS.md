# v0.6 command reference

Commands are JSON objects accepted by `campaign.py DB apply 'JSON'`, the GM console JSON panel, or a validated proposal. Mutations are atomic. Existing v0.5 commands remain available (see COMMANDS.md).

## Combat spells

All use `op: cast`, `id`, `spell`, `components_ok: true`, `clear_path: true`; supply `slot` for upcasting. GM confirms actual components, range, visibility and contextual conditions; some require `visible: true`. All names must be in the actor's executable loadout. The engine validates current turn, available action, spell slot and relevant target properties.

| Spell | Additional fields | Scope |
|---|---|---|
| Bless | `targets` | Up to three, additional target per slot above 1 |
| Bane | `targets`, `visible` | Charisma saves, attack/save penalty |
| Hold Person | `targets`, `visible` | Humanoid types confirmed beforehand; repeated Wisdom saves |
| Shield of Faith | `target` | +2 AC, concentration |
| Guidance | `target`, `willing`, `skill` | Selected skill checks in combat |
| Blindness/Deafness | `targets`, `visible`, `condition` | Repeat Constitution saves |
| Misty Step | `destination: [x,y]`, `visible` | Conservative visible 30-foot teleport |
| Mass Healing Word | `targets`, `visible` | Up to six living targets |
| Heal | `target`, `visible` | HP and listed conditions |
| Mass Heal | `amounts: {actor_id: amount}`, `visible` | Up to 700 total HP |
| Scorching Ray | `targets`, optional `cover_by_target` | One ID per ray; no automatic redirection |
| Blight | `target`, `visible` | GM-confirmed creature type; plants auto-fail |
| Chill Touch | `target` | Melee spell attack, temporary healing prevention |

Examples:

```json
{"op":"cast","id":"ness","spell":"Bless","targets":["rowan","ness"],"components_ok":true,"clear_path":true}
```

```json
{"op":"configure_creature","id":"guard","creature_type":"humanoid","gm_confirmed":true}
```

`configure_creature` is outside combat. `drop_concentration` clears the caster's linked effects. `dispel_effect` accepts `id` (target), `source`, `spell`, `gm_confirmed:true` and applies GM-approved dispelling; it does not automate Dispel Magic's roll or slot. `check` optionally accepts lowercase `skill` for Guidance, with normal ability match. All new timed effects clear at encounter end rather than persist into exploration.

## Weapon masteries, Rogue and potions

```json
{"op":"enable_martial","id":"rowan","gm_confirmed":true,"profiles":{"Longsword":{"weapon":"Longsword","ability":"str","mastery":true}}}
```

Outside combat; the GM validates mastery unlock, weapon proficiencies and accurate attack profile. Six masteries supported. `mastery:false` permits an eligible Rogue weapon profile without mastery. Use `martial_attack` with `id`, `target`, `weapon`, `clear_path:true`, optional `use_mastery`, `sneak_attack`, normal attack modifier fields. Push adds `push_squares` (0–2) and `gm_large_or_smaller:true`. `martial_sequence` accepts `id`, `attacks` array of per-strike specs and `stop_on_defeat:true`. Steady Aim: `{"op":"steady_aim","id":"rogue"}` before movement; no movement afterward. Rogue must already have enabled class engine. Only own-turn Sneak Attack supported; no reaction-based Sneak Attack.

```json
{"op":"potion","id":"rowan","name":"Potion of Healing","target":"rowan","gm_touch":true}
```

Use a stocked exact potion name (including greater/superior/supreme variants). A bonus action is consumed in combat. GM approves access.

## Scene graph and companion automation

- `scenario_load`: `definition` (object in example-adventure.json), `gm_confirmed:true`; requires no current scenario or combat.
- `scene_choose`: `choice`, `gm_confirmed:true`. If a choice requires a check, it creates a pending check and blocks other choices.
- `scene_check`: `id`, `proficiency:0|1|2`, `gm_confirmed:true`; resolves pending check and branch. GM sets proficiency and modifiers.
- `encounter_launch`: `gm_confirmed:true`; loads the current scene's encounter atomically.
- `encounter_resolve`: `outcome:"victory"|"defeat"`, `gm_confirmed:true`; verifies standing actors or requires explicit GM override. Applies scripted consequences and advances the scene.
- `control_mode`: `id`, `mode:"manual"|"companion"|"opponent"`, `gm_confirmed:true`. Manual PCs cannot be automatically controlled without opt-in.
- `automated_turn`: `id`, `gm_confirmed:true`, `gm_visibility_cover_confirmed:true`, optional `gm_components_confirmed:true` to allow approved companion Healing Word, optional `advance:false`. Bounded deterministic combat policy, not complete enemy tactics.

## GM handoff

`gm_protocol.py DB request` generates the context + proposal shape. `review` checks identity and revision, without rolling dice or changing state. `commit` requires the exact review checksum and `--approve`; cannot commit when review notes remain. The engine is the source of truth for actual outcomes. No external GPT calls are implemented. Raw GM commands remain separate from this narrower allowlist.

## Source attribution

SRD pages 90–91 (masteries), 61–63 (Rogue), 112–115, 138–141, 147–150, 159, 162 (spells), 236 (potions). See `srd/ATTRIBUTION.txt` for full attribution. All scenario text is original test content.
