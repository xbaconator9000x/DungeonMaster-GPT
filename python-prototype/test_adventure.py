import copy, json, random, tempfile, threading, unittest, urllib.request
from pathlib import Path
import mechanics as m
from adventure import validate,scene_view
from gm_context import project
from demo_v06 import DEFINITION,bootstrap,run
from campaign import apply,apply_batch,get,verify,fork,journal
from test_v05 import setup,op
from test_mechanics import Fixed

class Scenario(unittest.TestCase):
 def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.db=Path(self.tmp.name)/'scenario.db';bootstrap(self.db)
 def tearDown(self):self.tmp.cleanup()
 def cmd(self,name,**q):return apply(self.db,dict(op=name,gm_confirmed=True,**q))
 def gate(self):self.cmd('scene_choose',choice='walk');self.cmd('scene_choose',choice='approach')
 def test_graph(self):self.assertEqual(len(validate(DEFINITION)['scenes']),8)
 def test_bad_branch(self):d=copy.deepcopy(DEFINITION);d['scenes']['landing']['choices']['walk']['next']='unknown';self.assertRaises(m.RuleError,validate,d)
 def test_orphan(self):d=copy.deepcopy(DEFINITION);d['scenes']['orphan']={'title':'Orphan','read_aloud':'Orphan','terminal':True};self.assertRaises(m.RuleError,validate,d)
 def test_bad_scripted_effect(self):d=copy.deepcopy(DEFINITION);d['scenes']['landing']['choices']['walk']['effects']=[{'op':'damage'}];self.assertRaises(m.RuleError,validate,d)
 def test_choice_gate(self):self.cmd('scene_choose',choice='investigate');self.assertRaises(m.RuleError,self.cmd,'scene_choose',choice='walk');v=scene_view(get(self.db)['state']);self.assertEqual(v['pending']['skill'],'perception');self.assertNotIn('dc',v['pending'])
 def test_failed_check_branch(self):self.cmd('scene_choose',choice='investigate');r=self.cmd('scene_check',id='rowan',proficiency=1);self.assertEqual(r['result']['scene'],'service');self.assertFalse(r['result']['check']['success']);self.assertTrue(verify(self.db)['verified'])
 def test_success_check_branch(self):s=get(self.db)['state'];s,_=op(s,'scene_choose',choice='investigate',gm_confirmed=True);s,r=op(s,'scene_check',(20,),id='rowan',proficiency=1,gm_confirmed=True);self.assertEqual(r['scene'],'clue')
 def test_launch(self):self.gate();self.cmd('encounter_launch');s=get(self.db)['state'];self.assertTrue(s['active']);self.assertEqual(s['order'],['rowan','ness','scav1','scav2']);self.assertTrue(verify(self.db)['verified'])
 def test_duplicate_launch(self):self.gate();self.cmd('encounter_launch');self.assertRaises(m.RuleError,self.cmd,'encounter_launch')
 def test_victory_unearned_rejected(self):self.gate();self.cmd('encounter_launch');rev=get(self.db)['revision'];self.assertRaises(m.RuleError,self.cmd,'encounter_resolve',outcome='victory');self.assertEqual(get(self.db)['revision'],rev)
 def test_defeat_path(self):self.gate();self.cmd('encounter_launch');self.cmd('encounter_resolve',outcome='defeat',gm_override=True);self.assertEqual(scene_view(get(self.db)['state'])['scene'],'retreat');self.assertTrue(verify(self.db)['verified'])
 def test_quest_reward_once(self):self.gate();self.cmd('encounter_launch');self.cmd('encounter_resolve',outcome='victory',gm_override=True);self.cmd('scene_choose',choice='recover');self.cmd('scene_choose',choice='deliver');self.assertRaises(m.RuleError,self.cmd,'scene_choose',choice='deliver');s=get(self.db)['state'];self.assertEqual(s['actors']['rowan']['gp'],35);self.assertEqual(s['world']['quests']['lantern']['status'],'completed')
 def test_invalid_reward_rolls_back(self):self.gate();self.cmd('encounter_launch');self.cmd('encounter_resolve',outcome='victory',gm_override=True);self.cmd('scene_choose',choice='recover');apply(self.db,{'op':'inventory','id':'rowan','name':'Brass lantern','delta':-1});rev=get(self.db)['revision'];self.assertRaises(m.RuleError,self.cmd,'scene_choose',choice='deliver');self.assertEqual(get(self.db)['revision'],rev);self.assertEqual(scene_view(get(self.db)['state'])['scene'],'return')
 def test_fork(self):self.cmd('scene_choose',choice='walk');dst=Path(self.tmp.name)/'branch.db';fork(self.db,dst,11);self.assertEqual(scene_view(get(dst)['state'])['scene'],'landing');self.assertEqual(scene_view(get(self.db)['state'])['scene'],'service');self.assertTrue(verify(dst)['verified'])
 def test_context_redaction(self):apply(self.db,{'op':'fact','text':'secret-note-xyz','visibility':'gm'});apply(self.db,{'op':'note','text':'private-note-xyz'});s=get(self.db)['state'];p=json.dumps(project(s));gm=json.dumps(project(s,'gm'));self.assertNotIn('secret-note-xyz',p);self.assertNotIn('private-note-xyz',p);self.assertNotIn('The stair is sound',p);self.assertIn('secret-note-xyz',gm);self.assertIn('The stair is sound',gm);self.assertNotIn('Restore the lantern',p)
 def test_enemy_details_redaction(self):self.gate();self.cmd('encounter_launch');s=get(self.db)['state'];p=project(s);e=p['observed_opponents'][0];self.assertNotIn('hp',e);self.assertNotIn('ac',e);self.assertNotIn('attacks',e);self.assertEqual(len(p['actors']),2);self.assertEqual(len(project(s,'gm')['actors']),4)
 def test_full_demo(self):dst=Path(self.tmp.name)/'full.db';r=run(dst);self.assertTrue(r['replay']['verified']);self.assertEqual(r['scene']['scene'],'finished');self.assertGreaterEqual(r['replay']['events'],25)

