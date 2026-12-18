"""Regression and integration tests for new operations, source data and HTTP console."""
import json,random,tempfile,threading,unittest,urllib.request,urllib.error,re,sqlite3
from pathlib import Path
import mechanics as m
from test_mechanics import Fixed,SCORES,W
from tactical import clear_line,reachable,path_to,plan
from campaign import initialize,apply,apply_batch,get,verify,journal,fork
from monster_cards import build as build_monsters
from progression import build as build_progression,row
from local_server import make_server
ROOT=Path(__file__).resolve().parent

def setup(active=True,spells=None):
 s=m.new_state(10,10);m.create(s,'a','A','party',SCORES,40,15,[1,1],level=5,spell_ability='int',spells=spells or list(m.SPELLS),slots={'1':4,'2':3,'3':2,'4':1},attacks={'blade':W});m.create(s,'b','B','enemy',SCORES,40,14,[2,1],pc=False,attacks={'blade':W});m.create(s,'c','C','party',SCORES,30,13,[4,1],attacks={'blade':W})
 if active:m.start(s,Fixed(),{'a':20,'b':10,'c':5})
 return s

def op(s,operation,rolls=(),**kwargs):return m.perform(s,dict(op=operation,**kwargs),Fixed(*rolls))
def cast(s,name,rolls=(),**kwargs):return op(s,'cast',rolls,id='a',spell=name,components_ok=True,clear_path=True,**kwargs)
class Geometry(unittest.TestCase):
 def test_line_horizontal(self):s=setup();s['walls']=[[2,3]];self.assertFalse(clear_line(s,[1,3],[4,3]));self.assertTrue(clear_line(s,[1,2],[4,2]))
 def test_line_corner(self):s=setup();s['walls']=[[2,1]];self.assertFalse(clear_line(s,[1,1],[2,2]))
 def test_line_reversible(self):s=setup();s['walls']=[[2,3],[5,4]];self.assertEqual(clear_line(s,[1,1],[8,7]),clear_line(s,[8,7],[1,1]))
 def test_occupied_square(self):s=setup();c,p=reachable(s,s['actors']['a'],30,False);self.assertNotIn((2,1),c);self.assertNotIn((4,1),c)
 def test_difficult_cost(self):s=setup();s['difficult']=[[0,1]];c,p=reachable(s,s['actors']['a'],10,False);self.assertEqual(c[(0,1)],10)
 def test_avoid_oa(self):s=setup();c,p=reachable(s,s['actors']['a'],5);self.assertNotIn((0,1),c);self.assertIn((0,1),reachable(s,s['actors']['a'],5,False)[0])
 def test_path_matches_engine(self):s=setup();s['actors']['b']['pos']=[7,7];s['walls']=[[2,1]];c,p=reachable(s,s['actors']['a'],30);end=max(c,key=c.get);path=path_to(p,end);_,r=op(s,'move',id='a',path=path);self.assertEqual(r['cost'],c[end])
 def test_no_npc_on_player(self):s=setup();self.assertRaises(m.RuleError,op,s,'npc_turn',id='a',gm_confirmed=True,gm_visibility_cover_confirmed=True)
 def test_npc_attacks(self):s=setup();s,_=op(s,'next');p=plan(s,'b');self.assertEqual(p['commands'][-1]['op'],'attack');s,r=op(s,'npc_turn',(15,3),id='b',gm_confirmed=True,gm_visibility_cover_confirmed=True);self.assertTrue(r['results'][-1]['hit']);self.assertEqual(s['order'][s['turn']],'c')
 def test_npc_context_block(self):s=setup();s,_=op(s,'next');s['actors']['b']['conditions']=['frightened'];s,r=op(s,'npc_turn',id='b',gm_confirmed=True,gm_visibility_cover_confirmed=True);self.assertIsNone(r['next']);self.assertEqual(s['order'][s['turn']],'b')
 def test_npc_visibility_confirmation(self):s=setup();s,_=op(s,'next');self.assertRaises(m.RuleError,op,s,'npc_turn',id='b',gm_confirmed=True)
