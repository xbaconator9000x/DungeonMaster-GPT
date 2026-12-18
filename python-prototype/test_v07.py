"""v0.7 regression, mechanics, narrative, and transport tests."""
import copy,json,random,tempfile,threading,unittest,urllib.request,urllib.error,re
from pathlib import Path
import mechanics as m
from test_v05 import setup,op,cast
from test_mechanics import Fixed,SCORES,W
from session import perspective,public_view
from session_bridge import request,review,commit
from campaign import get,apply,apply_batch,verify,initialize,digest,fork
from demo_v06 import bootstrap
from gm_context import project
from encounter_tools import budget,assess,suggestions
from spell_v07 import area_candidates
from local_server import make_server

def narrative_fixture():
    s=setup(False);s,_=op(s,'npc_add',key='ferryman',name='Ferryman',personality='Watchful',goal='Protect the crossing');return s

def cmd(s,name,rolls=(),**q):return op(s,name,rolls,gm_confirmed=True,**q)

class Narrative(unittest.TestCase):
    def test_persona(self):
        s,r=cmd(narrative_fixture(),'persona_set',id='a',traits=['patient','curious'],voice='Soft-spoken',goal='Locate the ruins',fear='Deep water');self.assertEqual(r['persona'],'a');self.assertEqual(perspective(s,'a',True)['persona']['goal'],'Locate the ruins');self.assertNotIn('goal',public_view(s)['personas']['a'])
    def test_persona_unknown(self):self.assertRaises(m.RuleError,cmd,narrative_fixture(),'persona_set',id='x',traits=['patient'],voice='Soft-spoken',goal='Goal')
    def test_persona_requires_approval(self):self.assertRaises(m.RuleError,op,narrative_fixture(),'persona_set',id='a',traits=['patient'],voice='Soft-spoken',goal='Goal')
    def test_private_memory(self):
        s,_=cmd(narrative_fixture(),'memory_add',key='rumor',text='Hidden path',knowers=['ferryman']);self.assertEqual(len(perspective(s,'ferryman')['memories']),1);self.assertFalse(perspective(s,'a')['memories']);self.assertFalse(public_view(s)['memories'])
    def test_gm_memory(self):
        s,_=cmd(narrative_fixture(),'memory_add',key='secret',text='GM only',knowers=['a'],visibility='gm');self.assertFalse(perspective(s,'a')['memories']);self.assertEqual(len(perspective(s,'a',True)['memories']),1);self.assertRaises(m.RuleError,cmd,s,'memory_reveal',key='secret',by='a',party=True)
    def test_reveal_requires_knower(self):
        s,_=cmd(narrative_fixture(),'memory_add',key='rumor',text='Hidden path',knowers=['ferryman']);self.assertRaises(m.RuleError,cmd,s,'memory_reveal',key='rumor',by='a',party=True)
    def test_reveal_to_recipient(self):
        s,_=cmd(narrative_fixture(),'memory_add',key='rumor',text='Hidden path',knowers=['ferryman']);s,r=cmd(s,'memory_reveal',key='rumor',by='ferryman',to=['a']);self.assertEqual(r['knowers'],['a','ferryman']);self.assertEqual(len(perspective(s,'a')['memories']),1);self.assertFalse(perspective(s,'c')['memories'])
    def test_public_reveal(self):
        s,_=cmd(narrative_fixture(),'memory_add',key='rumor',text='Hidden path',knowers=['ferryman']);s,_=cmd(s,'memory_reveal',key='rumor',by='ferryman',party=True);self.assertEqual(len(project(s)['narrative']['memories']),1)
    def test_dialogue_visibility(self):
        s,_=cmd(narrative_fixture(),'dialogue',id='ferryman',text='Only you know.',participants=['a'],visibility='private');s,_=cmd(s,'dialogue',id='ferryman',text='GM note as dialogue',participants=['a'],visibility='gm');self.assertEqual(len(perspective(s,'a')['dialogue']),1);self.assertFalse(perspective(s,'c')['dialogue']);self.assertFalse(public_view(s)['dialogue'])
    def test_public_dialogue(self):
        s,_=cmd(narrative_fixture(),'dialogue',id='a',text='Hello');self.assertEqual(project(s)['narrative']['dialogue'][0]['text'],'Hello')
    def test_social_success(self):
        s,r=cmd(narrative_fixture(),'social_check',(20,),id='a',npc='ferryman',skill='persuasion',dc=12,proficiency=1,success_delta=10,failure_delta=-4,reason='Offered aid');self.assertTrue(r['check']['success']);self.assertEqual(s['world']['npcs']['ferryman']['attitude'],10)
    def test_social_failure(self):
        s,r=cmd(narrative_fixture(),'social_check',(1,),id='a',npc='ferryman',skill='persuasion',dc=12,success_delta=10,failure_delta=-4,reason='Offered aid');self.assertFalse(r['check']['success']);self.assertEqual(r['relationship']['attitude'],-4)
    def test_social_in_combat(self):
        s=narrative_fixture();s,_=op(s,'start',(10,10,10));self.assertRaises(m.RuleError,cmd,s,'social_check',id='a',npc='ferryman',skill='insight',dc=10,reason='Check')
    def test_summary_redaction(self):
        s,_=cmd(narrative_fixture(),'session_close',text='Secret summary',visibility='gm');self.assertFalse(public_view(s)['summaries']);self.assertEqual(len(public_view(s,True)['summaries']),1)

