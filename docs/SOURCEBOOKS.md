# Sourcebook and compatibility policy

The 2024 rules are authoritative; SRD 5.2.1 supplies redistributable base content. The engine now exposes a source registry (sourceCatalog()), a default campaign profile, validated source selection and versioned per-option provenance. **Catalogued is not implemented.** Official supplements are eligible for consideration, not mechanically enabled simply because their title is present. Paid books remain reference-only unless the relevant lawful source material is available for adjudication; do not copy commercial book text or full datasets into this public repository. Private option records contain source, edition/version, locator and review status, not full copyrighted prose. Verify access and the exact current rule before adjudication.

## Priority catalogue

Core: Player's Handbook 2024, Dungeon Master's Guide 2024, Monster Manual 2025, SRD 5.2.1.
Broad supplements: Xanathar's, Tasha's, Monsters of the Multiverse, Fizban's, Bigby, Book of Many Things.
Current revised supplements: Forgotten Realms: Heroes of Faerûn, Eberron: Forge of the Artificer, Ravenloft: The Horrors Within, Arcana Unleashed.
Setting-dependent references: Forgotten Realms: Adventures in Faerûn, Eberron: Rising from the Last War, Van Richten's, Planescape, Dragonlance, Ravnica, Theros, Strixhaven. Enable setting-specific rules when appropriate, not globally by default.

## Precedence and limitations
Use the newest verified official version of each option, not a blanket ban on old books. Older unrevised options can be adapted to the revised core. Ignore old species ability increases; use background increases; adapt old backgrounds according to PHB chapter 2. Subclasses use revised class progression; verify any adaptations case by case. Never import optional class features, setting-specific feats, or house rules automatically. No UA or third-party rules by default. Known replacement mappings are deliberately limited to a small reviewed set (Artificer, Orc, Goliath, Champion and Evoker); catalogue order is not a comprehensive replacement table. Same-year versions require review. A missing current record blocks older explicitly superseded versions. Manual-verified means reference is available, not executable. Engine code changes and regression tests are required before a mechanic may be reported as automated.

References:
- https://www.dndbeyond.com/posts/1819-d-d-adventurers-league-update-for-the-2024-core (compatibility guidance, used as guidance not an obligation to follow organized-play rules)
- https://www.dndbeyond.com/changelog/ (legacy and revised options)
- https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character
- https://www.dndbeyond.com/sources/dnd/br-2024/character-origins
- https://www.dndbeyond.com/sources/dnd/au
- https://www.dndbeyond.com/sources/dnd/rthw

## Runtime
`engine.rulePolicy().defaultProfile()`, `validateProfile(profile)`, `select(profile,key)`. Change via rulesProfile transaction outside combat with explicit player approval. No actual option payload execution from save data. `characterDraft(input)` derives level-one scores, proficiency, HP, save proficiencies and background feat from standard array or point buy for 12 core classes, 9 SRD species and 4 SRD backgrounds. It deliberately does not create a playable character until species traits, proficiencies, equipment, feats and class features are implemented and validated. Draft transaction preserves the current PC. Old v0.1 saves without rules remain readable; initialize policy explicitly before changing it.

Artificer is now available as a level-one draft from efoa, with five subclass identifiers and Intelligence casting metadata. Full active class features remain pending. See official published overview https://www.dndbeyond.com/posts/2106-whats-new-with-the-artificer-in-eberron-forge-of .

### Expanded Artificer optional pack
See `data/homebrew/artificer-expanded.json`. User-requested Homebrew category is a table-level classification, not a claim that published content is fan-created. Seven references: revised Artificer plus Alchemist, Armorer, Artillerist, Battle Smith, Cartographer and Reanimator. Reanimator belongs to Ravenloft: The Horrors Within (2026), not its 2025 UA draft. Exact supplied Reanimator page could not be fetched; published existence confirmed at https://www.dndbeyond.com/sources/dnd/rthw . Other source pages were available via search indexing. All entries remain reference-only until individual mechanics are audited. No bulk commercial rules text is bundled. The class index is registered for later reviewed additions.

Classification correction: Expanded Artificer is officially published supplemental content, not homebrew. Existing homebrewPacks and homebrewPack identifiers are legacy internal API names retained for compatibility; category is now supplemental. No source text licensing changes.

