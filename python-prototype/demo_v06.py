"""Original branching adventure, replayable fixture. No commercial adventure text."""
from pathlib import Path
import json,argparse
from campaign import initialize,apply,apply_batch,get,verify,fork,journal
from adventure import scene_view
from gm_context import project
from mechanics import distance
from tactical import plan
SCORES=dict(str=16,dex=14,con=14,int=10,wis=16,cha=12)
SWORD=dict(bonus=6,damage='1d8+3',type='slashing',range=5,long_range=5,ranged=False)
BOW=dict(bonus=5,damage='1d6+2',type='piercing',range=80,long_range=320,ranged=True)
DEFINITION={'id':'floodgate','title':'The Lantern at Low Water','start':'landing','attribution':'Original test scenario, not an official adventure. SRD mechanics used under CC-BY-4.0.','scenes':{
 'landing':{'title':'The river landing','read_aloud':'The river has fallen, exposing a stairway below the old ferry. A lantern swings above the waterline.','gm_notes':'The stair is sound; the abandoned service path reaches the same gate.', 'choices':{'investigate':{'label':'Inspect the lantern and stair','check':{'ability':'wis','skill':'perception','dc':12},'success':'clue','failure':'service'},'walk':{'label':'Take the service path','next':'service'}}},
 'clue':{'title':'A hidden warning','read_aloud':'Three fresh scratches on the lantern post point toward a side channel.','choices':{'approach':{'label':'Follow the warning','next':'gate','effects':[{'op':'fact','text':'Fresh scratches suggest a side channel near the gate.','visibility':'party'}]}}},
 'service':{'title':'Service passage','read_aloud':'An old service passage leads under the ferry platform.','choices':{'approach':{'label':'Advance to the gate','next':'gate'}}},
 'gate':{'title':'The floodgate','read_aloud':'Two scavengers have dragged a chain across the passage. They draw weapons as you approach.','gm_notes':'Their stats are original simplified test profiles. No special actions.','encounter':{'walls':[[4,0],[4,1],[4,5],[4,6]],'difficult':[[3,3],[5,3]],'positions':{'rowan':[2,2],'ness':[2,4]},'actors':[{'op':'create','id':'scav1','name':'Scavenger','team':'opponents','scores':SCORES,'hp':18,'ac':12,'position':[5,2],'pc':False,'attacks':{'Club':dict(SWORD,bonus=3,damage='1d6+1',type='bludgeoning')}},{'op':'create','id':'scav2','name':'Lookout','team':'opponents','scores':SCORES,'hp':15,'ac':12,'position':[6,4],'pc':False,'attacks':{'Bow':dict(BOW,bonus=3,damage='1d6+1')}}], 'initiative':{'rowan':18,'ness':15,'scav1':10,'scav2':7},'on_victory':'recovery','on_defeat':'retreat','victory_effects':[{'op':'quest_update','key':'lantern','objective':0},{'op':'xp','id':'rowan','amount':150},{'op':'xp','id':'ness','amount':150}]}},
 'recovery':{'title':'The gate opens','read_aloud':'The chain falls loose. Beyond it, a brass lantern gleams on a shelf.','choices':{'recover':{'label':'Recover the brass lantern','next':'return','effects':[{'op':'inventory','id':'rowan','name':'Brass lantern','delta':1},{'op':'quest_update','key':'lantern','objective':1}]}}},
 'return':{'title':'Back at the ferry','read_aloud':'The ferryman greets you at the landing. The recovered lantern catches the last of the evening light.','choices':{'deliver':{'label':'Return the lantern to the ferryman','next':'finished','effects':[{'op':'inventory','id':'rowan','name':'Brass lantern','delta':-1},{'op':'gold','id':'rowan','delta':35},{'op':'quest_update','key':'lantern','objective':2,'status':'completed'},{'op':'relationship','key':'ferryman','delta':30,'reason':'Recovered the missing lantern'}]}}},
 'finished':{'title':'A light on the river','read_aloud':'The lantern burns again above the landing. The ferryman promises you safe passage whenever you return.','terminal':True},
 'retreat':{'title':'The gate remains closed','read_aloud':'The expedition ends without the lantern. The passage remains blocked.','terminal':True}}}

def bootstrap(path):
 initialize(path,'v06-low-water',10,7)
 commands=[{'op':'session_start'},{'op':'quest_add','key':'lantern','title':'Recover the lantern','objectives':['Clear the gate','Recover the lantern','Return it to the ferryman']},{'op':'npc_add','key':'ferryman','name':'Ferryman','goal':'Restore the lantern','personality':'Reserved but grateful'},{'op':'create','id':'rowan','name':'Rowan','team':'party','scores':SCORES,'hp':44,'ac':17,'position':[2,2],'level':5,'attacks':{'Longsword':SWORD,'Shortbow':BOW},'hit_die':10},{'op':'enable_class','id':'rowan','class_name':'Fighter','sync_attacks':True,'gm_confirmed':True},{'op':'enable_martial','id':'rowan','gm_confirmed':True,'profiles':{'Longsword':{'weapon':'Longsword','ability':'str','mastery':True}}},{'op':'create','id':'ness','name':'Ness','team':'party','scores':SCORES,'hp':36,'ac':15,'position':[2,4],'level':5,'spell_ability':'wis','spells':['Bless','Healing Word','Sacred Flame','Shield of Faith'],'slots':{'1':4,'2':3,'3':2},'attacks':{'Shortbow':BOW},'hit_die':8},{'op':'enable_class','id':'ness','class_name':'Cleric','gm_confirmed':True,'sync_slots':True},{'op':'control_mode','id':'ness','mode':'companion','gm_confirmed':True},{'op':'inventory','id':'rowan','name':'Potion of Healing','delta':1},{'op':'scenario_load','definition':DEFINITION,'gm_confirmed':True}]
 apply_batch(path,commands,0)
 return get(path)
def run(path):
 bootstrap(path)
 cmd=lambda op,**q:apply(path,dict(op=op,gm_confirmed=True,**q))
 cmd('scene_choose',choice='investigate');cmd('scene_check',id='rowan',proficiency=1);cmd('scene_choose',choice='approach');cmd('encounter_launch')
 for n in range(60):
  s=get(path)['state'];enemies=[a for a in s['actors'].values() if not a['pc'] and not a['dead'] and a['hp']>0]
  if not enemies:break
  id=s['order'][s['turn']];a=s['actors'][id]
  if id=='rowan':
   if a['hp']>0:
    p=plan(s,id)
    for c in p['commands']:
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
  else:cmd('automated_turn',id=id,gm_visibility_cover_confirmed=True,gm_components_confirmed=True)
 else:raise AssertionError('Encounter exceeded turn cap')
 cmd('encounter_resolve',outcome='victory');cmd('scene_choose',choice='recover');cmd('scene_choose',choice='deliver')
 g=get(path);s=g['state'];assert scene_view(s)['terminal'] and s['world']['quests']['lantern']['status']=='completed';return {'replay':verify(path),'scene':scene_view(s),'quest':s['world']['quests']['lantern'],'party':{id:{'hp':a['hp'],'gp':a['gp'],'xp':a['xp']} for id,a in s['actors'].items() if a['pc']},'history':s['scenario']['history'],'party_context':project(s)}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('db',type=Path);p.add_argument('--bootstrap',action='store_true');a=p.parse_args();print(json.dumps(bootstrap(a.db) if a.bootstrap else run(a.db),indent=2))