class Reaction(unittest.TestCase):
    def test_attack_before_move(self):
        s,r=cmd(setup(),'reaction_move',(15,4),id='a',path=[[0,1]],reactions={'b':'blade'});self.assertEqual(s['actors']['a']['hp'],33);self.assertEqual(r['position'],[0,1]);self.assertFalse(s['actors']['b']['budget']['reaction']);self.assertTrue(s['actors']['a']['budget']['action'])
    def test_decline(self):
        s,r=cmd(setup(),'reaction_move',id='a',path=[[0,1]],reactions={'b':None});self.assertTrue(s['actors']['b']['budget']['reaction']);self.assertTrue(r['reactions'][0]['declined'])
    def test_no_policy(self):
        s=setup();self.assertRaises(m.RuleError,cmd,s,'reaction_move',id='a',path=[[0,1]],reactions={});self.assertEqual(s['actors']['a']['pos'],[1,1])
    def test_disengage(self):
        s,_=op(setup(),'disengage',id='a');s,r=cmd(s,'reaction_move',id='a',path=[[0,1]],reactions={});self.assertFalse(r['reactions'])
    def test_interrupt_on_zero_hp(self):
        s=setup();s['actors']['a']['hp']=2;s,r=cmd(s,'reaction_move',(15,4),id='a',path=[[0,1]],reactions={'b':'blade'});self.assertTrue(r['stopped']);self.assertEqual(r['position'],[1,1]);self.assertEqual(s['actors']['a']['hp'],0)
    def test_route_preflight(self):self.assertRaises(m.RuleError,cmd,setup(),'reaction_move',id='a',path=[[0,1],[9,9]],reactions={'b':'blade'})
    def test_contextual_reactor(self):
        s=setup();s['actors']['b']['conditions']=['blinded'];self.assertRaises(m.RuleError,cmd,s,'reaction_move',id='a',path=[[0,1]],reactions={'b':'blade'})

class Automation(unittest.TestCase):
    def test_stops_at_manual(self):
        s,r=cmd(setup(),'auto_run',gm_visibility_cover_confirmed=True);self.assertEqual(r['reason'],'manual_turn');self.assertFalse(r['steps'])
    def test_runs_until_manual(self):
        s,_=op(setup(),'next');s,r=cmd(s,'auto_run',(15,3),gm_visibility_cover_confirmed=True);self.assertEqual([x['actor'] for x in r['steps']],['b']);self.assertEqual(r['current'],'c')
    def test_limit(self):
        s=setup();s,_=op(s,'control_mode',id='a',mode='companion',gm_confirmed=True);s,r=cmd(s,'auto_run',(15,3),gm_visibility_cover_confirmed=True,limit=1);self.assertEqual(r['reason'],'limit');self.assertEqual(len(r['steps']),1)
    def test_context_review(self):
        s,_=op(setup(),'next');s['actors']['b']['conditions']=['frightened'];s,r=cmd(s,'auto_run',gm_visibility_cover_confirmed=True);self.assertEqual(r['reason'],'gm_review');self.assertEqual(r['current'],'b')
    def test_outcome_gate(self):
        s=setup();m.kill(s['actors']['b']);s,r=cmd(s,'auto_run',gm_visibility_cover_confirmed=True);self.assertEqual(r['reason'],'encounter_outcome_review')

