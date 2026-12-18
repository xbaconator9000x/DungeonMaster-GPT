PYTHON ?= python
ARCHIVE ?=
.PHONY: test browser verify

test:
	$(PYTHON) -m unittest -v test_mechanics test_tables test_v05 test_packs test_v06 test_adventure test_protocol test_v07 test_v07_extended
	$(PYTHON) test_engine.py $(if $(ARCHIVE),--archive "$(ARCHIVE)",)

browser:
	$(PYTHON) browser_smoke.py --output screenshots
	$(PYTHON) browser_v06.py --output screenshots
	$(PYTHON) browser_v07.py --output screenshots

verify:
	$(PYTHON) campaign.py demo-campaign.sqlite3 verify
	$(PYTHON) campaign.py demo-v05-playable.sqlite3 verify
	$(PYTHON) campaign.py demo-v05-finished.sqlite3 verify
	$(PYTHON) campaign.py demo-v06-playable.sqlite3 verify
	$(PYTHON) campaign.py demo-v06-finished.sqlite3 verify
	$(PYTHON) campaign.py demo-v07-playable.sqlite3 verify
	$(PYTHON) campaign.py demo-v07-finished.sqlite3 verify
