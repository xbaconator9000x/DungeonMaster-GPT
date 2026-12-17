# Python campaign continuity — 2026-12-17

The separate Running Python Script development stream produced DungeonMaster-Campaign-v0.7.zip on 2026-12-16. Preserve the existing JavaScript/WebGL engine; the Python/SQLite implementation is a parallel prototype, not a drop-in replacement.

## Recovered milestones
- Unified Retrieval v0.3: 99 files verified, 36,261 pointers, 3,277 structured records, 71,385 references. Source provenance, explicit unresolved references and SRD locators.
- Mechanics v0.4: 83 tests reported passing, combat, movement, character and persistence engine, four executable spells.
- Campaign v0.7: 36 executable spell subsets, eight weapon mastery subsets, ordinary equipment economy, selected Monk/Bard/Sorcerer features, encounter budgets, persistent personas and knowledge, dialogue and sessions, bounded NPC automation, two original scenarios and atomic GM proposal review/commit.
- Local browser console and optional OpenAI Responses API CLI adapter; live API and Android not verified.
- Release reported 369 Python checks, 44 browser checks and seven verified saves. Fresh local make test and make verify on December 17 succeeded with the archive-dependent pointer test skipped. The 57-event final demo replay verified. Browser tests were not rerun; prior browser checks used a test-only DOM transport.

## Integration requirements
1. Recover and audit the Python v0.7 source archive; import reviewed original code separately from the existing JS engine. Do not publish private saves, keys, proprietary source text or corpus databases.
2. Compare transaction schemas, action economy, companion control, spell effects, source IDs and persistence. Define one authoritative state contract before bridging runtimes; never silently overwrite existing saves.
3. Add independent CI for Python tests and replay, then cross-engine parity fixtures and browser/mobile checks.
4. Keep source references separate from executable mechanics; unresolved references must not be promoted. Maintain SRD attribution and source-specific permissions.
5. Preserve player/DM knowledge separation, explicit proposal approval, revision and hash checks, deterministic replay, and private campaign storage.
6. Finish character progression, subclasses, spell interactions, adventure execution and native chat integration. Prioritize a playable end-to-end campaign over duplicated infrastructure.

This checkpoint records recovered development and local validation, not a completed code migration. The original archive remains separate. No commercial corpus or private campaign data is included in this commit.
