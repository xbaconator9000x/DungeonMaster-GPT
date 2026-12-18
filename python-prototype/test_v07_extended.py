"""New opt-in class, equipment, and mocked model adapter tests."""
import copy,json,tempfile,unittest
from pathlib import Path
import mechanics as m
from test_v05 import setup,op
from test_mechanics import Fixed
def cmd(s,operation,rolls=(),**q):return op(s,operation,rolls,gm_confirmed=True,**q)
from equipment import funds
from demo_v06 import bootstrap
from campaign import get,apply
from session_bridge import request,commit
from model_adapter import make_payload,generate,parse_response

def equipped():
 s=setup(False);s,_=cmd(s,'gear_enable',id='a',base_speed=30,armor_training=['Heavy Armor','Shield'],remainder_cp=5);s,_=op(s,'gold',id='a',delta=100);return s

def buy(s,name,**q):return cmd(s,'gear_trade',id='a',mode='buy',name=name,gm_stock_confirmed=True,**q)
def gear(s,**q):return cmd(s,'gear_equip',id='a',gm_standard_ac=True,**q)
def classed(cls,level=5,active=True):
 s=setup(False);a=s['actors']['a'];a['level']=level;a['pb']=m.pb(level);s,_=cmd(s,'enable_class',id='a',class_name=cls,sync_slots=cls in ('Bard','Sorcerer'),sync_attacks=True);s,_=cmd(s,'enable_advanced_class',id='a');
 if active:m.start(s,Fixed(),{'a':20,'b':10,'c':5})
 return s
class Equipment(unittest.TestCase):
 def test_buy_exact_copper(self):s=equipped();s,r=buy(s,'Dagger',quantity=2);self.assertEqual(r['total_cp'],400);self.assertEqual(funds(s['actors']['a']),9605);self.assertEqual(s['actors']['a']['inventory']['Dagger'],2)
 def test_buy_insufficient(self):s=equipped();self.assertRaises(m.RuleError,buy,s,'Plate Armor');self.assertEqual(funds(s['actors']['a']),10005)
 def test_merchant_confirmation(self):self.assertRaises(m.RuleError,cmd,equipped(),'gear_trade',id='a',name='Dagger',mode='buy')
 def test_negotiation_confirm(self):self.assertRaises(m.RuleError,buy,equipped(),'Dagger',unit_cp=5)
 def test_negotiation_exact(self):s,r=buy(equipped(),'Dagger',unit_cp=15,gm_price_confirmed=True);self.assertEqual(funds(s['actors']['a']),9990)
 def test_sell(self):s,_=buy(equipped(),'Dagger');s,r=cmd(s,'gear_trade',id='a',mode='sell',name='Dagger',gm_stock_confirmed=True);self.assertEqual(r['funds_cp'],9905);self.assertNotIn('Dagger',s['actors']['a']['inventory'])
 def test_equip_not_owned(self):self.assertRaises(m.RuleError,gear,equipped(),armor='Chain Mail')
 def test_equip_armor_shield(self):s,_=buy(equipped(),'Chain Mail');s,_=buy(s,'Shield');s,r=gear(s,armor='Chain Mail',shield=True);self.assertEqual(r['ac'],18)
 def test_heavy_strength_penalty_not_compounding(self):s,_=buy(equipped(),'Chain Mail');s['actors']['a']['scores']['str']=8;s,r=gear(s,armor='Chain Mail');self.assertEqual(r['speed'],20);s,r=gear(s,armor='Chain Mail');self.assertEqual(r['speed'],20);s,r=gear(s);self.assertEqual(r['speed'],30)
 def test_untrained_armor(self):s,_=buy(equipped(),'Leather Armor');self.assertRaises(m.RuleError,gear,s,armor='Leather Armor')
 def test_weapon_profile(self):s,_=buy(equipped(),'Dagger');s,r=gear(s,weapon='Dagger',ability='dex',gm_proficient=True);self.assertEqual(r['attack']['type'],'piercing');self.assertEqual(r['attack']['bonus'],m.mod(s['actors']['a']['scores']['dex'])+3);self.assertIn('blade',s['actors']['a']['attacks'])
 def test_shield_two_handed(self):s,_=buy(equipped(),'Greatsword');s,_=buy(s,'Shield');self.assertRaises(m.RuleError,gear,s,weapon='Greatsword',shield=True,gm_proficient=True)
 def test_equipped_removal_blocked(self):s,_=buy(equipped(),'Dagger');s,_=gear(s,weapon='Dagger',gm_proficient=True);self.assertRaises(m.RuleError,cmd,s,'gear_trade',id='a',name='Dagger',mode='sell',gm_stock_confirmed=True);self.assertRaises(m.RuleError,op,s,'inventory',id='a',name='Dagger',delta=-1);self.assertRaises(m.RuleError,op,s,'transfer',id='a',target='c',name='Dagger',quantity=1)
 def test_unequip(self):s,_=buy(equipped(),'Dagger');s,_=gear(s,weapon='Dagger',gm_proficient=True);s,_=gear(s);self.assertNotIn('Dagger',s['actors']['a']['attacks']);s,_=op(s,'transfer',id='a',target='c',name='Dagger',quantity=1);self.assertIn('Dagger',s['actors']['c']['inventory'])
 def test_no_trade_combat(self):s=equipped();m.start(s,Fixed(),{'a':20,'b':10,'c':5});self.assertRaises(m.RuleError,buy,s,'Dagger')