class Attacks(unittest.TestCase):
 def test_approved_multiattack(self):s=setup(False);s,_=op(s,'configure_attacks',id='a',count=2,gm_confirmed=True);m.start(s,Fixed(),{'a':20,'b':10,'c':5});spec={'target':'b','weapon':'blade','clear_path':True};s,r=op(s,'attack_sequence',(15,3,15,4),id='a',attacks=[spec,spec]);self.assertEqual(r['count'],2);self.assertEqual(s['actors']['b']['hp'],27);self.assertFalse(s['actors']['a']['budget']['action'])
 def test_multiattack_limit(self):s=setup();spec={'target':'b','weapon':'blade','clear_path':True};self.assertRaises(m.RuleError,op,s,'attack_sequence',id='a',attacks=[spec,spec])
 def test_multiattack_rollback(self):s=setup();s['actors']['a']['attacks_per_action']=2;spec={'target':'b','weapon':'blade','clear_path':True};self.assertRaises(m.RuleError,op,s,'attack_sequence',(15,3),id='a',attacks=[spec,dict(spec,target='missing')]);self.assertEqual(s['actors']['b']['hp'],40);self.assertTrue(s['actors']['a']['budget']['action'])
 def test_wall_blocks_sequence(self):s=setup();s['actors']['b']['pos']=[2,2];s['walls']=[[2,1]];self.assertRaises(m.RuleError,op,s,'attack_sequence',id='a',attacks=[{'target':'b','weapon':'blade','clear_path':True}])
