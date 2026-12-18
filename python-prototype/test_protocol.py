import unittest,tempfile,copy
from pathlib import Path
from gm_protocol import request,validate,commit
from demo_v06 import bootstrap
from campaign import get,apply,verify
from mechanics import RuleError
class Protocol(unittest.TestCase):
 def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.db=Path(self.tmp.name)/'p.db';bootstrap(self.db);self.p=request(self.db)['response_shape'];self.p['commands']=[{'op':'scene_choose','choice':'walk','gm_confirmed':True}]
 def tearDown(self):self.tmp.cleanup()
 def test_review_no_mutation(self):r=validate(self.db,self.p);self.assertEqual(r['status'],'awaiting_human_approval');self.assertEqual(get(self.db)['revision'],11)
 def test_commit(self):r=validate(self.db,self.p);o=commit(self.db,self.p,r['approval_checksum'],True);self.assertEqual(o['result']['revision'],12);self.assertTrue(verify(self.db)['verified'])
 def test_approval_required(self):r=validate(self.db,self.p);self.assertRaises(RuleError,commit,self.db,self.p,r['approval_checksum']);self.assertEqual(get(self.db)['revision'],11)
 def test_stale(self):apply(self.db,{'op':'note','text':'change'});self.assertRaises(RuleError,validate,self.db,self.p)
 def test_tampered(self):r=validate(self.db,self.p);self.p['narrative']='Changed';self.assertRaises(RuleError,commit,self.db,self.p,r['approval_checksum'],True)
 def test_unauthorized_op(self):self.p['commands']=[{'op':'gold','id':'rowan','delta':9999}];self.assertRaises(RuleError,validate,self.db,self.p)
 def test_needs_review_gate(self):self.p['needs_review']=['Unverified rule'];r=validate(self.db,self.p);self.assertRaises(RuleError,commit,self.db,self.p,r['approval_checksum'],True)
 def test_batch_atomic(self):self.p['commands'].append({'op':'scene_choose','choice':'bad','gm_confirmed':True});r=validate(self.db,self.p);self.assertRaises(RuleError,commit,self.db,self.p,r['approval_checksum'],True);self.assertEqual(get(self.db)['revision'],11)
 def test_unknown_actor(self):self.p['commands']=[{'op':'dash','id':'nope'}];self.assertRaises(RuleError,validate,self.db,self.p)
 def test_override_rejected(self):self.p['commands']=[{'op':'encounter_resolve','outcome':'victory','gm_override':True}];self.assertRaises(RuleError,validate,self.db,self.p)
 def test_too_many_commands(self):self.p['commands']*=13;self.assertRaises(RuleError,validate,self.db,self.p)
if __name__=='__main__':unittest.main()
