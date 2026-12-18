"""Original two-encounter campaign fixture with journal replay and branching.
All scenario prose/actors are original except explicitly attributed SRD stat headers.
GM approvals are scripted test fixtures, not an autonomous DM.
"""
import argparse,json
from pathlib import Path
from campaign import initialize,apply,apply_batch,get,verify,fork,journal
SCORES=dict(str=16,dex=14,con=14,int=10,wis=14,cha=10)
BLADE={'bonus':6,'damage':'1d8+3','type':'slashing','range':5,'long_range':5,'ranged':False}
BOW={'bonus':5,'damage':'1d8+2','type':'piercing','range':80,'long_range':320,'ranged':True}

def bootstrap(path):
    initialize(path,'v05-lantern-archive',10,8)
    commands=[
      {'op':'session_start'},
      {'op':'location_add','key':'village','name':'Lantern Village','description':'A small settlement beside an old stone bridge.'},
      {'op':'location_add','key':'archive','name':'Flooded Archive','description':'A deserted records hall beyond the bridge.'},
      {'op':'travel','key':'village','minutes':0},
      {'op':'npc_add','key':'tess','name':'Tess','personality':'Practical, cautious, protective of the village.','goal':'Recover the missing flood ledger.'},
      {'op':'quest_add','key':'ledger','title':'The missing ledger','objectives':['Clear the archive entrance','Retrieve the flood ledger','Return the ledger to Tess']},
      {'op':'fact','text':'Tess suspects the archive door was sealed from within.','visibility':'party'},
      {'op':'create','id':'bran','name':'Bran','team':'party','scores':SCORES,'hp':44,'ac':17,'level':5,'position':[1,2],'attacks':{'Blade':BLADE,'Bow':BOW},'hit_die':10},
      {'op':'enable_class','id':'bran','class_name':'Fighter','sync_attacks':True,'gm_confirmed':True},
      {'op':'create','id':'mira','name':'Mira','team':'party','scores':dict(SCORES,wis=18),'hp':36,'ac':15,'level':5,'position':[1,4],'attacks':{'Blade':BLADE},'spell_ability':'wis','spells':['Sacred Flame','Healing Word','Cure Wounds','Lesser Restoration','Spare the Dying','Guiding Bolt'],'hit_die':8},
      {'op':'enable_class','id':'mira','class_name':'Cleric','sync_slots':True,'gm_confirmed':True},
      {'op':'travel','key':'archive','minutes':30},
      {'op':'terrain','walls':[[4,0],[4,1],[4,2],[4,5],[4,6],[4,7]],'difficult':[[3,3],[3,4],[5,3]]},
      {'op':'spawn_srd','id':'armor','monster':'Animated Armor','position':[6,3],'gm_confirmed':True,'gm_single_square':True,'simple_attacks':['Slam'],'attacks_per_action':2,'immune':['poison','psychic']},
      {'op':'start','initiatives':{'bran':18,'mira':14,'armor':10}},
    ]
    apply_batch(path,commands,0)
    return get(path)