class Spells(unittest.TestCase):
 def test_registry(self):
  from spell_registry import EXTRA_SPELLS
  self.assertTrue(set(EXTRA_SPELLS)|{'Fire Bolt','Sacred Flame','Cure Wounds','Healing Word'} <= set(m.SPELLS))
 def test_magic_missile(self):s,r=cast(setup(),'Magic Missile',(3,),targets=['b']*3,visible=True,gm_no_shield=True);self.assertEqual(s['actors']['b']['hp'],28);self.assertEqual(s['actors']['a']['slots']['1'],3)
 def test_magic_missile_split(self):s,r=cast(setup(),'Magic Missile',(1,2,3),targets=['b','b','c'],visible=True,gm_no_shield=True,roll_mode='per_dart');self.assertEqual((s['actors']['b']['hp'],s['actors']['c']['hp']),(35,26))
 def test_magic_missile_shield_gate(self):s=setup();self.assertRaises(m.RuleError,cast,s,'Magic Missile',targets=['b']*3,visible=True);self.assertEqual(s['actors']['a']['slots']['1'],4)
 def test_magic_missile_upcast(self):s,r=cast(setup(),'Magic Missile',(2,),slot=2,targets=['b']*4,visible=True,gm_no_shield=True);self.assertEqual(s['actors']['b']['hp'],28)
 def test_false_life(self):s,r=cast(setup(),'False Life',(2,3),slot=2);self.assertEqual(s['actors']['a']['temp'],14)
 def test_false_life_keep_higher(self):s=setup();s['actors']['a']['temp']=20;s,r=cast(s,'False Life',(1,1));self.assertEqual(r['temp'],20)
 def test_fireball(self):s,r=cast(setup(),'Fireball',(*([4]*8),1,20),center=[3,1],targets=['b','c'],gm_area_confirmed=True);self.assertEqual((s['actors']['b']['hp'],s['actors']['c']['hp']),(8,14));self.assertIn('a',r['candidates'])
 def test_fireball_no_area_confirmation(self):self.assertRaises(m.RuleError,cast,setup(),'Fireball',center=[3,1],targets=['b'])
 def test_fireball_slot_rollback(self):s=setup();self.assertRaises(m.RuleError,cast,s,'Fireball',center=[3,1],targets=['b'],slot=2,gm_area_confirmed=True);self.assertEqual(s['actors']['a']['slots']['2'],3)
 def test_acid_splash(self):s,r=cast(setup(),'Acid Splash',(3,4,1,20),center=[2,1],targets=['a','b'],gm_area_confirmed=True);self.assertEqual((s['actors']['a']['hp'],s['actors']['b']['hp']),(33,40))
 def test_ray_frost_expiry(self):s=setup();s['actors']['b']['pos']=[3,1];s,r=cast(s,'Ray of Frost',(15,3,4),target='b');self.assertEqual(m.speed(s['actors']['b']),20);s,_=op(s,'next');self.assertEqual(s['actors']['b']['budget']['movement'],20);s,_=op(s,'next');s,_=op(s,'next');self.assertEqual(m.speed(s['actors']['b']),30)
 def test_ray_frost_miss(self):s=setup();s['actors']['b']['pos']=[3,1];s,r=cast(s,'Ray of Frost',(1,),target='b');self.assertNotIn('timed_effects',s['actors']['b'])
 def test_shocking_grasp(self):s,r=cast(setup(),'Shocking Grasp',(15,3,4),target='b');self.assertTrue(s['actors']['b']['oa_blocked']);s,r=op(s,'move',id='a',path=[[0,1]]);s,_=op(s,'next');self.assertFalse(s['actors']['b']['oa_blocked'])
 def test_guiding_bolt(self):s=setup();s['actors']['b']['pos']=[3,1];s,r=cast(s,'Guiding Bolt',(15,1,1,1,1),target='b');self.assertTrue(s['actors']['b']['guided']);s,_=op(s,'next');s,_=op(s,'next');s,r=op(s,'attack',(3,15,4),id='c',target='b',weapon='blade',clear_path=True);self.assertEqual(r['mode'],'advantage');self.assertFalse(s['actors']['b']['guided'])
 def test_guiding_expiry_end_next(self):
  s=setup();s['actors']['b']['pos']=[3,1];s,_=cast(s,'Guiding Bolt',(15,1,1,1,1),target='b')
  for _ in range(3):s,_=op(s,'next')
  self.assertTrue(s['actors']['b']['guided']);s,_=op(s,'next');self.assertFalse(s['actors']['b']['guided'])
 def test_poison_spray(self):s=setup();s['actors']['b']['pos']=[3,1];s,r=cast(s,'Poison Spray',(15,4,5),target='b');self.assertEqual(s['actors']['b']['hp'],31)
 def test_inflict_wounds_success_half(self):s,r=cast(setup(),'Inflict Wounds',(6,6,20),target='b');self.assertEqual(s['actors']['b']['hp'],34)
 def test_lesser_restoration(self):s=setup();s['actors']['a']['conditions']=['poisoned'];s,r=cast(s,'Lesser Restoration',target='a',condition='poisoned');self.assertNotIn('poisoned',s['actors']['a']['conditions']);self.assertFalse(s['actors']['a']['budget']['bonus'])
 def test_spare_dying(self):s=setup();s['actors']['c'].update(hp=0,conditions=['unconscious','prone']);s,r=cast(s,'Spare the Dying',target='c');self.assertTrue(s['actors']['c']['stable'])
 def test_cast_wall(self):s=setup();s['actors']['b']['pos']=[3,1];s['walls']=[[2,1]];self.assertRaises(m.RuleError,cast,s,'Ray of Frost',target='b')
