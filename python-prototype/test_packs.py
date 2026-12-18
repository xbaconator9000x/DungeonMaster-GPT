import copy,json,tempfile,unittest
from pathlib import Path
from expansion_packs import import_pack,from_local_json,resolve,stats,validate
from bridge import retrieve
from mechanics import RuleError
ROOT=Path(__file__).resolve().parent
class PackTest(unittest.TestCase):
 def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name);self.db=self.root/'packs.sqlite3';self.pack=json.loads((ROOT/'example-expansion.json').read_text())
 def tearDown(self):self.tmp.cleanup()
 def test_authorization_required(self):self.assertRaises(RuleError,import_pack,self.db,self.pack);self.assertFalse(self.db.exists())
 def test_import(self):r=import_pack(self.db,self.pack,True);self.assertEqual(r['records'],3);self.assertEqual(stats(self.db)['integrity'],'ok')
 def test_idempotent(self):a=import_pack(self.db,self.pack,True);b=import_pack(self.db,self.pack,True);self.assertEqual((a['sha256'],b['status']),(b['sha256'],'unchanged'))
 def test_conflicting_version(self):import_pack(self.db,self.pack,True);self.pack['records'][0]['definition']['new']='changed';self.assertRaises(RuleError,import_pack,self.db,self.pack,True);self.assertEqual(stats(self.db)['categories']['item'],1)
 def test_duplicate_record(self):self.pack['records'].append(copy.deepcopy(self.pack['records'][0]));self.assertRaises(RuleError,validate,self.pack)
 def test_reserved_srd(self):self.pack['records'][0]['source']='srd5.2.1';self.assertRaises(RuleError,validate,self.pack)
 def test_exact_source(self):import_pack(self.db,self.pack,True);r=retrieve('flood ledger','item','LANTERN',packdb=self.db);self.assertEqual(r['status'],'exact_pack');self.assertEqual(r['pack']['exact'][0]['definition']['rarity'],'mundane')
 def test_wrong_source_no_definition(self):import_pack(self.db,self.pack,True);r=resolve(self.db,'Flood Ledger','item','OTHER');self.assertEqual(r['status'],'candidate_only');self.assertNotIn('definition',r['alternatives'][0])
 def test_multi_version_ambiguity(self):import_pack(self.db,self.pack,True);self.pack['version']='2';import_pack(self.db,self.pack,True);r=resolve(self.db,'Flood Ledger','item','LANTERN');self.assertEqual(r['status'],'ambiguous_pack');self.assertTrue(all('definition' not in x for x in r['exact']));self.assertEqual(resolve(self.db,'Flood Ledger','item','LANTERN',version='2')['status'],'exact_pack')
 def test_base_collision(self):r=self.pack['records'][0];r.update(category='spell',name='Fireball',source='XPHB',edition='test-only',definition={'synthetic_test_fixture':True});import_pack(self.db,self.pack,True);v=retrieve('Fireball','spell','XPHB',packdb=self.db);self.assertEqual(v['status'],'ambiguous_base_and_pack');self.assertNotIn('definition',v['pack']['exact'][0]);self.assertNotIn('evidence',v)
 def test_local_allowlist(self):p=self.root/'data.json';p.write_text(json.dumps({'item':[{'name':'A','source':'TEST','page':1},{'name':'B','source':'OTHER'},{'name':'C'}],'class':[{'name':'C','source':'TEST'}]}));r,report=from_local_json([p],'fixture','1','Original test data',['TEST'],'homebrew');self.assertEqual(len(r['records']),2);self.assertEqual(report['excluded'],{'other_source':1,'missing_identity':1});self.assertEqual(r['records'][0]['citation'],'data.json /item/0 • p. 1')
 def test_local_parent_and_conflicts(self):p=self.root/'data.json';data={'subclass':[{'name':'Test path','source':'TEST','className':'A','classSource':'TEST'},{'name':'Test path','source':'TEST','className':'B','classSource':'TEST'}]};p.write_text(json.dumps(data));r,report=from_local_json([p],'fixture','1','Original',['TEST'],'homebrew');self.assertEqual({v['parent'] for v in r['records']},{'A|TEST','B|TEST'});data['subclass'].append(dict(data['subclass'][0],description='conflicting'));p.write_text(json.dumps(data));self.assertRaises(RuleError,from_local_json,[p],'fixture','1','Original',['TEST'],'homebrew')
if __name__=='__main__':unittest.main(verbosity=2)
