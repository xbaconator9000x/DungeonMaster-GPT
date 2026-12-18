# DungeonMaster GPT v0.4 — offline mechanics vertical slice

An executable Python 3 prototype layered on the v0.3 source-aware retrieval catalog. No network, API, external Python packages, or proprietary source archive bundled. Keep the original authorized corpus separately. This is **not** a complete 2024 rules implementation or autonomous DM.

## Quick start

Extract the release, open the directory in a terminal, then run:

```sh
python demo.py my-campaign.sqlite3
python campaign.py my-campaign.sqlite3 state
python campaign.py my-campaign.sqlite3 verify
python campaign.py my-campaign.sqlite3 journal
python campaign.py my-campaign.sqlite3 apply '{"op":"note","text":"Next session: visit the village."}'
python -m unittest -v test_mechanics test_tables
python test_engine.py --archive /path/to/DungeonMaster-Corpus-v2.zip
```

Choose a new filename for each demo run. An already-executed example campaign (`demo-campaign.sqlite3`) and its event transcript (`demo-results.json`) are included. Replay uses per-event seeded pseudorandomness, records outcomes and state hashes, and rejects stale revisions when `--revision` is supplied. This is reproducibility and accidental-corruption detection, not a cryptographic anti-cheating scheme; anyone with local write access can modify the database. Use an unpredictable seed for games if desired; the seed is stored locally. Back up the SQLite file when no writer is active. Journal schema is version-specific; no migration/recovery tooling yet.

## Implemented modules

- `mechanics.py`: GM-supplied combatants, six abilities, ability modifiers, proficiency, checks, saves, XP thresholds, initiative, action/bonus/reaction budgets, movement on a square grid, wall and difficult terrain checks, dash/dodge/disengage, stand, basic single attacks, manually confirmed opportunity attacks, cover modifiers, criticals, typed damage, resistance/vulnerability/immunity, temporary HP, basic death saves, stabilization, concentration saves, exhaustion, rests, spell slots, four executable spells, inventory and gold ledger, campaign notes and clock.
- `campaign.py`: SQLite campaign state, atomic command transactions, optimistic revision checking, deterministic replay and journal inspection. `apply` takes a single JSON command; rejected commands do not alter the database.
- `bridge.py`: exact-source lookup, SRD page retrieval, and optional verified local JSON record access. A source mismatch never substitutes a different edition. The local record requires the user's authorized archive and a matching SHA-256. No external archive text is included in this release.
- `srd_tables.py`, `srd_tables.json`: structured partial core traits for 12 classes, base traits for 9 species, 4 backgrounds, 38 weapons and 13 armor/shield records. Rebuild from existing SRD page database with `python srd_tables.py`. Weapon masteries/properties are recorded but not automatically executed.
- `character.py`: level-1 character draft with standard-array/point-buy validation, background ability increases, class hit die and saving throws, base speed, HP, armor AC, and selected attack profiles. The GM must confirm training/proficiency and finish remaining class, species, equipment and feat choices. This is not a complete legality validator. `python character.py sample-character.json`.
- Original v0.3 catalog, inventory and SRD search retained; `RETRIEVAL.md` explains their coverage.

## Exact-source retrieval

```sh
python bridge.py 'Fire Bolt' --category spell --source SRD5.2.1
python engine.py resolve Fireball --category spell --source XPHB
python bridge.py Fireball --category spell --source XPHB --archive /path/to/DungeonMaster-Corpus-v2.zip
python engine.py gaps --category item --limit 20
```

A returned SRD page is a page locator, not an automatically executable definition. Only the four explicitly implemented spells can be cast by this engine: Fire Bolt, Sacred Flame, Cure Wounds and Healing Word. Their attack/save, level scaling, healing, action and spell slot rules are implemented for creature targets. GM confirms visibility, clear path, components, spell eligibility and exceptional effects.

## Command examples

After `python campaign.py game.sqlite3 init --seed myseed`, use `campaign.py game.sqlite3 apply` with a JSON object:

```json
{"op":"create","id":"hero","name":"Hero","team":"party","scores":{"str":16,"dex":14,"con":12,"int":10,"wis":12,"cha":10},"hp":12,"ac":15,"position":[1,1],"attacks":{"Blade":{"bonus":5,"damage":"1d8+3","type":"slashing","range":5,"long_range":5,"ranged":false}}}
```

Other commands (`id` is actor ID):

| op | Required / notable fields |
|---|---|
| create | id, name, team, scores, hp, ac, position; optional level, speed_ft, pc, attacks, spell_ability, spells, slots, save_proficiencies, resist, immune, vulnerable, hit_die, proficiency |
| terrain | walls and difficult arrays of [x,y], before combat |
| start | optional initiatives dict, optional tie_order containing all living actors |
| next / end | no fields; GM advances/ends combat |
| move | id, path; possible opportunity triggers must be resolved or declined by GM; gm_resolved_reactions=true acknowledges that |
| attack | id, target, weapon, clear_path=true; optional cover=0/2/5, adv, dis, visible, seen |
| opportunity | id, target, weapon, gm_trigger=true, clear_path=true |
| cast | id, target, spell, components_ok=true, clear_path=true; optional slot, visibility and roll modifiers |
| dash / dodge / disengage / stand | id |
| check / save | id, ability, dc; optional adv, dis, extra; check also proficiency=0/1/2 |
| damage / heal / temp | id, amount; damage also type; temp optionally replace=true |
| condition | id, condition, optional apply=false to remove |
| exhaustion | id, level |
| concentrate | id, effect (name or null); GM adjudicates duration |
| stabilize | id, gm_confirmed=true |
| short_rest | id, dice; GM confirms uninterrupted rest |
| long_rest | id, completed_at_minute; GM confirms uninterrupted rest and eligibility |
| inventory | id, name, delta |
| gold / xp | id, delta for gold / amount for XP |
| note / clock | text / minutes |

Use `--revision N` after the apply command to reject changes based on stale state. `visible` means attacker sees target; `seen` means target sees attacker. Provide explicit situational inputs. GM-only operations are not authenticated; do not expose this CLI to untrusted players as a server.

## Scope and limitations

- No fully automated class/subclass feature effects, species traits, feats, multiclassing, spell preparation/eligibility, magic items, monster special actions, Extra Attack, multiattack, weapon mastery, ammunition, stealth/LOS, area shapes, larger token sizes, vertical movement, AI NPC decisions, map import, full concentration duration/condition sources, or encounter balancing yet. Some conditions have mechanical effects; context-dependent ones need GM input. Grid movement is deliberately conservative: other occupied squares block movement; GM handles special movement. No autonomous opportunity reaction scheduler; GM supplies triggers. Default initiative ties use actor IDs unless explicit order given. Surprise and grouped initiative can be supplied as GM totals; no automatic detection.
- Rest support assumes the standard rest duration, not special species/class rest rules. Time and interruption adjudication are GM responsibilities. Stable-character automatic recovery, nonlethal knockout, automatic first aid, additional class recharge resources and advanced damage adjustments remain manual. XP indicates eligible level, not automatic leveling. There is no full gameplay UI yet. The example uses synthetic, original actors and does not claim to simulate a specific published adventure.
- Expansion item/class/subclass/species definitions remain outstanding; no new proprietary data acquired. The 99 source-file / 36,261 pointer checks in the legacy suite are integrity and navigation checks only. The 76 extracted SRD table records are partial fields, not all full definitions. No external distribution permission for the corpus is assumed. The release contains metadata pointers and SRD material, not copies of the commercial sourcebooks.

## License / attribution

See `srd/ATTRIBUTION.txt`. SRD-derived data and rule implementations are adapted from SRD 5.2.1 under CC-BY-4.0. Changes include extracted and normalized tables, converted prices, derived rules calculations and executable implementation. The source text remains separately identifiable in the SRD index. The original expansion archive is not bundled; only use authorized materials.