class Story(unittest.TestCase):
 def test_world_travel(self):s=setup(False);s,_=op(s,'location_add',key='town',name='Town');s,r=op(s,'travel',key='town',minutes=60);self.assertEqual((s['minutes'],s['world']['locations']['town']['visits']),(60,1))
 def test_quest(self):s=setup(False);s,_=op(s,'quest_add',key='quest',title='Find a key',objectives=['Find']);self.assertRaises(m.RuleError,op,s,'quest_update',key='quest',status='completed');s,r=op(s,'quest_update',key='quest',objective=0,status='completed');self.assertEqual(r['status'],'completed')
 def test_npc_relationship(self):s=setup(False);s,_=op(s,'npc_add',key='innkeeper',name='Innkeeper',personality='Guarded',goal='Protect town');s,_=op(s,'relationship',key='innkeeper',delta=70,reason='Saved town');s,r=op(s,'relationship',key='innkeeper',delta=70,reason='Second rescue');self.assertEqual(r['attitude'],100);self.assertEqual(len(s['world']['npcs']['innkeeper']['memories']),2)
 def test_fact_visibility(self):s,r=op(setup(False),'fact',text='Hidden key',visibility='gm');self.assertEqual(s['world']['facts'][0]['visibility'],'gm');self.assertRaises(m.RuleError,op,s,'fact',text='x',visibility='invalid')
 def test_xp_levelup(self):s=setup(False);self.assertRaises(m.RuleError,op,s,'level_up',id='a',hp_gain=7,gm_confirmed=True);s,_=op(s,'xp',id='a',amount=100000);s,r=op(s,'level_up',id='a',hp_gain=7,gm_confirmed=True);self.assertEqual((r['level'],r['max_hp']),(6,47))
 def test_milestone_once(self):s=setup(False);s,_=op(s,'milestone',key='win',actors=['a'],reason='Quest finished');s,r=op(s,'level_up',id='a',hp_gain=5,method='milestone',milestone='win',gm_confirmed=True);self.assertEqual(r['level'],6);self.assertRaises(m.RuleError,op,s,'level_up',id='a',hp_gain=5,method='milestone',milestone='win',gm_confirmed=True)
 def test_transfer(self):s=setup(False);s,_=op(s,'inventory',id='a',name='Rope',delta=2);s,_=op(s,'transfer',id='a',target='c',name='Rope',quantity=2);self.assertNotIn('Rope',s['actors']['a']['inventory']);self.assertEqual(s['actors']['c']['inventory']['Rope'],2)
 def test_reset_preserves_pc(self):s=setup(False);s,r=op(s,'encounter_reset',gm_confirmed=True);self.assertEqual(set(s['actors']),{'a','c'});self.assertEqual(r['removed'],['b'])
 def test_deploy_atomic_swap(self):s,r=op(setup(False),'deploy',positions={'a':[2,1],'b':[1,1]});self.assertEqual(s['actors']['a']['pos'],[2,1]);self.assertRaises(m.RuleError,op,s,'deploy',positions={'a':[1,1]})
