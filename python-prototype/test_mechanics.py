import unittest, random, tempfile, sqlite3, json
from pathlib import Path
import mechanics as m
from campaign import initialize,apply,get,verify,journal
from bridge import retrieve
class Fixed:
 def __init__(self,*rolls):self.rolls=iter(rolls)
 def randint(self,a,b):
  v=next(self.rolls);assert a<=v<=b;return v
SCORES=dict(str=16,dex=14,con=12,int=16,wis=14,cha=10)
W={'bonus':5,'damage':'1d8+3','type':'slashing','range':5,'long_range':5,'ranged':False}
def setup(start=True):
 s=m.new_state();m.create(s,'a','A','party',SCORES,20,15,[1,1],level=5,spell_ability='int',spells=list(m.SPELLS),slots={'1':2,'2':1},attacks={'blade':W});m.create(s,'b','B','enemy',SCORES,25,14,[2,1],attacks={'blade':W});
 if start:m.start(s,Fixed(),{'a':20,'b':10})
 return s
class Mechanics(unittest.TestCase):
 def runop(self,s,op,rolls=(),**q):return m.perform(s,dict(op=op,**q),Fixed(*rolls))
 def test_modifiers(self):self.assertEqual([m.mod(x) for x in (1,8,9,10,11,20,30)],[-5,-1,-1,0,0,5,10])
 def test_pb(self):self.assertEqual([m.pb(x) for x in (1,4,5,9,13,17,20)],[2,2,3,4,5,6,6])
 def test_xp_threshold(self):self.assertEqual([m.xp_level(x) for x in (0,299,300,899,900,355000)],[1,1,2,2,3,20])
 def test_advantage(self):self.assertEqual(m.d20(Fixed(2,19),2,True)['total'],21)
 def test_disadvantage(self):self.assertEqual(m.d20(Fixed(2,19),2,False,True)['total'],4)
 def test_cancel(self):self.assertEqual(m.d20(Fixed(11),0,True,True)['rolls'],[11])
 def test_critical_dice_not_modifier(self):self.assertEqual(m.dice(Fixed(8,8),'1d8+3',True)['total'],19)
 def test_check_natural_one_not_auto_failure(self):s,r=self.runop(setup(),'check',(1,),id='a',ability='str',proficiency=2,dc=10);self.assertTrue(r['success'])
 def test_attack_nat1(self):s,r=self.runop(setup(),'attack',(1,),id='a',target='b',weapon='blade',clear_path=True);self.assertFalse(r['hit'])
 def test_attack_nat20(self):s,r=self.runop(setup(),'attack',(20,1,1),id='a',target='b',weapon='blade',clear_path=True,cover=5);self.assertTrue(r['critical']);self.assertEqual(s['actors']['b']['hp'],20)
 def test_attack_budget(self):s,r=self.runop(setup(),'attack',(1,),id='a',target='b',weapon='blade',clear_path=True);self.assertRaises(m.RuleError,self.runop,s,'attack',(),id='a',target='b',weapon='blade',clear_path=True)
 def test_wrong_turn(self):self.assertRaises(m.RuleError,self.runop,setup(),'dash',(),id='b')
 def test_range(self):s=setup();s['actors']['b']['pos']=[4,4];self.assertRaises(m.RuleError,self.runop,s,'attack',(),id='a',target='b',weapon='blade',clear_path=True)
 def test_clear_path(self):self.assertRaises(m.RuleError,self.runop,setup(),'attack',(),id='a',target='b',weapon='blade')
 def test_damage_order(self):a=setup()['actors']['a'];a['resist']=['fire'];a['vulnerable']=['fire'];self.assertEqual(m.damage(a,7,'fire',Fixed())['damage'],6)
 def test_immunity(self):a=setup()['actors']['a'];a['immune']=['fire'];self.assertEqual(m.damage(a,50,'fire',Fixed())['damage'],0)
 def test_temp_hp(self):a=setup()['actors']['a'];a['temp']=5;m.damage(a,8,'fire',Fixed());self.assertEqual((a['hp'],a['temp']),(17,0))
 def test_heal_cap(self):a=setup()['actors']['a'];self.assertEqual(m.heal(a,100)['healed'],0)
 def test_massive_death(self):a=setup()['actors']['a'];m.damage(a,40,'fire',Fixed());self.assertTrue(a['dead'])
 def test_drop_and_heal(self):a=setup()['actors']['a'];m.damage(a,20,'fire',Fixed());self.assertIn('unconscious',a['conditions']);m.heal(a,1);self.assertNotIn('unconscious',a['conditions']);self.assertIn('prone',a['conditions'])
 def test_death_20(self):a=setup()['actors']['a'];m.damage(a,20,'fire',Fixed());m.death_save(a,Fixed(20));self.assertEqual(a['hp'],1)
 def test_death_1(self):a=setup()['actors']['a'];m.damage(a,20,'fire',Fixed());m.death_save(a,Fixed(1));self.assertEqual(a['death_fail'],2)
 def test_stable(self):a=setup()['actors']['a'];m.damage(a,20,'fire',Fixed());[m.death_save(a,Fixed(10)) for _ in range(3)];self.assertTrue(a['stable']);self.assertEqual(a['death_success'],0)
 def test_death_damage(self):a=setup()['actors']['a'];m.damage(a,20,'fire',Fixed());m.damage(a,1,'fire',Fixed(),True);self.assertEqual(a['death_fail'],2)
 def test_concentration(self):a=setup()['actors']['a'];a['concentration']='GM effect';r=m.damage(a,4,'fire',Fixed(2));self.assertFalse(r['concentration_save']['success']);self.assertIsNone(a['concentration'])
 def test_condition_concentration(self):a=setup()['actors']['a'];a['concentration']='GM effect';m.add_condition(a,'stunned');self.assertIsNone(a['concentration'])
 def test_exhaustion(self):s,r=self.runop(setup(),'exhaustion',(),id='a',level=2);self.assertEqual(m.speed(s['actors']['a']),20);self.assertEqual(m.bonus(s['actors']['a'],'str'),-1)
 def test_exhaustion_6(self):s,r=self.runop(setup(),'exhaustion',(),id='a',level=6);self.assertTrue(r['dead'])
 def test_auto_fail_save(self):a=setup()['actors']['a'];m.add_condition(a,'paralyzed');self.assertFalse(m.save_roll(a,'dex',1,Fixed())['success'])
 def test_poisoned_attack(self):s=setup();m.add_condition(s['actors']['a'],'poisoned');s,r=self.runop(s,'attack',(20,1),id='a',target='b',weapon='blade',clear_path=True);self.assertFalse(r['hit'])
 def test_movement(self):s,r=self.runop(setup(),'move',(),id='a',path=[[1,2]]);self.assertEqual(r['remaining'],25)
 def test_wall_corner(self):s=setup();s['walls']=[[1,2]];self.assertRaises(m.RuleError,self.runop,s,'move',(),id='a',path=[[2,2]])
 def test_difficult(self):s=setup();s['difficult']=[[1,2]];s,r=self.runop(s,'move',(),id='a',path=[[1,2]]);self.assertEqual(r['cost'],10)
 def test_reaction_required(self):s=setup();self.assertRaises(m.RuleError,self.runop,s,'move',(),id='a',path=[[0,1]])
 def test_disengage(self):s,r=self.runop(setup(),'disengage',(),id='a');s,r=self.runop(s,'move',(),id='a',path=[[0,1]]);self.assertEqual(r['position'],[0,1])
 def test_dash(self):s,r=self.runop(setup(),'dash',(),id='a');self.assertEqual(r['budget']['movement'],60)
 def test_stand(self):s=setup();m.add_condition(s['actors']['a'],'prone');s,r=self.runop(s,'stand',(),id='a');self.assertEqual(r['cost'],15)
 def test_opportunity(self):s,r=self.runop(setup(),'opportunity',(1,),id='b',target='a',weapon='blade',gm_trigger=True,clear_path=True);self.assertFalse(s['actors']['b']['budget']['reaction']);self.assertRaises(m.RuleError,self.runop,s,'opportunity',(),id='b',target='a',weapon='blade',gm_trigger=True,clear_path=True)
 def test_turn_and_round(self):s,r=self.runop(setup(),'next');self.assertEqual(r['actor'],'b');s,r=self.runop(s,'next');self.assertEqual((r['actor'],r['round']),('a',2))
 def test_death_save_at_turn(self):s=setup();m.damage(s['actors']['b'],25,'fire',Fixed());s,r=self.runop(s,'next',(20,));self.assertEqual(r['death_save']['hp'],1)
 def test_healing_word(self):s=setup();s['actors']['a']['hp']=5;s,r=self.runop(s,'cast',(4,4),id='a',target='a',spell='Healing Word',clear_path=True,components_ok=True);self.assertEqual(s['actors']['a']['hp'],16);self.assertEqual(s['actors']['a']['slots']['1'],1);self.assertTrue(s['actors']['a']['budget']['action'])
 def test_upcast(self):s=setup();s['actors']['a']['hp']=1;s,r=self.runop(s,'cast',(2,2,2,2),id='a',target='a',spell='Cure Wounds',slot=2,clear_path=True,components_ok=True);self.assertEqual(s['actors']['a']['hp'],12)
 def test_slot_limit_atomic(self):s=setup();s,r=self.runop(s,'cast',(1,1),id='a',target='a',spell='Healing Word',clear_path=True,components_ok=True);old=json.dumps(s,sort_keys=True);self.assertRaises(m.RuleError,self.runop,s,'cast',(),id='a',target='a',spell='Cure Wounds',clear_path=True,components_ok=True);self.assertEqual(old,json.dumps(s,sort_keys=True))
 def test_firebolt_scaling(self):s=setup();s['actors']['b']['pos']=[3,1];s,r=self.runop(s,'cast',(19,10,10),id='a',target='b',spell='Fire Bolt',clear_path=True,components_ok=True);self.assertEqual(r['attack']['effect']['damage'],20)
 def test_sacred_flame(self):s,r=self.runop(setup(),'cast',(1,8,8),id='a',target='b',spell='Sacred Flame',clear_path=True,components_ok=True,cover=5);self.assertFalse(r['save']['success']);self.assertEqual(r['effect']['damage'],16)
 def test_short_rest(self):s=setup(False);s['actors']['a']['hp']=1;s,r=self.runop(s,'short_rest',(4,),id='a',dice=1);self.assertEqual((r['healed'],r['hit_dice']),(5,4))
 def test_long_rest(self):s=setup(False);a=s['actors']['a'];a['slots']['1']=0;a['hp']=1;s,r=self.runop(s,'long_rest',(),id='a',completed_at_minute=480);self.assertEqual((r['hp'],r['slots']['1']),(20,2));self.assertRaises(m.RuleError,self.runop,s,'long_rest',(),id='a',completed_at_minute=1000)
 def test_inventory(self):s,r=self.runop(setup(),'inventory',(),id='a',name='Rope',delta=2);self.assertEqual(r['quantity'],2);self.assertRaises(m.RuleError,self.runop,s,'inventory',(),id='a',name='Rope',delta=-3)
 def test_xp_no_auto_level(self):s,r=self.runop(setup(),'xp',(),id='a',amount=10000);self.assertGreater(r['eligible_level'],r['actual_level'])