class Combos(unittest.TestCase):
    def setup(self):
        s=setup(False);a=s['actors']['a'];a['attacks']={'club':dict(W,bonus=6,damage='1d4+3',type='bludgeoning'),'dagger':dict(W,bonus=6,damage='1d4+3',type='piercing'),'handaxe':dict(W,bonus=6,damage='1d6+3'),'greataxe':dict(W,bonus=6,damage='1d12+3')};s['actors']['c']['pos']=[2,2];defs={k:{'weapon':k.title(),'ability':'str','mastery':True} for k in a['attacks']};s,_=cmd(s,'enable_combos',id='a',profiles=defs);s,_=op(s,'start',initiatives={'a':20,'b':10,'c':5});return s
    def test_nick(self):
        s,r=cmd(self.setup(),'light_sequence',(15,4,15,4),id='a',weapon='club',target='b',extra_weapon='dagger',extra_target='b',gm_clear_and_visible=True);self.assertTrue(r['nick']);self.assertTrue(s['actors']['a']['budget']['bonus']);self.assertEqual(s['actors']['b']['hp'],29);self.assertFalse(s['actors']['a']['budget']['action'])
    def test_light_bonus(self):
        s,r=cmd(self.setup(),'light_sequence',(15,4,15,4),id='a',weapon='club',target='b',extra_weapon='handaxe',extra_target='b',gm_clear_and_visible=True);self.assertFalse(r['nick']);self.assertFalse(s['actors']['a']['budget']['bonus'])
    def test_light_same_weapon(self):self.assertRaises(m.RuleError,cmd,self.setup(),'light_sequence',id='a',weapon='club',target='b',extra_weapon='club',extra_target='b',gm_clear_and_visible=True)
    def test_cleave(self):
        s,r=cmd(self.setup(),'cleave_attack',(15,6,15,6),id='a',weapon='greataxe',target='b',extra_target='c',gm_clear_and_visible=True);self.assertTrue(r['extra']['hit']);self.assertEqual(s['actors']['b']['hp'],31);self.assertEqual(s['actors']['c']['hp'],24)
    def test_cleave_miss(self):
        s,r=cmd(self.setup(),'cleave_attack',(1,),id='a',weapon='greataxe',target='b',extra_target='c',gm_clear_and_visible=True);self.assertIsNone(r['extra'])
    def test_cleave_same_target(self):self.assertRaises(m.RuleError,cmd,self.setup(),'cleave_attack',id='a',weapon='greataxe',target='b',extra_target='b',gm_clear_and_visible=True)
    def test_cleave_out_of_reach(self):
        s=self.setup();s['actors']['c']['pos']=[3,2];self.assertRaises(m.RuleError,cmd,s,'cleave_attack',id='a',weapon='greataxe',target='b',extra_target='c',gm_clear_and_visible=True)

