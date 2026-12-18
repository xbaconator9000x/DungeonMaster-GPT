# Local expansion packs

This importer is for **already obtained, user-authorised local records**. It does not download or discover third-party data, and does not establish licensing rights. Keep proprietary records outside the distributable project. A supplied `rights` statement is recorded but not independently verified.

## Original example

```sh
python expansion_packs.py my-packs.sqlite3 import example-expansion.json --confirm-rights
python expansion_packs.py my-packs.sqlite3 stats
python bridge.py 'Flood Ledger' --category item --source LANTERN --packdb my-packs.sqlite3
python local_server.py demo-v05-playable.sqlite3 --packdb my-packs.sqlite3
```

The example file contains three original test records. You can search for the Flood Ledger using category `item`, source `LANTERN` in the browser console. This demonstrates an actual import/retrieval path, not an executable magic item effect.

## Schema

A pack has `format: "dm-expansion-1"`, `id`, `version`, `rights`, and `records`. Each record has `category`, `name`, `source`, optional `parent`, `edition`, `citation`, and a nonempty `definition` object. Example:

```json
{"format":"dm-expansion-1","id":"my-original-pack","version":"1.0","rights":"Original material created by the GM","records":[{"category":"item","name":"Example Token","source":"MYGM","edition":"homebrew","citation":"GM campaign notes","definition":{"description":"An original quest token."}}]}
```

Supported categories: items, classes, subclasses, class features, subclass features, species, subspecies, backgrounds, feats, optional features, conditions, actions, vehicles, traps, hazards, spells, monsters, rules, weapon masteries. Canonical category keys are singular with underscores for compound terms. `SRD5.2.1` is a reserved canonical source ID.

## Convert supplied local structured JSON

For local files containing recognised top-level entity arrays (e.g. `item`, `class`, `subclass`, `race`, `feat`), the `import-local` command can convert explicitly selected sources. It filters the supplied files using an exact source allowlist, preserves the original definition object and records a file/JSON-pointer citation. Example with entirely fictional source `MYGM`:

```sh
python expansion_packs.py my-packs.sqlite3 import-local local-items.json local-classes.json --id my-original-pack --version 1.0 --rights 'Original material created by the GM' --source MYGM --edition homebrew --confirm-rights
```

Do not use a single edition flag for mixed-edition sources; import separate packs where required. Entries without explicit identity are excluded and counted. Conflicting duplicate identities cause the import to stop. Shared file entries from unselected sources are excluded. Some datasets have nested/inherited definitions or other schemas; those need a dedicated adapter. No data is inferred from unresolved references.

## Conflict policy

Same pack ID and version with byte-equivalent normalized content is idempotent. Different content at the same version is rejected. Multiple versions claiming one exact source/name/parent return an ambiguity rather than silently using a different version. Use the explicit `--pack-id` and `--version` filters with `expansion_packs.py resolve` to inspect a particular record. Base-catalog collisions remain ambiguous in the combined bridge. Same-name, different-source candidates never return a selected definition by default.

The imported definition is a reference record, not executable Python, a validated character option or an automatically applied spell/item effect. It must be separately implemented or adjudicated by the GM. The pack database is deliberately separate from the shipped indexes and campaign database.
