"""Original two-scenario campaign with narrative, trade, approved mock-model handoff,
combat, companion decisions and continued world state. Never calls a remote API.
"""
import argparse,json
from pathlib import Path
from campaign import apply,apply_batch,get,verify,fork
from demo_v06 import bootstrap as bootstrap06,SCORES
from session import perspective
from session_bridge import request,commit
from model_adapter import make_payload,generate
from tactical import plan
from adventure import scene_view
from equipment import funds
SECOND={'id':'letter-at-dusk','title':'A Letter at Dusk','start':'offer','attribution':'Original scenario. SRD mechanics used under CC BY 4.0.','scenes':{
'offer':{'title':'The ferryman’s request','read_aloud':'With the crossing restored, the ferryman offers a sealed letter for the keeper on the far bank.','choices':{'accept':{'label':'Accept the delivery','next':'crossing'},'decline':{'label':'Decline the delivery','next':'declined'}}},
'crossing':{'title':'The old crossing','read_aloud':'The walkway narrows where the river has eaten away the stone.','choices':{'inspect':{'label':'Inspect the crossing','check':{'ability':'wis','skill':'perception','dc':13},'success':'direct','failure':'detour'}}},
'direct':{'title':'Safe footing','read_aloud':'A line of intact stones leads straight to the far bank.','choices':{'proceed':{'label':'Cross carefully','next':'delivery'}}},
'detour':{'title':'The long path','read_aloud':'The safest route follows the bank before reaching the keeper’s cottage.','choices':{'proceed':{'label':'Take the longer path','next':'delivery','effects':[{'op':'travel','key':'far_bank','minutes':30}]}}},
'delivery':{'title':'The keeper’s cottage','read_aloud':'The keeper opens the gate and asks for the letter.','choices':{'deliver':{'label':'Hand over the sealed letter','next':'done','effects':[{'op':'quest_update','key':'letter','objective':0,'status':'completed'},{'op':'inventory','id':'rowan','name':'Sealed letter','delta':-1},{'op':'gold','id':'rowan','delta':10},{'op':'relationship','key':'keeper','delta':15,'reason':'Delivered the letter'}]}}},
'done':{'title':'The letter delivered','read_aloud':'The keeper thanks the party, and a quiet evening settles over the river.','terminal':True},
'declined':{'title':'Another road','read_aloud':'The party leaves the ferryman to make other arrangements.','terminal':True}}}

def boot(path):
 bootstrap06(path)
 cs=[{'op':'persona_set','id':'rowan','traits':['practical','protective'],'voice':'Short, steady sentences','goal':'Keep the company safe','fear':'Failing an ally','gm_confirmed':True},{'op':'persona_set','id':'ness','traits':['curious','patient'],'voice':'Warm and direct','goal':'Restore trust at the crossing','fear':'Being too late','gm_confirmed':True},{'op':'persona_set','id':'ferryman','traits':['reserved','observant'],'voice':'Measured, river metaphors','goal':'Restore the old ferry','gm_confirmed':True},{'op':'memory_add','key':'gate_hint','text':'The gate mechanism has a side passage.','knowers':['ferryman'],'gm_confirmed':True},{'op':'memory_add','key':'gm_secret','text':'The keeper knows the ferryman’s old route.','knowers':['ferryman'],'visibility':'gm','gm_confirmed':True},{'op':'gold','id':'rowan','delta':100},{'op':'gear_enable','id':'rowan','base_speed':30,'armor_training':['Heavy Armor','Shield'],'gm_confirmed':True},{'op':'gear_trade','id':'rowan','mode':'buy','name':'Chain Mail','gm_confirmed':True,'gm_stock_confirmed':True},{'op':'gear_trade','id':'rowan','mode':'buy','name':'Shield','gm_confirmed':True,'gm_stock_confirmed':True},{'op':'gear_trade','id':'rowan','mode':'buy','name':'Longsword','gm_confirmed':True,'gm_stock_confirmed':True},{'op':'gear_equip','id':'rowan','armor':'Chain Mail','shield':True,'weapon':'Longsword','gm_proficient':True,'gm_standard_ac':True,'gm_replace_profile':True,'gm_confirmed':True},{'op':'enable_martial','id':'rowan','gm_confirmed':True,'profiles':{'Longsword':{'weapon':'Longsword','ability':'str','mastery':True}}}]
 apply_batch(path,cs,11);return get(path)