Heliana's Guide to Monster Hunting Parts 1 and 2: published third-party references (hgtmh1/hgtmh2), opt-in via rules profile. Oozekin source Part 2. No commercial text imported, no automatic species/harvesting/crafting features yet.

Critical Role: `egtw` official setting, `cotn` official adventure, `tcsr` published third-party setting, `crbh` partnered class. Pack IDs wildemount, taldorei-reborn, critical-role-blood-hunter are independently opt-in. Reference entries do not enable unsupported mechanics or additional character classes. Review revised equivalents and legacy feature timing before use; never silently substitute third-party rules.

## Central compatibility resolver
`rulePolicy().compatibility(profile,key,source)` separates rules eligibility from source availability and automation. Unrevised enabled older options are eligible by default pending exact replacement/source review; approved third-party options remain explicitly third-party. The replacement index covers the 12 core classes, 48 PHB subclasses, 10 species, 16 backgrounds, selected renamed and common spells, and existing revised Artificer mappings. Aliases resolve known renamed subclasses and spells. Official records take precedence over unrelated third-party entries with the same key; do not infer supersession from a matching label alone. SRD equivalents are allowed as revised references. This is not a comprehensive monster/spell/item/feat replacement index. `legacyOrigin` handles reviewed legacy background ASI choices and retained or verified Origin feat, ignoring species ASIs. `legacySubclassLevels` gives earliest unlock level only; exact revised class feature schedule and overlapping features need review. Existing character saves are not automatically rewritten. The resolver is advisory for DM/source selection, not a universal enforcement layer on every character or encounter command. Source: official PHB update, D&D Beyond changelog, Creating a Character sidebar and campaign conversion article; see data/compatibility/replacements.json.

### Expanded catalogue compatibility
The engine index links all 1,059 non-summon catalogue records (two embedded summon records are not independently selectable). Official SRD conversion guide pp. 11–15 supplies renames and recommended substitutes. A same-name revised SRD record is a candidate, not proof of identical identity, especially for third-party material. Suggested substitute creatures are not automatic replacements. Explicit source references can be checked in character import, encounter spawn, loot grant and supported spell cast. Existing untagged saves and custom encounter/loot definitions remain compatible. Character imports with unresolved source names require separate manualSourceApproved acknowledgement; this does not authorize explicitly disabled or superseded source references. No automatic feature execution. The built-in engine does not bundle or index the full commercial source corpus; no claim of exhaustive official coverage.

## Source access and heading citations
`data/sources/access-manifest.json` tracks the requested 43 books/adventures plus Wildemount. The supplied 5etools indexes exposed only their JavaScript-rendered shells to the reader. Ten publisher-hosted contents pages were independently inspected; only selected public heading locators are recorded, not complete chapter trees or commercial rule text. The actual Oozekin and harvesting sections could not be retrieved (inaccessible / marketplace redirect). Use `sourceLocator(manifest,id,headings,{dm})` to format citations by source title and exact section path, not page number. A verified heading never certifies its rule content; inspect the actual authorized source before a ruling. Keep adventure section paths, private source files, and chapter graphs outside public GitHub; do not put spoiler-bearing paths in player HUD. Pending sources remain pending rather than inferred from titles. Source access review is independent of rule eligibility and engine automation.

## Resolve a private entity inventory

Use Python 3.12+ with the inventory ZIP or database on your own machine. The
optional official SRD PDF heading index is also read locally. No web requests,
sourcebook extraction, or changes to a campaign save are made.

```sh
python tools/resolve_entity_inventory.py ~/private/DungeonMaster-Entity-Inventory.zip \
  --srd ~/private/DungeonMaster-SRD-Index.zip --lookup item "Potion of Healing" --source XDMG
```

Without `--lookup`, the command returns aggregate reference counts. Use
`--dm` only for private audits: it includes adventure-linked records and can
show exact file pointers in lookup results. Without it, adventure input folders
and their companion datasets are excluded, and no section locations are printed.
Neither mode emits rule text. Keep input databases and output containing private
locators out of GitHub. This is a local CLI filter, not authentication.

