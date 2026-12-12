import contextlib
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
import zipfile
import warnings

from resolve_entity_inventory import Inventory, coverage_text, database


class ResolverTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.executescript("""CREATE TABLE files(path TEXT);
            CREATE TABLE entities(id,category,name,source,parent,name_key,source_key,parent_key);
            CREATE TABLE locations(id,entity_id,kind,file,pointer,section);
            INSERT INTO files VALUES('quest/adventure.json'),('quest/bestiary.json'),
              ('public/book.json'),('public/spells.json');""")
        self.srd = sqlite3.connect(':memory:')
        self.addCleanup(self.srd.close)
        self.srd.executescript("""CREATE TABLE metadata(key,value); CREATE TABLE pages(chapter,headings);
            INSERT INTO metadata VALUES('source','"System Reference Document 5.2.1"');
            INSERT INTO pages VALUES('Spells','Fireball'),('Equipment','Potion of Healing (50 GP)');""")
        self.add(1, 'spell', 'Fireball', 'XPHB', 'structured_record', 'public/spells.json')
        self.add(2, 'spell', 'Fireball', 'PHB', 'inline_reference', 'public/book.json')
        self.add(3, 'spell', 'Fireball', '', 'inline_reference', 'public/book.json')
        self.add(4, 'item', 'Potion of Healing', 'XDMG', 'inline_reference', 'public/book.json')
        self.add(5, 'monster', 'Hidden One', 'Quest', 'structured_record', 'quest/bestiary.json')
        self.add(6, 'class', 'Fighter', 'XPHB', 'structured_record', 'public/book.json')
        self.add(7, 'class', 'Fighter', '', 'inline_reference', 'public/book.json')
        self.add(8, 'class', 'Unwritten', '', 'inline_reference', 'public/book.json')

    def add(self, i, category, name, source, kind, file, parent=''):
        self.db.execute('INSERT INTO entities VALUES(?,?,?,?,?,?,?,?)', (
            i, category, name, source, parent, name.casefold(), source.casefold(), parent.casefold()))
        self.db.execute('INSERT INTO locations VALUES(?,?,?,?,?,?)',
                        (i, i, kind, file, '/' + str(i), 'Private chapter'))

    def test_exact_source_never_remapped(self):
        results = {e['source']: e for e in Inventory(self.db, self.srd).lookup('spell', 'FiReBaLL')}
        self.assertEqual(results['XPHB']['status'], 'exact_record')
        self.assertEqual(results['PHB']['status'], 'missing_named_record')
        self.assertIsNone(results['PHB']['target_id'])
        self.assertEqual(results[None]['status'], 'ambiguous_source')

    def test_heading_and_engine_candidate_do_not_supply_missing_mechanics(self):
        root = Path(__file__).resolve().parents[1] / 'data' / 'srd'
        item, = Inventory(self.db, self.srd, catalogue=root).lookup('item', 'Potion of Healing', 'XDMG')
        self.assertEqual(item['status'], 'missing_named_record')
        self.assertEqual(item['srd_heading_hints'][0]['status'], 'heading_only')
        candidate, = item['engine_catalogue_candidates']
        self.assertEqual(candidate['id'], 'gear:potion-of-healing')
        self.assertEqual(candidate['status'], 'same_name_reference_only')
        self.assertIsNone(item['target_id'])
        self.assertEqual(item['mechanics'], 'not_assessed')

    def test_source_candidate_and_missing_source_are_distinct(self):
        i = Inventory(self.db, self.srd)
        fighter, = i.lookup('class', 'Fighter', '')
        unwritten, = i.lookup('class', 'Unwritten')
        self.assertEqual(fighter['status'], 'unique_source_candidate')
        self.assertEqual(fighter['compatibility'], 'not_assessed')
        self.assertEqual(unwritten['status'], 'unspecified_without_record')

    def test_adventure_and_companion_records_hidden_from_player(self):
        self.add(9, 'monster', 'Hidden One', 'Public', 'inline_reference', 'public/book.json')
        player, = Inventory(self.db).lookup('monster', 'Hidden One', details=True)
        self.assertEqual(player['candidate_sources'], ['Public'])
        self.assertNotIn('Quest', json.dumps(player))
        self.assertNotIn('Private chapter', json.dumps(player))
        dm, = Inventory(self.db, dm=True).lookup('monster', 'Hidden One', 'Quest', details=True)
        self.assertTrue(dm['record_pointers'][0]['dm_only'])

    def test_parent_key_separates_subclasses(self):
        self.add(9, 'subclass', 'Champion', 'A', 'structured_record', 'public/book.json', 'Fighter')
        self.add(10, 'subclass', 'Champion', 'B', 'inline_reference', 'public/book.json', 'Cleric')
        first, second = Inventory(self.db).lookup('subclass', 'Champion')
        self.assertEqual(first['candidate_sources'], ['A'])
        self.assertEqual(second['candidate_sources'], ['B'])
        self.assertEqual(second['status'], 'missing_named_record')

    def test_item_audit_keeps_two_evidence_channels_separate(self):
        root = Path(__file__).resolve().parents[1] / 'data' / 'srd'
        self.add(11, 'item', 'Unwritten Shield', 'QUEST', 'inline_reference', 'public/book.json')
        audit = Inventory(self.db, self.srd, catalogue=root).item_audit()
        self.assertEqual(audit['open_evidence']['heading_and_catalogue'], {'keys': 1, 'occurrences': 1})
        self.assertEqual(audit['missing_named_source_by_open_evidence']['neither']['keys'], 1)
        self.assertEqual(audit['mechanics'], 'not_assessed')

    def test_coverage_counts_record_keys_and_references_independently(self):
        self.db.execute(
            "INSERT INTO locations VALUES(99,1,'inline_reference','public/book.json','/ref','')"
        )
        self.db.execute(
            "INSERT INTO locations VALUES(100,4,'inline_reference','public/book.json','/ref2','')"
        )
        self.add(9, 'spell', 'Reset', '', 'structured_record', 'public/spells.json')
        self.db.execute(
            "INSERT INTO locations VALUES(101,9,'inline_reference','public/book.json','/ref3','')"
        )
        root = Path(__file__).resolve().parents[1] / 'data' / 'srd'
        report = Inventory(self.db, self.srd, catalogue=root).coverage(gaps=True)
        totals = report['totals']
        self.assertEqual(totals['keys'], 9 - 1)  # one adventure-only key excluded
        self.assertEqual(totals['definition_keys'], 3)
        self.assertEqual(totals['reference_only_keys'], 5)
        self.assertEqual(totals['reference_bearing_keys'], 7)
        self.assertEqual(totals['reference_occurrences'], 8)
        self.assertEqual(totals['reference_status_exact_record'], 1)
        self.assertEqual(totals['reference_status_unqualified_record'], 1)
        self.assertEqual(totals['reference_status_missing_named_record'], 2)
        self.assertEqual(totals['missing_named_open_evidence_both'], 2)
        self.assertEqual(report['categories']['class']['reference_status_unique_source_candidate'], 1)
        self.assertEqual(report['named_source_categories']['phb']['spell']['reference_status_missing_named_record'], 1)
        self.assertEqual(report['mechanics'], 'not_assessed')
        self.assertEqual(report['compatibility'], 'not_assessed')
        self.assertIn('Named gap', coverage_text(report))
        self.assertNotIn('Private chapter', json.dumps(report))
        self.assertNotIn('Hidden One', json.dumps(report))
        item, = [r for r in report['reference_review_queue'] if r['category'] == 'item']
        self.assertEqual(item['reference_occurrences'], 2)
        self.assertEqual(item['requested_source'], 'XDMG')

    def test_coverage_duplicate_and_dm_visibility(self):
        self.db.execute(
            "INSERT INTO locations VALUES(99,1,'structured_record','public/spells.json','/other','')"
        )
        self.db.execute(
            "INSERT INTO locations VALUES(100,1,'inline_reference','public/book.json','/ref','')"
        )
        public = Inventory(self.db).coverage()
        private = Inventory(self.db, dm=True).coverage()
        self.assertFalse(public['open_evidence_inputs']['srd_5_2_1_heading_index'])
        self.assertFalse(public['open_evidence_inputs']['srd_5_2_1_engine_catalogue'])
        self.assertEqual(public['totals']['reference_status_duplicate_records'], 1)
        self.assertEqual(public['totals']['structured_record_occurrences'], 3)
        self.assertEqual(private['totals']['structured_record_occurrences'], 4)
        self.assertEqual(public['scope'], 'adventure_content_excluded')
        self.assertEqual(private['scope'], 'includes_adventures')
        self.assertNotIn('reference_review_queue', public)
        self.assertIn('not checked', coverage_text(public))

    def test_database_open_rejects_duplicates_and_is_read_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            disk = Path(tmp) / 'input.sqlite3'
            disk.write_bytes(self.db.serialize())
            pack = Path(tmp) / 'input.zip'
            with zipfile.ZipFile(pack, 'w') as z:
                z.write(disk, 'inventory.sqlite3')
            for path in (disk, pack):
                with contextlib.closing(database(path, 'inventory.sqlite3')) as con:
                    self.assertEqual(con.execute('SELECT COUNT(*) FROM files').fetchone(), (4,))
                    with self.assertRaises(sqlite3.OperationalError):
                        con.execute('DELETE FROM files')
            with warnings.catch_warnings():
                warnings.simplefilter('ignore', UserWarning)
                with zipfile.ZipFile(pack, 'a') as z:
                    z.write(disk, 'inventory.sqlite3')
            with self.assertRaisesRegex(ValueError, 'expected one bounded'):
                database(pack, 'inventory.sqlite3')



if __name__ == '__main__':
    unittest.main()
