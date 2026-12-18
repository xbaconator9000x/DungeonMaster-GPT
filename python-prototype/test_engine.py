#!/usr/bin/env python3
"""Integration tests. Optionally validate every pointer against the original archive."""
import argparse, collections, hashlib, json, sqlite3, unittest, zipfile
from engine import ROOT,ro,lookup,resolve,key,resolve_pointer,SRD,stats
ARCHIVE=None
class EngineTest(unittest.TestCase):
 def setUp(self):self.c=ro(ROOT/'catalog.sqlite3')
 def tearDown(self):self.c.close()
 def test_integrity(self):self.assertEqual(self.c.execute('PRAGMA integrity_check').fetchone()[0],'ok')
 def test_counts(self):
  s=stats(self.c);self.assertEqual(s['files'],99);self.assertEqual(s['entries_by_kind']['structured_record'],3277)
  self.assertEqual(sum(v['occurrences'] for v in s['reference_status'].values()),71385)
 def test_edition_filter(self):
  self.assertTrue(lookup(self.c,'Fireball','spell','XPHB'))
  self.assertTrue(lookup(self.c,'Fireball','spell',SRD))
  self.assertFalse(lookup(self.c,'Fireball','spell','XDMG'))
 def test_srd_pages(self):
  for name,cat,page in [('Fireball','spell',131),('Bag of Holding','item',212),('Grappled','condition',182),('Nick','weapon_mastery',90),('Barbarian','class',28),('Dragonborn','species',84),('Aboleth','monster',258),('Acolyte','background',83),('Champion','subclass',49)]:
   with self.subTest(name=name):self.assertIn(page,[r['page'] for r in lookup(self.c,name,cat,SRD)])
 def test_explicit_resolution(self):
  self.assertEqual(resolve(self.c,'Fireball','spell','XPHB')['status'],'exact_source')
  self.assertEqual(resolve(self.c,'Fireball','spell','XDMG')['status'],'candidate_only')
  self.assertEqual(resolve(self.c,'Bag of Holding','item',SRD)['status'],'exact_source')
  self.assertEqual(resolve(self.c,'made-up spell name','spell','XPHB')['status'],'not_found')
  self.assertEqual(resolve(self.c,'Fireball','spell')['status'],'candidate_only')
 def test_no_fabricated_artificer(self):
  self.assertFalse(lookup(self.c,'Artificer','class',SRD));self.assertTrue(lookup(self.c,'Artificer','section'))
 def test_unresolved_never_promoted(self):
  r=self.c.execute("SELECT count(*) FROM references_audit WHERE status='exact_local' AND local_candidates=0").fetchone()[0];self.assertEqual(r,0)
  self.assertGreater(self.c.execute("SELECT count(*) FROM references_audit WHERE status='srd_name_candidate'").fetchone()[0],0)
 def test_all_open_locations(self):
  with ro(ROOT/'srd/srd.sqlite3') as s:
   pages={r[0] for r in s.execute('SELECT page FROM pages')}
   for r in self.c.execute('SELECT page,license FROM entries WHERE source=?',(SRD,)):
    self.assertIn(r[0],pages);self.assertEqual(r[1],'CC-BY-4.0')
 def test_spell_cards(self):
  a=json.loads((ROOT/'srd_spell_cards.json').read_text());self.assertIn('Creative Commons',a['attribution'])
  cards={r['name']:r for r in a['cards']};self.assertEqual(cards['Fireball']['level'],3);self.assertEqual(cards['Fireball']['range'],'150 feet');self.assertEqual(cards['Guidance']['level'],0);self.assertEqual(cards['Guidance']['components'],'V, S');self.assertEqual(cards['Counterspell']['page'],120)
 def test_original_pointers_and_hashes(self):
  if not ARCHIVE:self.skipTest('Pass --archive for full pointer test')
  with zipfile.ZipFile(ARCHIVE) as z:
   objs={}
   for f in self.c.execute('SELECT * FROM files'):
    raw=z.read(f['path']);self.assertEqual(hashlib.sha256(raw).hexdigest(),f['sha256']);self.assertEqual(len(raw),f['bytes']);objs[f['path']]=json.loads(raw)
   n=0
   for r in self.c.execute("SELECT * FROM entries WHERE kind IN ('section_pointer','structured_record')"):
    obj=resolve_pointer(objs[r['file']],r['pointer']);self.assertEqual(key(obj['name']),r['name_key']);n+=1
   self.assertEqual(n,36261)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--archive');a=p.parse_args();ARCHIVE=a.archive
 suite=unittest.defaultTestLoader.loadTestsFromTestCase(EngineTest);res=unittest.TextTestRunner(verbosity=2).run(suite)
 (ROOT/'test_results.json').write_text(json.dumps({'run':res.testsRun,'passed':res.testsRun-len(res.failures)-len(res.errors)-len(res.skipped),'failures':len(res.failures),'errors':len(res.errors),'skipped':len(res.skipped),'full_archive':bool(ARCHIVE)},indent=2));raise SystemExit(not res.wasSuccessful())