class Spells(unittest.TestCase):
    def setup(self):
        s=setup();s['actors']['a']['slots'].update({'5':1,'6':1,'9':1});return s
    def test_registry(self):self.assertEqual(len(m.SPELLS),36)
    def test_mockery_hit(self):
        s,r=cast(self.setup(),'Vicious Mockery',(1,4,4),target='b',audible=True);self.assertEqual(s['actors']['b']['hp'],32);self.assertTrue(s['actors']['b']['advanced_mods']['sap'])
        s,_=op(s,'next');s,r=op(s,'attack',(19,1),id='b',target='a',weapon='blade',clear_path=True);self.assertEqual(r['mode'],'disadvantage');self.assertFalse(s['actors']['b'].get('advanced_mods'))
    def test_mockery_expire(self):
        s,_=cast(self.setup(),'Vicious Mockery',(1,4,4),target='b',visible=True);s,_=op(s,'next');s,_=op(s,'next');self.assertFalse(s['actors']['b'].get('advanced_mods'))
    def test_mockery_save(self):
        s,r=cast(self.setup(),'Vicious Mockery',(20,),target='b',visible=True);self.assertTrue(r['save']['success']);self.assertEqual(s['actors']['b']['hp'],40)
    def test_sickness_hit(self):
        s,r=cast(self.setup(),'Ray of Sickness',(18,17,4,4),target='b',gm_poison_condition_confirmed=True);self.assertIn('poisoned',m.cond(s['actors']['b']));self.assertEqual(s['actors']['b']['hp'],32)
    def test_sickness_immune(self):
        s,r=cast(self.setup(),'Ray of Sickness',(18,17,4,4),target='b',gm_poison_condition_confirmed=True,gm_target_poison_immune=True);self.assertNotIn('poisoned',m.cond(s['actors']['b']))
    def test_burning_area(self):
        s=self.setup();a=s['actors']['a'];self.assertEqual(area_candidates(s,a,'Burning Hands',{'direction':[1,0]}),['b','c']);s,r=cast(s,'Burning Hands',(4,4,4,1,20),direction=[1,0],targets=['b','c'],gm_area_confirmed=True);self.assertEqual([s['actors'][id]['hp'] for id in ('b','c')],[28,24])
    def test_area_omitted_ally(self):self.assertRaises(m.RuleError,cast,self.setup(),'Burning Hands',direction=[1,0],targets=['b'],gm_area_confirmed=True)
    def test_shatter_construct(self):
        s=self.setup();s['actors']['b']['creature_type']='construct';s['actors']['a']['creature_type']='humanoid';s['actors']['c']['creature_type']='humanoid';s,r=cast(s,'Shatter',(4,4,4,20,1,20,20),center=[2,1],targets=['a','b','c'],gm_area_confirmed=True);self.assertEqual(s['actors']['b']['hp'],28);self.assertEqual(r['effects'][1]['save']['mode'],'disadvantage')
    def test_line(self):
        s=self.setup();s['actors']['c']['pos']=[4,2];s,r=cast(s,'Lightning Bolt',tuple([2]*8+[1]),direction=[1,0],targets=['b'],gm_area_confirmed=True);self.assertEqual(s['actors']['b']['hp'],24);self.assertEqual(s['actors']['c']['hp'],30)
    def test_cone_of_cold(self):
        s=self.setup();s['actors']['b']['hp']=5;s,r=cast(s,'Cone of Cold',tuple([4]*8+[1,20]),direction=[1,0],targets=['b','c'],gm_area_confirmed=True);self.assertEqual(s['actors']['b']['death_form'],'frozen_statue')
    def test_disintegrate_save(self):
        s,r=cast(self.setup(),'Disintegrate',(20,),target='b',visible=True);self.assertTrue(r['save']['success']);self.assertEqual(s['actors']['b']['hp'],40)
    def test_disintegrate_zero(self):
        s,r=cast(self.setup(),'Disintegrate',tuple([1]+[2]*10),target='b',visible=True);self.assertTrue(s['actors']['b']['dead']);self.assertEqual(s['actors']['b']['death_form'],'disintegrated')
    def test_power_word_kill(self):
        s,r=cast(self.setup(),'Power Word Kill',target='b',visible=True);self.assertTrue(r['instant_death']);self.assertTrue(s['actors']['b']['dead'])
    def test_power_word_damage(self):
        s=self.setup();s['actors']['b'].update(hp=120,max_hp=120);s,r=cast(s,'Power Word Kill',tuple([5]*12),target='b',visible=True);self.assertFalse(r['instant_death']);self.assertEqual(s['actors']['b']['hp'],60)

class RestAndBudget(unittest.TestCase):
    def test_budget(self):self.assertEqual(budget([1,1,1,1]),{'low':200,'moderate':300,'high':400})
    def test_mixed_budget(self):self.assertEqual(budget([1,2]),{'low':150,'moderate':225,'high':300})
    def test_assess(self):self.assertEqual(assess([1]*4,{'Giant Wasp':2})['total_xp'],200)
    def test_suggestions(self):
        r=suggestions([3,3,3,3]);self.assertEqual(r['budget'],900);self.assertTrue(all(x['total_xp']<=900 for x in r['options']))
    def test_large_group_warning(self):self.assertTrue(any('two creatures' in x for x in assess([1],{'Giant Rat':6})['warnings']))
    def test_short_rest(self):
        s=setup(False);s['actors']['a']['hp']=10;s,r=cmd(s,'party_rest',(4,),kind='short',actors=['a','c'],hit_dice={'a':1},gm_uninterrupted=True);self.assertEqual(s['minutes'],60);self.assertEqual(s['actors']['a']['hp'],15)
    def test_long_rest(self):
        s=setup(False);s['actors']['a']['hp']=10;s,r=cmd(s,'party_rest',kind='long',actors=['a','c'],gm_uninterrupted=True);self.assertEqual(s['minutes'],480);self.assertEqual(s['actors']['a']['hp'],40);self.assertRaises(m.RuleError,cmd,s,'party_rest',kind='long',actors=['a'],gm_uninterrupted=True)
    def test_long_rest_spacing(self):
        s=setup(False);s,_=cmd(s,'party_rest',kind='long',actors=['a'],gm_uninterrupted=True);s['minutes']+=960;s,_=cmd(s,'party_rest',kind='long',actors=['a'],gm_uninterrupted=True);self.assertEqual(s['minutes'],1920)
    def test_party_rest_atomic(self):
        s=setup(False);s['actors']['a']['hp']=10;s['actors']['c']['last_long_rest']=0;self.assertRaises(m.RuleError,cmd,s,'party_rest',kind='long',actors=['a','c'],gm_uninterrupted=True);self.assertEqual(s['actors']['a']['hp'],10)
    def test_rotate(self):
        s=setup(False);old={'id':'old','title':'Old','start':'done','scenes':{'done':{'title':'Done','read_aloud':'Done','terminal':True}}};new=dict(old,id='new',title='New');s,_=cmd(s,'scenario_load',definition=old);s,r=cmd(s,'scenario_rotate',definition=new);self.assertEqual(r['completed'],'old');self.assertEqual(s['scenario']['definition']['id'],'new');self.assertRaises(m.RuleError,cmd,s,'scenario_rotate',definition=old)

