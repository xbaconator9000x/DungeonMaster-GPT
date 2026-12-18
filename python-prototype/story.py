"""GM-authored campaign records and reversible journal commands.
These are game-state primitives, not generated adventure content.
"""
import mechanics as m

def text(v,maxlen=4000):
    m.require(isinstance(v,str) and 0<len(v.strip())<=maxlen,'Invalid text');return v.strip()
def slug(v):
    import re
    m.require(isinstance(v,str) and bool(re.fullmatch('[A-Za-z0-9_-]{1,60}',v)),'Invalid record ID');return v

def world(s):return s.setdefault('world',{'locations':{},'current_location':None,'quests':{},'npcs':{},'milestones':[],'facts':[],'session':0})
OPS={'location_add','travel','quest_add','quest_update','npc_add','relationship','fact','session_start','transfer','milestone','level_up','encounter_reset','remove_actor','deploy'}

def dispatch(s,op,q,rng):
    if op=='transfer':
        a=m.actor(s,q['id']);b=m.actor(s,q['target']);m.require(a is not b and not s['active'],'Transfer outside combat to different actor');name=text(q['name'],200);n=m.integer(q['quantity'],1,10000)
        m.require(a['inventory'].get(name,0)>=n,'Insufficient inventory');
        if 'gear' in a:
            from equipment import protect
            protect(a,name,a['inventory'][name]-n)
        a['inventory'][name]-=n
        if not a['inventory'][name]:del a['inventory'][name]
        b['inventory'][name]=b['inventory'].get(name,0)+n;return {'from':a['id'],'to':b['id'],'name':name,'quantity':n}
    if op=='remove_actor':
        m.require(not s['active'] and q.get('gm_confirmed') is True,'GM confirmation outside combat required');a=m.actor(s,q['id']);m.require(not a['pc'],'Cannot remove player character');del s['actors'][a['id']];s['order']=[id for id in s['order'] if id!=a['id']];s['turn']=0;return {'removed':a['id']}
    if op=='deploy':
        m.require(not s['active'],'Deploy outside combat');placements=q['positions'];m.require(isinstance(placements,dict) and set(placements)<=set(s['actors']),'Unknown actors');allpos={id:m.pos(s,placements.get(id,a['pos'])) for id,a in s['actors'].items()};m.require(len({tuple(p) for p in allpos.values()})==len(allpos) and not any(p in s['walls'] for p in allpos.values()),'Occupied square or wall');
        for id,p in allpos.items():s['actors'][id]['pos']=p
        return {'positions':allpos}
    if op=='encounter_reset':
        m.require(not s['active'] and q.get('gm_confirmed') is True,'GM confirmation outside combat required');removed=[id for id,a in s['actors'].items() if not a['pc']];s['actors']={id:a for id,a in s['actors'].items() if a['pc']};s.update(order=[],turn=0,round=0,walls=[],difficult=[])
        for a in s['actors'].values():a.update(budget={},initiative=None,dodge=False,disengage=False)
        return {'removed':sorted(removed),'preserved':sorted(s['actors'])}
    if op=='level_up':
        m.require(not s['active'] and q.get('gm_confirmed') is True,'GM-approved level advancement outside combat');a=m.actor(s,q['id']);m.require(a['pc'] and not a['dead'] and a['level']<20,'Living PC below level 20 required');w=world(s);mode=q.get('method','xp');m.require(mode in ('xp','milestone'),'Unknown advancement method');new=a['level']+1
        if mode=='xp':m.require(m.xp_level(a['xp'])>=new,'XP threshold not met')
        else:
            mid=slug(q['milestone']);matches=[x for x in w['milestones'] if x['id']==mid];m.require(bool(matches) and a['id'] in matches[0]['actors'] and a['id'] not in matches[0]['used'],'No unused awarded milestone');matches[0]['used'].append(a['id'])
        m.require(not a.get('advanced_class',{}).get('created_slots'),'Finish a Long Rest before level-up with temporary spell slots');gain=m.integer(q['hp_gain'],1,50);a['max_hp']+=gain;a['hp']+=gain if a['hp']>0 else 0;a['level']=new;a['pb']=m.pb(new);a['hit_dice']+=1
        if 'class_engine' in a:
            from class_features import sync
            sync(a)
        if 'advanced_class' in a:
            from class_v07 import sync as sync07
            sync07(a)
        if 'gear' in a:
            from equipment import sync as syncgear
            syncgear(a)
        return {'level':new,'hp':a['hp'],'max_hp':a['max_hp'],'pb':a['pb'],'note':'GM supplied HP gain; class features, derived attacks and spell slots must be updated separately'}
    w=world(s)
    if op=='location_add':
        id=slug(q['key']);m.require(id not in w['locations'],'Duplicate location');w['locations'][id]={'name':text(q['name'],200),'description':text(q.get('description','Unspecified')),'visits':0};return {'location':id}
    if op=='travel':
        m.require(not s['active'],'Travel outside combat');id=slug(q['key']);m.require(id in w['locations'],'Unknown location');minutes=m.integer(q.get('minutes',0),0,10**7);s['minutes']+=minutes;w['current_location']=id;w['locations'][id]['visits']+=1;return {'location':id,'minutes':s['minutes']}
    if op=='quest_add':
        id=slug(q['key']);m.require(id not in w['quests'],'Duplicate quest');objectives=q.get('objectives',[]);m.require(isinstance(objectives,list) and len(objectives)<=100,'Invalid objectives');w['quests'][id]={'title':text(q['title'],200),'description':text(q.get('description','Unspecified')),'status':'active','objectives':[{'text':text(x,500),'done':False} for x in objectives],'log':[]};return {'quest':id}
    if op=='quest_update':
        id=slug(q['key']);m.require(id in w['quests'],'Unknown quest');quest=w['quests'][id];m.require(quest['status']=='active','Quest is closed');
        if 'objective' in q:
            i=m.integer(q['objective'],0,len(quest['objectives'])-1);quest['objectives'][i]['done']=m.flag(q.get('done',True))
        if 'note' in q:quest['log'].append({'text':text(q['note']),'minute':s['minutes']})
        if 'status' in q:
            status=q['status'];m.require(status in ('active','completed','failed','abandoned'),'Invalid quest status');m.require(status!='completed' or all(x['done'] for x in quest['objectives']) or q.get('gm_override') is True,'Incomplete objectives');quest['status']=status
        return {'quest':id,'status':quest['status'],'completed':sum(x['done'] for x in quest['objectives'])}
    if op=='npc_add':
        id=slug(q['key']);m.require(id not in w['npcs'],'Duplicate NPC');w['npcs'][id]={'name':text(q['name'],200),'personality':text(q.get('personality','Unspecified')),'goal':text(q.get('goal','Unspecified')),'attitude':0,'memories':[]};return {'npc':id}
    if op=='relationship':
        id=slug(q['key']);m.require(id in w['npcs'],'Unknown NPC');npc=w['npcs'][id];delta=m.integer(q['delta'],-100,100);npc['attitude']=max(-100,min(100,npc['attitude']+delta));npc['memories'].append({'text':text(q['reason']),'minute':s['minutes'],'delta':delta});return {'npc':id,'attitude':npc['attitude'],'note':'Original narrative relationship metric, not an official 5e rule'}
    if op=='fact':
        w['facts'].append({'text':text(q['text']),'minute':s['minutes'],'location':w['current_location'],'visibility':q.get('visibility','gm')});m.require(w['facts'][-1]['visibility'] in ('gm','party'),'Invalid fact visibility');return {'fact':len(w['facts'])-1}
    if op=='session_start':w['session']+=1;return {'session':w['session']}
    if op=='milestone':
        id=slug(q['key']);ids=q['actors'];m.require(not any(x['id']==id for x in w['milestones']),'Duplicate milestone');m.require(isinstance(ids,list) and bool(ids) and len(set(ids))==len(ids) and all(m.actor(s,x)['pc'] for x in ids),'Valid PC IDs required');w['milestones'].append({'id':id,'reason':text(q['reason']),'actors':ids,'used':[]});return {'milestone':id,'actors':ids}
    raise m.RuleError('Unsupported story command')
