# DungeonMaster GPT — unified retrieval v0.3

## Run locally

Extract this ZIP in a directory. Python 3 with SQLite FTS5 support is sufficient; no network required. The included catalog references the original corpus ZIP rather than duplicating its book contents. Retain that ZIP separately and use only material you have permission to process. The included SRD database and spell-header extraction are CC-BY-4.0; see `srd/ATTRIBUTION.txt`.

```sh
python engine.py stats
python engine.py resolve Fireball --category spell --source XPHB
python engine.py resolve 'Bag of Holding' --category item --source SRD5.2.1
python engine.py lookup Artificer --category section
python engine.py gaps --category item --limit 20
python engine.py read-srd 131
python srd/search.py 'concentration'
python test_engine.py --archive /path/to/DungeonMaster-Corpus-v2.zip
```

Rebuild from the exact original archive and included inventory:

```sh
python engine.py build /path/to/DungeonMaster-Corpus-v2.zip
python spell_cards.py
```

The build checks all recorded file SHA-256 hashes and byte counts before indexing. It writes a temporary database then replaces the catalog after an integrity check. `test_engine.py` without the archive runs nine tests and skips the full pointer/hash test. With the original archive it runs all ten.

## What each result means

- `structured_record`: top-level named local JSON record with an RFC 6901 pointer. May still contain unresolved dependencies.
- `section_pointer`: named book/adventure section; **not** an independent mechanical definition. Its page, where present, is the source JSON's page field.
- `srd_bookmark`, `srd_heading`, `srd_table_locator`, `srd_index_locator`: named page locators, not validated complete mechanical objects.
- `exact_local`: referenced category/name/explicit source/parent matches a local structured record. No source-agnostic default.
- `local_name_candidate` / `srd_name_candidate`: name match only; must not be treated as equivalence or used without a source-selection decision.
- `unresolved`: no indexed same-category name candidate; does not prove the definition is absent from unindexed prose, alternative names, or unacquired data.
- `edition`: 2024 indicates the revised rules family, not necessarily publication year; other sources are intentionally unclassified. Edition compatibility is not inferred.

The `resolve` command returns exact matches and alternatives separately, and never auto-selects an unspecified source. An explicit SRD selection is a page lookup, not a full automated mechanic. `unresolved_references.csv` contains all non-exact reference keys including name candidates; `category_audit.json` breaks down coverage by category. `stats.json` records database counts; `test_results.json` records integration tests.

## SRD spell cards

`spell_cards.py` extracts labelled headers from individual spell pages into `srd_spell_cards.json`. Each includes name, page, school, level, casting time, range, components, and duration first line where found. The 333 complete-header candidates have all four labels present; five are explicitly partial due to page splits. This is heuristic PDF extraction, not an exhaustive verified field parser. Duration may wrap; spell effects, targeting, class eligibility and resource rules are not executable. Verify against the original SRD PDF.

## Limitations and next work

No additional proprietary datasets were fetched or included. The catalog contains metadata and pointers; the separately licensed SRD index contains extracted text. The source archive remains external. Dedicated expansion class/subclass, species, background, feat and item definitions are still outstanding. The catalog does not parse complex class feature tags, reconcile aliases or variants, validate prose or automate gameplay. It is not yet an integrated campaign engine. Open SRD extraction counts are candidate locators rather than completeness guarantees. The archive test verifies local pointers and file integrity, not the correctness of every game mechanic.
