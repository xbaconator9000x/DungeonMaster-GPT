# DungeonMaster corpus entity inventory

Local metadata and source pointers; no copied rule descriptions or sourcebook files. Use only with material you have permission to process. The inventory does not establish copyright permissions. The separately supplied SRD index is not merged into this database.

## Build

`python build_inventory.py /path/to/DungeonMaster-Corpus-v2.zip --out entity_audit`

Python standard library only. No network requests. Rebuilding replaces inventory.sqlite3 in the output folder. Original ZIP is read-only.

## Query

Open inventory.sqlite3 with SQLite. Example:

```sql
SELECT category,name,source,parent,status FROM entity_status WHERE name LIKE '%Fireball%';
SELECT e.name,l.kind,l.file,l.pointer,l.section FROM entities e JOIN locations l ON e.id=l.entity_id WHERE e.name_key='fireball';
```

Pointers are RFC 6901 JSON pointers into files inside the original archive. `structured_record` means a named top-level record exists; no claim of full rules validation. `reference_only` means no exact key match to a top-level record; `unspecified_source` means no source was given and the tool did not assume one. Aliases, alternate spellings, subclass short/full names and edition conflicts are not resolved. Complex inline class/subclass feature and deity tags are excluded, as are untagged prose-only definitions. This is not a complete index of all game options, nor a playable rules engine. No cross-source SRD mapping yet.

`audit.json` reports counts and hash checks; `tests.json` records pointer and sample retrieval tests for the supplied corpus.