class ClassFeatures(unittest.TestCase):
 def monk(self,s,choice,rolls=(),**q):return cmd(s,'monk_bonus',rolls,id='a',choice=choice,gm_unarmored_monk_weapons=True,**q)
 def test_monk_bonus(self):s,r=self.monk(classed('Monk'),'strike',(15,4),targets=['b'],gm_clear_and_visible=True);self.assertTrue(r['attacks'][0]['attack']['hit']);self.assertFalse(s['actors']['a']['budget']['bonus']);self.assertEqual(r['remaining'],5)
 def test_monk_flurry(self):s,r=self.monk(classed('Monk'),'flurry',(15,4,15,4),focus=True,targets=['b','b'],gm_clear_and_visible=True);self.assertEqual(len(r['attacks']),2);self.assertEqual(r['remaining'],4)
 def test_monk_flurry10(self):s,r=self.monk(classed('Monk',10),'flurry',(15,4,15,4,15,4),focus=True,targets=['b']*3,gm_clear_and_visible=True);self.assertEqual(len(r['attacks']),3);self.assertEqual(r['remaining'],9)
 def test_monk_patient(self):s,r=self.monk(classed('Monk'),'patient',focus=True);self.assertTrue(s['actors']['a']['dodge']);self.assertTrue(s['actors']['a']['disengage']);self.assertEqual(r['remaining'],4)
 def test_monk_patient10(self):s,r=self.monk(classed('Monk',10),'patient',(5,6),focus=True);self.assertEqual(s['actors']['a']['temp'],11)
 def test_monk_step(self):s,r=self.monk(classed('Monk'),'step');self.assertEqual(r['budget']['movement'],60);self.assertEqual(r['remaining'],5);self.assertFalse(s['actors']['a']['disengage'])
 def test_monk_level_gate(self):self.assertRaises(m.RuleError,self.monk,classed('Monk',1),'patient')
 def test_monk_short_rest(self):s,_=self.monk(classed('Monk'),'patient',focus=True);s,_=op(s,'end');s,r=op(s,'short_rest',id='a');self.assertEqual(r['advanced_class']['remaining'],5)
 def test_monk_no_focus(self):s=classed('Monk');s['actors']['a']['advanced_class']['remaining']=0;self.assertRaises(m.RuleError,self.monk,s,'flurry',focus=True,targets=['b','b'],gm_clear_and_visible=True)
 def test_sorc_create(self):s=classed('Sorcerer');s,r=cmd(s,'sorcery_convert',id='a',mode='to_slot',slot=3);self.assertEqual(r['remaining'],0);self.assertEqual(r['slots']['3'],3);self.assertFalse(s['actors']['a']['budget']['bonus'])
 def test_sorc_recover(self):s=classed('Sorcerer');s,_=cmd(s,'sorcery_convert',id='a',mode='to_slot',slot=2);s,r=cmd(s,'sorcery_convert',id='a',mode='to_points',slot=3);self.assertEqual(r['remaining'],5);self.assertEqual(r['slots']['3'],1)
 def test_sorc_level_gate(self):self.assertRaises(m.RuleError,cmd,classed('Sorcerer',3),'sorcery_convert',id='a',mode='to_slot',slot=3)
 def test_sorc_long_rest(self):s=classed('Sorcerer');s,_=cmd(s,'sorcery_convert',id='a',mode='to_slot',slot=2);s,_=op(s,'end');s,r=op(s,'long_rest',id='a',completed_at_minute=480);self.assertEqual(r['slots']['2'],3);self.assertEqual(r['advanced_class']['remaining'],5);self.assertFalse(r['advanced_class']['created_slots'])
 def test_sorc_restoration_once(self):s=classed('Sorcerer');s,_=cmd(s,'sorcery_convert',id='a',mode='to_slot',slot=3);s,_=op(s,'end');s,r=op(s,'short_rest',id='a',sorcerous_restoration=True);self.assertEqual(r['advanced_class']['remaining'],2);self.assertRaises(m.RuleError,op,s,'short_rest',id='a',sorcerous_restoration=True)
 def test_sorc_level_up_guard(self):s=classed('Sorcerer',active=False);s,_=cmd(s,'sorcery_convert',id='a',mode='to_slot',slot=2);s,_=op(s,'xp',id='a',amount=100000);self.assertRaises(m.RuleError,cmd,s,'level_up',id='a',hp_gain=4)
 def inspire(self,s):return cmd(s,'bard_inspire',id='a',target='c',gm_can_see_or_hear=True)
 def test_bard_inspire(self):s,r=self.inspire(classed('Bard'));self.assertEqual(r['die']['sides'],8);self.assertFalse(s['actors']['a']['budget']['bonus'])
 def test_bard_fail_then_inspire(self):s,_=self.inspire(classed('Bard'));s,r=cmd(s,'inspired_test',(10,5),id='c',ability='str',dc=15,use_on_failure=True);self.assertTrue(r['test']['success']);self.assertTrue(r['inspiration_used']);self.assertNotIn('bardic_inspiration',s['actors']['c'])
 def test_bard_success_no_spend(self):s,_=self.inspire(classed('Bard'));s,r=cmd(s,'inspired_test',(20,),id='c',ability='str',dc=10,use_on_failure=True);self.assertFalse(r['inspiration_used']);self.assertIn('bardic_inspiration',s['actors']['c'])
 def test_bard_expiry(self):s,_=self.inspire(classed('Bard',active=False));s,_=op(s,'clock',minutes=60);self.assertRaises(m.RuleError,cmd,s,'inspired_test',id='c',ability='str',dc=10)
 def test_bard_no_duplicate(self):s,_=self.inspire(classed('Bard',active=False));self.assertRaises(m.RuleError,self.inspire,s)
 def test_bard_font(self):s,_=self.inspire(classed('Bard'));s,r=cmd(s,'bard_slot_recovery',id='a',slot=1);self.assertEqual(r['remaining'],s['actors']['a']['advanced_class']['maximum']);self.assertEqual(r['slots']['1'],3)
 def test_bard_short_rest(self):s,_=self.inspire(classed('Bard'));s,_=op(s,'end');s,r=op(s,'short_rest',id='a');self.assertEqual(r['advanced_class']['remaining'],r['advanced_class']['maximum'])
 def test_bard_low_short_rest(self):s,_=self.inspire(classed('Bard',1));s,_=op(s,'end');s,r=op(s,'short_rest',id='a');self.assertEqual(r['advanced_class']['remaining'],0)