class Data(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.monsters=build_monsters();cls.progress=build_progression()
 def test_monster_count(self):self.assertEqual((self.monsters['indexed_names'],len(self.monsters['cards'])),(330,330));self.assertEqual(self.monsters['missing'],[])
 def test_dragon_anomaly(self):
  c=self.monsters['cards']['Young White Dragon'];self.assertEqual(c['save_bonuses']['int'],2);self.assertTrue(c['source_anomalies']);self.assertRaises(m.RuleError,op,m.new_state(),'spawn_srd',id='x',monster='Young White Dragon',position=[0,0],gm_confirmed=True,gm_single_square=True)
 def test_monster_values(self):c=self.monsters['cards']['Aboleth'];self.assertEqual((c['hp'],c['ac'],c['save_bonuses']['wis'],c['xp']),(150,17,6,5900));self.assertEqual(c['page'],258)
 def test_monster_save_overrides(self):s=m.new_state();s,r=op(s,'spawn_srd',id='x',monster='Aboleth',position=[0,0],gm_confirmed=True,gm_single_square=True);s,r=op(s,'save',(10,),id='x',ability='wis',dc=16);self.assertTrue(r['success']);self.assertEqual(r['bonus'],6)
 def test_monster_gate(self):self.assertRaises(m.RuleError,op,m.new_state(),'spawn_srd',id='x',monster='Aboleth',position=[0,0],gm_confirmed=True)
 def test_monster_attack_partial(self):c=self.monsters['cards']['Goblin Warrior'];self.assertNotIn('Scimitar',c['simple_attack_candidates']);self.assertEqual(c['hp'],10)
 def test_progression_count(self):self.assertEqual(sum(len(v['levels']) for v in self.progress['classes'].values()),240)
 def test_progression_slots(self):self.assertEqual(row('Wizard',5)['spell_slots'],{'1':4,'2':3,'3':2});self.assertEqual(row('Paladin',5)['spell_slots'],{'1':4,'2':2});self.assertEqual(row('Warlock',5)['resources']['pact_slot_level'],3)
 def test_progression_features(self):self.assertIn('Two Extra Attacks',row('Fighter',11)['features']);self.assertEqual(row('Rogue',19)['resources']['sneak_attack'],'10d6')
 def test_build_draft(self):d=json.loads((ROOT/'sample-character.json').read_text());s,r=op(m.new_state(),'create_draft',id='pc',name='Player',position=[1,1],draft=d,gm_confirmed=True);self.assertTrue(s['actors']['pc']['origin']['partial']);self.assertEqual(s['actors']['pc']['hp'],r['draft']['hp'])
 def test_update_slots(self):s=setup(False);s['actors']['a']['slots']['1']=2;s,r=op(s,'update_build',id='a',gm_confirmed=True,changes={'slots':{'1':5,'2':3,'3':2,'4':1}});self.assertEqual(r['slots']['1'],3)
class JournalAndHTTP(unittest.TestCase):
 def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.p=Path(self.tmp.name)/'campaign.sqlite3';initialize(self.p,'v05')
 def tearDown(self):self.tmp.cleanup()
 def test_batch_rollback(self):self.assertRaises(m.RuleError,apply_batch,self.p,[{'op':'note','text':'hello'},{'op':'clock','minutes':-1}],0);self.assertEqual(get(self.p)['revision'],0);self.assertEqual(journal(self.p),[])
 def test_batch_replay(self):r=apply_batch(self.p,[{'op':'session_start'},{'op':'location_add','key':'town','name':'Town'},{'op':'travel','key':'town','minutes':20}],0);self.assertEqual(r['revision'],3);self.assertEqual(verify(self.p)['events'],3)
 def test_fork(self):apply_batch(self.p,[{'op':'clock','minutes':10},{'op':'clock','minutes':20}]);p=self.p.with_name('fork.db');fork(self.p,p,1);apply(p,{'op':'clock','minutes':5});self.assertEqual(get(p)['state']['minutes'],15);self.assertEqual(get(self.p)['state']['minutes'],30);self.assertEqual(verify(p)['events'],2)
 def test_old_demo_replay(self):self.assertEqual(verify(ROOT/'demo-campaign.sqlite3')['events'],15)
 def test_http(self):
  server=make_server(self.p,0);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();url=f'http://127.0.0.1:{server.server_port}'
  try:
   with urllib.request.urlopen(url) as f:html=f.read().decode();self.assertIn('GM console',html);token=re.search(r"const token='([^']+)'",html)[1]
   def req(path,data=None,auth=True):
    headers={'Content-Type':'application/json'}
    if auth:headers['X-GM-Token']=token
    with urllib.request.urlopen(urllib.request.Request(url+path,json.dumps(data).encode() if data is not None else None,headers)) as f:return json.load(f)
   self.assertEqual(req('/api/state')['revision'],0)
   r=req('/api/commands',{'revision':0,'commands':[{'op':'note','text':'http'}]});self.assertEqual(r['revision'],1)
   for revision,auth,code in [(0,True,409),(1,False,403)]:
    with self.assertRaises(urllib.error.HTTPError) as ctx:req('/api/commands',{'revision':revision,'commands':[{'op':'note','text':'reject'}]},auth)
    self.assertEqual(ctx.exception.code,code)
   self.assertTrue(req('/api/verify')['verified']);self.assertEqual(req('/api/rule?name=Fireball&category=spell&source=SRD5.2.1')['evidence']['page'],131)
  finally:server.shutdown();server.server_close();thread.join()

class ClassFeatures(unittest.TestCase):
 def enabled(self,cls,slots=False):
  s=setup(False);s,r=op(s,'enable_class',id='a',class_name=cls,sync_slots=slots,sync_attacks=True,gm_confirmed=True);return s
 def combat(self,cls,slots=False):
  s=self.enabled(cls,slots);m.start(s,Fixed(),{'a':20,'b':10,'c':5});return s
 def test_fighter_extra_attack(self):s=self.enabled('Fighter');self.assertEqual(s['actors']['a']['attacks_per_action'],2)
 def test_second_wind(self):s=self.combat('Fighter');s['actors']['a']['hp']=12;s,r=op(s,'second_wind',(8,),id='a');self.assertEqual(s['actors']['a']['hp'],25);self.assertEqual(r['remaining'],2);self.assertFalse(s['actors']['a']['budget']['bonus'])
 def test_action_surge_restricted(self):
  s=self.combat('Fighter');s,_=op(s,'dodge',id='a');s,_=op(s,'action_surge',id='a');self.assertRaises(m.RuleError,cast,s,'Fireball',center=[2,1],targets=['b'],gm_area_confirmed=True);s,r=op(s,'dash',id='a');self.assertFalse(s['actors']['a']['budget']['action']);self.assertRaises(m.RuleError,op,s,'action_surge',id='a')
 def test_recharge(self):
  s=self.combat('Fighter');s,_=op(s,'second_wind',(4,),id='a');s,_=op(s,'dodge',id='a');s,_=op(s,'action_surge',id='a');s,_=op(s,'end');s,r=op(s,'short_rest',id='a',dice=0);self.assertEqual(r['class_resources'],{'second_wind':3,'action_surge':1})
 def test_cunning_action(self):s=self.combat('Rogue');s,r=op(s,'cunning_action',id='a',choice='dash');self.assertEqual(r['budget']['movement'],60);self.assertTrue(r['budget']['action']);self.assertFalse(r['budget']['bonus'])
 def test_lay_on_hands(self):s=self.combat('Paladin');s['actors']['b']['hp']=15;s['actors']['b']['conditions']=['poisoned'];s,r=op(s,'lay_on_hands',id='a',target='b',heal=10,cure_poison=True,gm_touch=True);self.assertEqual(r['remaining'],10);self.assertEqual(s['actors']['b']['hp'],25);self.assertNotIn('poisoned',s['actors']['b']['conditions'])
 def test_pact_magic_rest(self):s=self.enabled('Warlock',True);a=s['actors']['a'];self.assertEqual(a['slot_max'],{'3':2});a['slots']['3']=0;s,r=op(s,'short_rest',id='a',dice=0);self.assertEqual(s['actors']['a']['slots'],{'3':2})
 def test_full_caster_slots(self):s=self.enabled('Wizard',True);a=s['actors']['a'];self.assertEqual(a['slot_max'],{'1':4,'2':3,'3':2});self.assertEqual(a['spell_ability'],'int')
 def test_level_up_resource_sync(self):s=self.enabled('Fighter');s,_=op(s,'xp',id='a',amount=100000);s,r=op(s,'level_up',id='a',hp_gain=8,gm_confirmed=True);self.assertEqual(s['actors']['a']['class_engine']['maximum']['second_wind'],3)

class VerticalSlice(unittest.TestCase):
 def test_stop_on_defeat(self):
  s=setup();s['actors']['a']['attacks_per_action']=2;s['actors']['b']['hp']=1;spec={'target':'b','weapon':'blade','clear_path':True};s,r=op(s,'attack_sequence',(15,3),id='a',attacks=[spec,spec],stop_on_defeat=True);self.assertEqual((r['count'],r['skipped']),(1,1));self.assertTrue(s['actors']['b']['dead'])
 def test_tactical_attack_wall(self):
  s=setup();s['actors']['b']['pos']=[2,2];s['walls']=[[2,1]];self.assertRaises(m.RuleError,op,s,'tactical_attack',id='a',target='b',weapon='blade',clear_path=True)
 def test_campaign_complete(self):
  from demo_v05 import run
  with tempfile.TemporaryDirectory() as tmp:
   r=run(Path(tmp)/'demo.db');self.assertEqual(r['replay']['events'],80);self.assertEqual(r['quest']['status'],'completed');self.assertEqual(r['party']['bran']['level'],6)

if __name__=='__main__':unittest.main(verbosity=2)