class Bridge(unittest.TestCase):
    def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.db=Path(self.tmp.name)/'session.db';bootstrap(self.db);self.p=request(self.db,'Ask ferryman')['response_shape'];self.p['commands']=[{'op':'dialogue','id':'rowan','text':'We should investigate.','gm_confirmed':True}]
    def tearDown(self):self.tmp.cleanup()
    def test_review_then_commit(self):
        r=review(self.db,self.p);self.assertEqual(get(self.db)['revision'],11);o=commit(self.db,self.p,r['approval_checksum'],True);self.assertEqual(o['result']['revision'],12);self.assertEqual(o['party_context']['narrative']['dialogue'][0]['speaker'],'rowan');self.assertTrue(verify(self.db)['verified'])
    def test_stale(self):
        r=review(self.db,self.p);apply(self.db,{'op':'note','text':'New information'});self.assertRaises(m.RuleError,commit,self.db,self.p,r['approval_checksum'],True)
    def test_checksum(self):
        r=review(self.db,self.p);self.p['commands'][0]['text']='Changed';self.assertRaises(m.RuleError,commit,self.db,self.p,r['approval_checksum'],True)
    def test_no_approval(self):self.assertRaises(m.RuleError,commit,self.db,self.p,review(self.db,self.p)['approval_checksum'])
    def test_override_block(self):self.p['commands']=[{'op':'encounter_resolve','outcome':'victory','gm_override':False}];self.assertRaises(m.RuleError,review,self.db,self.p)
    def test_notes_block(self):
        self.p['needs_review']=['Check facts'];self.assertRaises(m.RuleError,commit,self.db,self.p,review(self.db,self.p)['approval_checksum'],True)
    def test_rollback(self):
        self.p['commands'].append({'op':'scene_choose','choice':'missing','gm_confirmed':True});self.assertRaises(m.RuleError,commit,self.db,self.p,review(self.db,self.p)['approval_checksum'],True);self.assertNotIn('narrative',get(self.db)['state']);self.assertTrue(verify(self.db)['verified'])
    def test_expected_hash(self):self.assertRaises(m.RuleError,apply_batch,self.db,[{'op':'note','text':'change'}],11,expected_hash='bad')
    def test_fork_dialogue(self):
        commit(self.db,self.p,review(self.db,self.p)['approval_checksum'],True);dest=Path(self.tmp.name)/'branch.db';fork(self.db,dest,11);self.assertNotIn('narrative',get(dest)['state']);self.assertTrue(verify(dest)['verified'])
    def test_http(self):
        server=make_server(self.db,0);t=threading.Thread(target=server.serve_forever,daemon=True);t.start();base=f'http://127.0.0.1:{server.server_port}'
        try:
            with urllib.request.urlopen(base+'/') as f:token=re.search("const token='([^']+)'",f.read().decode())[1]
            with urllib.request.urlopen(base+'/api/handoff?intent=hello') as f:r=json.load(f);self.assertEqual(r['player_intent'],'hello')
            def post(path,obj,token=token):
                q=urllib.request.Request(base+path,data=json.dumps(obj).encode(),headers={'Content-Type':'application/json','X-GM-Token':token});return json.load(urllib.request.urlopen(q))
            with self.assertRaises(urllib.error.HTTPError) as cm:post('/api/review',{'proposal':self.p},'bad')
            self.assertEqual(cm.exception.code,403);r=post('/api/review',{'proposal':self.p});self.assertEqual(get(self.db)['revision'],11);o=post('/api/commit',{'proposal':self.p,'checksum':r['approval_checksum'],'approved':True});self.assertEqual(o['result']['revision'],12);self.assertTrue(verify(self.db)['verified'])
        finally:server.shutdown();server.server_close();t.join()
if __name__=='__main__':unittest.main(verbosity=2)