class Companion(unittest.TestCase):
 def test_manual_pc_not_automated(self):self.assertRaises(m.RuleError,op,setup(),'automated_turn',id='a',gm_confirmed=True,gm_visibility_cover_confirmed=True)
 def test_manual_enemy_not_automated(self):s=setup();s,_=op(s,'control_mode',id='b',mode='manual',gm_confirmed=True);s,_=op(s,'next');self.assertRaises(m.RuleError,op,s,'automated_turn',id='b',gm_confirmed=True,gm_visibility_cover_confirmed=True)
 def test_companion_heal(self):
  s=setup();s,_=op(s,'control_mode',id='a',mode='companion',gm_confirmed=True);s['actors']['c']['hp']=1;s,r=op(s,'automated_turn',(4,4,15,3),id='a',gm_confirmed=True,gm_visibility_cover_confirmed=True,gm_components_confirmed=True);self.assertEqual(r['steps'][0]['command']['spell'],'Healing Word');self.assertEqual(s['actors']['c']['hp'],12);self.assertEqual(s['order'][s['turn']],'b')
 def test_components_gate(self):
  s=setup();s,_=op(s,'control_mode',id='a',mode='companion',gm_confirmed=True);s['actors']['c']['hp']=1;s,r=op(s,'automated_turn',(15,3),id='a',gm_confirmed=True,gm_visibility_cover_confirmed=True);self.assertEqual(s['actors']['c']['hp'],1)
 def test_multiattack_npc(self):s=setup();s['actors']['b']['attacks_per_action']=2;s,_=op(s,'next');s,r=op(s,'automated_turn',(15,3,15,4),id='b',gm_confirmed=True,gm_visibility_cover_confirmed=True);self.assertEqual(sum(x['command']['op']=='attack' for x in r['steps']),2);self.assertEqual(s['actors']['a']['hp'],27)
 def test_context_block(self):s=setup();s,_=op(s,'next');s['actors']['b']['conditions']=['frightened'];s,r=op(s,'automated_turn',id='b',gm_confirmed=True,gm_visibility_cover_confirmed=True);self.assertIsNone(r['next']);self.assertEqual(s['order'][s['turn']],'b')
 def test_visibility_gate(self):s=setup();s,_=op(s,'next');self.assertRaises(m.RuleError,op,s,'automated_turn',id='b',gm_confirmed=True)

if __name__=='__main__':unittest.main(verbosity=2)