def run(path):
    bootstrap(path)
    # Use the actual planner to select legal moves and attacks for NPC. For PCs,
    # deterministic GM choices use known original build and explicit confirmations.
    from tactical import plan,clear_line
    from mechanics import distance
    for step in range(45):
        state=get(path)['state'];enemy=state['actors']['armor']
        if enemy['dead']:break
        a=state['actors'][state['order'][state['turn']]];id=a['id']
        if id=='armor':
            apply(path,{'op':'npc_turn','id':id,'gm_confirmed':True,'gm_visibility_cover_confirmed':True});continue
        if id=='mira' and a['hp']>0 and a['slots'].get('1',0):
            injured=min((state['actors'][k] for k in ('bran','mira')),key=lambda v:v['hp']/v['max_hp'])
            if injured['hp']<injured['max_hp']*.65 and distance(a['pos'],injured['pos'])<=60 and clear_line(state,a['pos'],injured['pos']):
                apply(path,{'op':'cast','id':id,'target':injured['id'],'spell':'Healing Word','components_ok':True,'clear_path':True,'visible':True})
        state=get(path)['state'];a=state['actors'][id]
        if a['hp']>0:
            p=plan(state,id)
            for c in p['commands']:
                if c['op']=='attack' and id=='bran':
                    spec={k:v for k,v in c.items() if k not in ('id','op')};apply(path,{'op':'attack_sequence','id':id,'attacks':[spec,spec],'stop_on_defeat':True})
                elif c['op']=='attack' and id=='mira':
                    ss=get(path)['state'];aa=ss['actors'][id];enemy=ss['actors']['armor'];spell='Guiding Bolt' if aa['slots'].get('1',0) and not aa['budget']['slot_used'] else 'Sacred Flame'
                    apply(path,{'op':'tactical_cast','id':id,'target':enemy['id'],'spell':spell,'components_ok':True,'clear_path':True,'visible':True})
                else:apply(path,c)
            if id=='bran' and a['hp']<25 and a['class_engine']['remaining']['second_wind']:
                apply(path,{'op':'second_wind','id':id})
        apply(path,{'op':'next'})
    s=get(path)['state'];assert s['actors']['armor']['dead'],'Demo encounter exceeded step cap'
    apply_batch(path,[{'op':'end'},{'op':'quest_update','key':'ledger','objective':0,'note':'Entrance cleared.'},{'op':'xp','id':'bran','amount':100},{'op':'xp','id':'mira','amount':100},{'op':'encounter_reset','gm_confirmed':True},{'op':'short_rest','id':'bran','dice':0},{'op':'short_rest','id':'mira','dice':0},{'op':'deploy','positions':{'bran':[1,2],'mira':[1,4]}},{'op':'note','text':'The party takes a short rest before entering the hall.'}])
    # Second encounter uses original GM-defined opponent to avoid incomplete stat-block automation.
    apply_batch(path,[{'op':'create','id':'sentinel','name':'Archive Sentinel','team':'opponents','scores':SCORES,'hp':18,'ac':13,'position':[4,2],'pc':False,'attacks':{'Blade':dict(BLADE,bonus=3,damage='1d6+1')}},{'op':'start','initiatives':{'bran':18,'mira':14,'sentinel':10}}])
    for step in range(30):
        s=get(path)['state'];e=s['actors']['sentinel']
        if e['dead']:break
        id=s['order'][s['turn']];a=s['actors'][id]
        if id=='sentinel':apply(path,{'op':'npc_turn','id':id,'gm_confirmed':True,'gm_visibility_cover_confirmed':True});continue
        if a['hp']>0:
            for command in plan(s,id)['commands']:apply(path,command)
        apply(path,{'op':'next'})
    assert get(path)['state']['actors']['sentinel']['dead'],'Second encounter exceeded step cap'
    apply_batch(path,[{'op':'end'},{'op':'inventory','id':'bran','name':'Flood ledger','delta':1},{'op':'quest_update','key':'ledger','objective':1},{'op':'encounter_reset','gm_confirmed':True},{'op':'travel','key':'village','minutes':30},{'op':'quest_update','key':'ledger','objective':2,'status':'completed'},{'op':'inventory','id':'bran','name':'Flood ledger','delta':-1},{'op':'relationship','key':'tess','delta':35,'reason':'Returned the ledger safely.'},{'op':'gold','id':'bran','delta':25},{'op':'gold','id':'mira','delta':25},{'op':'milestone','key':'ledger_returned','actors':['bran','mira'],'reason':'Completed the archive quest.'},{'op':'level_up','id':'bran','method':'milestone','milestone':'ledger_returned','hp_gain':8,'gm_confirmed':True},{'op':'level_up','id':'mira','method':'milestone','milestone':'ledger_returned','hp_gain':7,'gm_confirmed':True}])
    final=get(path);proof=verify(path);assert final['state']['world']['quests']['ledger']['status']=='completed'
    return {'replay':proof,'revision':final['revision'],'party':{k:{'hp':a['hp'],'max_hp':a['max_hp'],'level':a['level'],'gp':a['gp'],'slots':a['slots']} for k,a in final['state']['actors'].items()},'quest':final['state']['world']['quests']['ledger'],'relationship':final['state']['world']['npcs']['tess'],'journal_operations':sorted(set(x['command']['op'] for x in journal(path)))}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('db',type=Path);p.add_argument('--bootstrap',action='store_true');a=p.parse_args();print(json.dumps(bootstrap(a.db) if a.bootstrap else run(a.db),indent=2,ensure_ascii=False))