class Journal(unittest.TestCase):
 def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.p=Path(self.tmp.name)/'test.db';initialize(self.p,'seed')
 def tearDown(self):self.tmp.cleanup()
 def test_replay(self):apply(self.p,{'op':'note','text':'hello'},0);apply(self.p,{'op':'clock','minutes':15},1);self.assertEqual(verify(self.p)['events'],2)
 def test_stale_revision(self):apply(self.p,{'op':'clock','minutes':1},0);self.assertRaises(m.RuleError,apply,self.p,{'op':'clock','minutes':2},0);self.assertEqual(get(self.p)['revision'],1)
 def test_invalid_rollback(self):self.assertRaises(m.RuleError,apply,self.p,{'op':'clock','minutes':-1});self.assertEqual(journal(self.p),[])
 def test_tamper(self):apply(self.p,{'op':'clock','minutes':1});c=sqlite3.connect(self.p);c.execute("update events set state_hash='bad'");c.commit();c.close();self.assertRaises(m.RuleError,verify,self.p)
 def test_demo(self):from demo import demo;result=demo(Path(self.tmp.name)/'demo.db');self.assertTrue(result['replay']['verified']);self.assertGreater(result['replay']['events'],10)
class Bridge(unittest.TestCase):
 def test_open_page(self):r=retrieve('Fire Bolt','spell','SRD5.2.1');self.assertEqual(r['evidence']['page'],132);self.assertIn('Creative Commons',r['evidence']['attribution'])
 def test_no_wrong_source(self):r=retrieve('Fire Bolt','spell','XDMG');self.assertNotIn('evidence',r)
 def test_exact_pointer_without_archive(self):r=retrieve('Fireball','spell','XPHB');self.assertEqual(r['status'],'exact_source');self.assertNotIn('evidence',r)
if __name__=='__main__':unittest.main(verbosity=2)