An exact structured record means the named source has a matching key in the
private inventory. An explicit source with no record is never silently replaced.
A source-less reference may be ambiguous or have a single candidate that still
requires review. The output separately lists exact-name, category-scoped matches
to the engine's shipped open SRD catalogue and exact SRD section heading leads
when a heading index is provided. Those candidates are not assertions that
editions are interchangeable. Check `rulePolicy().compatibility()` separately
and consult the source before adjudicating; finding a record does not make
its mechanics executable.

### Coverage and unresolved references across all categories

Run this on the local inventory and official SRD heading index:

```sh
python tools/resolve_entity_inventory.py /path/to/inventory.zip \
  --srd /path/to/SRD-Index.zip --coverage --text
```

Omit `--text` for JSON, including per-category and per-source counts. Add
`--gaps` to JSON mode for a **private** unsolved-reference queue grouped by
status and requested source, with reference frequency and possible SRD
heading/catalogue leads. Add `--dm` locally when the review should include
adventures. Treat the JSON queue as private, even without `--dm`; it can
contain names learned from locally supplied source files.

A definition key includes uncited records. A reference-bearing key may
already have an exact named-source definition, have no definition from the
requested source, or require review (duplicate records, missing/ambiguous
source, a possible match, or an unqualified record). A key is category,
normalized name, recorded source identifier and parent; related editions are
never merged. SRD leads are not edition matches, and no mechanical or rules
compatibility determination is made. No observed SRD match is not evidence
of absence, particularly if an optional evidence input was not supplied.

Named gaps should be worked in batches using authorised structured
definitions for each category and source identifier. Books with narrative
entries or inline references alone do not make those records available.
No chapter text is copied by the audit or the review queue.

### Item coverage and the first reviewed consumable

Run the lookup with `--item-audit --srd /path/to/DungeonMaster-SRD-Index.zip` to
count item references by two independent kinds of open evidence: an official
SRD heading and a same-name structured record in the shipped catalogue.
The buckets are mutually exclusive. The second table counts only references
whose explicitly named source is missing. Use `--dm` only for a private
aggregate across adventure references. No assumption of equivalent rules or
engine automation is made by this report.

The common SRD 5.2.1 Potion of Healing is a reviewed exception in the engine:
`grantItem` with `item:"potion-of-healing"` and
`ruleRef:{key:"gear:potion-of-healing",source:"srd",locator:"gear:potion-of-healing",review:"revised-srd"}`
uses the normal DM-confirmed loot transaction. Then `potion` with
`item:"potion-of-healing"` drinks it, or `target:"ally-id"` administers
it to a living creature in reach (up to 5 ft, no total cover). In combat it
costs one Bonus Action, removes one dose and restores 2d4 + 2 HP capped at
maximum. In older saves, omitting `item` still uses the legacy
`healing-potion` stack. Untagged newly imported items and stronger variants
are not silently treated as the same potion. No paid-book item is enabled.

### Reviewed Healer’s Kit

SRD 5.2.1, **Equipment › Healer’s Kit**: an adjudicated acquisition
uses `grantHealersKit` with `kits:1`, `dmApproved:true`, and a reason.
It adds ten uses with SRD provenance. Uses are pooled as a supply entry
rather than tracking individual kit containers. The `healersKit` command
takes a target at 0 HP that is alive, unstable and within 5 feet. It uses
one supply and, in combat, the user's Action (Utilize). It resets death
save counters, stabilizes the target without a roll and leaves HP at zero.
The save retains remaining uses and stabilization. Passive recovery after
being stable and purchase pricing are not automated by this command.

### Medicine first aid (no kit)

SRD 5.2.1, **Playing the Game › Damage and Healing › Dropping to 0 Hit
Points › Stabilizing a Character**. Use `helpStabilize` with `target`
to attempt a DC 10 Wisdom (Medicine) check. The engine reads Wisdom and
Medicine proficiency from the actor, applies Poisoned disadvantage, and
spends the current actor's Action in combat on either success or failure.
No supply is needed. Success clears death save counters but does not
restore HP. The same five-foot reach and no-total-cover engine gates as
the kit apply; already stable, dead, and conscious targets are rejected
before a roll. Passive recovery after 1d4 hours is not automated.
