# Python campaign prototype (v0.7)

This directory preserves the separate Python campaign engine and tests from the v0.7 archive. The repository root hosts the newer JavaScript tabletop project; run commands in this directory to use this prototype.

The source archive also contained local SQLite catalogues, campaign saves, audit outputs, screenshots and logs. They are not included here. The SQLite catalogues are built locally from source material supplied by the owner. No commercial sourcebook files or private campaign saves are published. `srd/ATTRIBUTION.txt` covers included SRD-derived tables and cards.

Python 3.10+ and the standard library are sufficient for the engine. To play the bundled demo described in README.md, supply your own `demo-v07-playable.sqlite3` from the original archive and run `python local_server.py demo-v07-playable.sqlite3`. The full `make test` and `make verify` targets also depend on the archive's local SQLite files. The source-only tests can be run individually, for example `python -m unittest test_protocol test_adventure`.