class ModelAdapter(unittest.TestCase):
 def setUp(self):
  self.t=tempfile.TemporaryDirectory();self.addCleanup(self.t.cleanup);self.db=Path(self.t.name)/'test.sqlite3';bootstrap(self.db);self.preview=make_payload(self.db,'test-model','Speak to the ferryman');self.before=get(self.db);r=request(self.db);self.p={**r['response_shape'],'narrative':'The ferryman responds.','commands':[{'op':'dialogue','id':'ferryman','text':'Hello','gm_confirmed':True}],'needs_review':[]};self.calls=0
 def fake(self,p,key):self.calls+=1;self.assertEqual(key,'test-only');return {'status':'completed','output':[{'type':'message','content':[{'type':'output_text','text':json.dumps(self.p)}]}]}
 def generate(self,**q):return generate(self.db,self.preview,self.preview['checksum'],key='test-only',transport=self.fake,**q)
 def test_no_consent(self):self.assertRaises(m.RuleError,self.generate);self.assertEqual(self.calls,0);self.assertEqual(get(self.db),self.before)
 def test_proposal_no_commit(self):r=self.generate(approved=True);self.assertEqual(r['review']['status'],'awaiting_human_approval');self.assertEqual(self.calls,1);self.assertEqual(get(self.db),self.before);c=commit(self.db,r['proposal'],r['review']['approval_checksum'],True);self.assertEqual(c['status'],'committed')
 def test_tamper(self):self.preview['payload']['model']='different';self.assertRaises(m.RuleError,self.generate,approved=True);self.assertEqual(self.calls,0)
 def test_stale(self):apply(self.db,{'op':'note','text':'changed'});self.assertRaises(m.RuleError,self.generate,approved=True);self.assertEqual(self.calls,0)
 def test_disallowed_proposal(self):self.p['commands']=[{'op':'damage','id':'rowan','amount':99,'type':'force'}];self.assertRaises(m.RuleError,self.generate,approved=True);self.assertEqual(get(self.db),self.before)
 def test_incomplete(self):self.assertRaises(m.RuleError,parse_response,{'status':'incomplete'})
 def test_refusal(self):self.assertRaises(m.RuleError,parse_response,{'status':'completed','output':[{'type':'message','content':[{'type':'refusal'}]}]})
 def test_malformed(self):self.assertRaises(m.RuleError,parse_response,{'status':'completed','output':[{'type':'message','content':[{'type':'output_text','text':'not JSON'}]}]})
 def test_nonobject(self):self.assertRaises(m.RuleError,parse_response,{'status':'completed','output':[None]})
 def test_model_id(self):self.assertRaises(m.RuleError,make_payload,self.db,'bad model','Hi')
 def test_no_store(self):self.assertIs(self.preview['payload']['store'],False);self.assertNotIn('test-only',json.dumps(self.preview));self.assertIn('private',self.preview['warning'])
if __name__=='__main__':unittest.main()