def run(path):
 cmd=lambda operation,**q:apply(path,dict(op=operation,gm_confirmed=True,**q))
 # Execute a reviewed, simulated model response; output never commits by itself.
 preview=make_payload(path,'demo-mock','Ask the ferryman how to approach the gate.');r=request(path);p=dict(r['response_shape'],narrative='The ferryman offers a suggestion.',commands=[{'op':'dialogue','id':'ferryman','text':'There is a side passage near the gate.','visibility':'party','gm_confirmed':True},{'op':'memory_reveal','key':'gate_hint','by':'ferryman','party':True,'gm_confirmed':True}],needs_review=[])
 def mock(payload,key):return {'status':'completed','output':[{'type':'message','content':[{'type':'output_text','text':json.dumps(p)}]}]}
 before=get(path)['revision'];model=generate(path,preview,preview['checksum'],approved=True,key='mock-only',transport=mock);assert get(path)['revision']==before;commit(path,model['proposal'],model['review']['approval_checksum'],True)
 cmd('social_check',id='rowan',npc='ferryman',skill='persuasion',dc=11,proficiency=1,success_delta=10,failure_delta=-2,reason='Promised to help at the gate')
 cmd('scene_choose',choice='investigate');cmd('scene_check',id='rowan',proficiency=1);cmd('scene_choose',choice='approach');cmd('encounter_launch')
 auto_steps=0
 for _ in range(60):
  s=get(path)['state'];live=[a for a in s['actors'].values() if not a['pc'] and not a['dead'] and a['hp']>0];
  if not live:break
  id=s['order'][s['turn']];a=s['actors'][id]
  if id=='rowan':
   if a['hp']>0:
    for c in plan(s,id)['commands']:
     if c['op']=='attack':
      spec={k:v for k,v in c.items() if k not in ('op','id')}
      if spec['weapon']=='Longsword':cmd('martial_sequence',id=id,attacks=[spec,spec],stop_on_defeat=True)
      else:cmd('attack_sequence',id=id,attacks=[spec,spec],stop_on_defeat=True)
     else:apply(path,c)
    a=get(path)['state']['actors'][id]
    if a['hp']<a['max_hp']//2 and a['budget']['bonus'] and a['inventory'].get('Potion of Healing'):cmd('potion',id=id,name='Potion of Healing',gm_touch=True)
   cmd('next')
  elif id=='ness' and a['hp']>0 and a['budget']['action'] and a['slots'].get('1',0) and a['concentration'] is None and s['round']==1:
   cmd('cast',id=id,spell='Bless',targets=['rowan','ness'],components_ok=True,clear_path=True);cmd('next')
  else:
   result=cmd('auto_run',limit=12,gm_visibility_cover_confirmed=True,gm_components_confirmed=True)['result'];auto_steps+=len(result['steps']);assert result['steps'] and result['reason']!='gm_review',result
 else:raise AssertionError('Encounter exceeded cap')
 cmd('encounter_resolve',outcome='victory');cmd('scene_choose',choice='recover');cmd('scene_choose',choice='deliver');cmd('session_close',text='The lantern was recovered and the crossing restored.')
 # New scenario with persistent original quest, characters and relationship history.
 cmd('party_rest',kind='short',actors=['rowan','ness'],gm_uninterrupted=True,hit_dice={'rowan':1,'ness':1});cmd('session_start');cmd('location_add',key='far_bank',name='Far bank',description='Keeper’s cottage');cmd('npc_add',key='keeper',name='Keeper',personality='Friendly',goal='Receive the letter');cmd('quest_add',key='letter',title='Deliver the letter',objectives=['Deliver the sealed letter']);cmd('inventory',id='rowan',name='Sealed letter',delta=1);cmd('scenario_rotate',definition=SECOND)
 cmd('scene_choose',choice='accept');cmd('scene_choose',choice='inspect');cmd('scene_check',id='rowan',proficiency=1);cmd('scene_choose',choice='proceed');cmd('scene_choose',choice='deliver');cmd('session_close',text='The party delivered the letter and ended the second session.');g=get(path);s=g['state'];assert scene_view(s)['terminal'] and all(q['status']=='completed' for q in s['world']['quests'].values());assert len(s['completed_scenarios'])==1 and len(s['narrative']['summaries'])==2;assert not any(x['id']=='gm_secret' for x in perspective(s,'rowan')['memories']);return {'replay':verify(path),'automated_turns':auto_steps,'scenario':scene_view(s)['scenario'],'archived_scenarios':[x['id'] for x in s['completed_scenarios']],'quests':{k:v['status'] for k,v in s['world']['quests'].items()},'sessions':s['world']['session'],'party':{id:{'hp':a['hp'],'max_hp':a['max_hp'],'funds_cp':funds(a),'xp':a['xp']} for id,a in s['actors'].items() if a['pc']},'dialogue_count':len(s['narrative']['dialogue']),'model_transport':'simulated; no API request','minutes':s['minutes']}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('playable',type=Path);p.add_argument('finished',type=Path);a=p.parse_args();boot(a.playable);fork(a.playable,a.finished);print(json.dumps(run(a.finished),indent=2))
