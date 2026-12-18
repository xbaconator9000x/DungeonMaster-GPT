# DungeonMaster GPT — SRD 5.2.1 retrieval foundation

This independent, openly licensed rules index was built from the supplied official 364-page SRD PDF. It contains the original extracted page text, a normalized full-text search variant, the 520 PDF bookmarks, and automatically detected visible headings. Page numbers refer to the original PDF. The source hash and licence are stored in metadata.json and in the database. See ATTRIBUTION.txt for the required attribution.

## Use

Extract the ZIP into a folder. Python 3 with SQLite FTS5 support is sufficient for searching the prebuilt database (no internet or extra modules required).

```sh
python search.py "weapon mastery"
python search.py fireball
python search.py "bag of holding"
python search.py --page 131
```

The search returns ranked pages with source/page citations and excerpts. All terms must match; try fewer terms if a search returns nothing. The `pages` table stores raw and searchable text; `bookmarks` stores original hierarchical navigation; `page_search` provides FTS5. Use read-only database connections for retrieval. To rebuild, install PyMuPDF and execute `python build_index.py /path/to/SRD_CC_v5.2.1.pdf`. The original PDF is not included here; retain it for verifying tables and layout.

## Scope and limitations

This is an offline lexical retrieval prototype, not yet a rules engine, a normalized entity database, a complete table parser, or an integrated GPT. Page-level text can contain multiple columns, tables or adjacent topics; verify exact mechanics and table values against the original PDF. Visible heading detection is heuristic and chapter boundaries follow PDF bookmarks, which may start on a shared page. Search normalization may merge line-ending hyphenated words. Do not treat absence from the SRD as absence from the full 2024 rules. No proprietary sourcebook material is included. Preserve the attribution when using this derived data.
