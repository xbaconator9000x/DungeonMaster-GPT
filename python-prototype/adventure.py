"""Original scenario graph, journalled checks and outcomes. No proprietary story data.
A GM supplies scenario definitions and approves mechanical consequences.
"""
import mechanics as m
from story import text,slug,world
from advanced import SKILLS
OPS={'scenario_load','scene_choose','encounter_launch','encounter_resolve','scene_check'}
EFFECTS={'fact','quest_update','relationship','inventory','gold','xp','milestone','note','travel'}

def validate_effects(items):
    m.require(isinstance(items,list) and len(items)<=30,'Too many scene effects')
    for e in items:m.require(isinstance(e,dict) and e.get('op') in EFFECTS,'Unsupported scripted effect')

def validate(data):
    m.require(isinstance(data,dict) and set(data)<= {'id','title','start','scenes','attribution'},'Unexpected scenario fields');slug(data['id']);text(data['title'],200);scenes=data['scenes'];m.require(isinstance(scenes,dict) and 1<=len(scenes)<=200 and data['start'] in scenes,'Invalid scenario graph')
    for key,scene in scenes.items():
        slug(key);m.require(isinstance(scene,dict) and set(scene)<= {'title','read_aloud','gm_notes','choices','encounter','terminal'},'Unexpected scene fields');text(scene['title'],200);text(scene['read_aloud']);text(scene.get('gm_notes','None'));choices=scene.get('choices',{});terminal=m.flag(scene.get('terminal',False));enc=scene.get('encounter');m.require(isinstance(choices,dict) and len(choices)<=30 and (not terminal or not choices and not enc) and (terminal or choices or enc),'Invalid scene choices or terminal')
        if enc:
            m.require(isinstance(enc,dict) and set(enc)<= {'walls','difficult','positions','actors','initiative','on_victory','on_defeat','victory_effects','defeat_effects'},'Unexpected encounter fields');m.require(enc['on_victory'] in scenes and enc['on_defeat'] in scenes,'Invalid encounter destination');actors=enc['actors'];m.require(isinstance(actors,list) and 1<=len(actors)<=30,'Encounter actor count');m.require(all(isinstance(a,dict) and a.get('op') in ('create','spawn_srd') and (a.get('op')!='create' or a.get('pc') is False) for a in actors),'Encounter must contain NPCs only');validate_effects(enc.get('victory_effects',[]));validate_effects(enc.get('defeat_effects',[]))
            m.require(not choices,'Encounter must resolve before other scene choices')
        for cid,c in choices.items():
            slug(cid);text(c['label'],200);m.require(set(c)<= {'label','next','effects','check','success','failure','success_effects','failure_effects'},'Unexpected choice fields');validate_effects(c.get('effects',[]))
            if 'check' in c:
                check=c['check'];m.require(set(check)<= {'ability','skill','dc'} and check['ability'] in m.ABILITIES and ('skill' not in check or SKILLS.get(check['skill'])==check['ability']),'Invalid skill check');m.integer(check['dc'],0,40);m.require(c['success'] in scenes and c['failure'] in scenes,'Invalid branch destination');validate_effects(c.get('success_effects',[]));validate_effects(c.get('failure_effects',[]))
            else:m.require(c['next'] in scenes,'Invalid destination')
    # Catch orphaned graph nodes and avoid shipping unreachable content.
    todo=[data['start']];seen=set()
    while todo:
        id=todo.pop()
        if id in seen:continue
        seen.add(id);scene=scenes[id]
        for c in scene.get('choices',{}).values():todo.extend([c['success'],c['failure']] if 'check' in c else [c['next']])
        if scene.get('encounter'):todo.extend([scene['encounter']['on_victory'],scene['encounter']['on_defeat']])
    m.require(seen==set(scenes),'Unreachable scenario scenes: '+','.join(sorted(set(scenes)-seen)))
    return data

def current(s):
    sc=s.get('scenario');m.require(sc is not None,'No loaded scenario');return sc,sc['definition']['scenes'][sc['current']]
def go(sc,id):
    sc['current']=id;sc['visits'][id]=sc['visits'].get(id,0)+1;sc['pending']=None;sc['encounter']=None
    return {'scene':id,'terminal':sc['definition']['scenes'][id].get('terminal',False)}
def run_effects(s,items,rng):return [m._perform(s,e['op'],{k:v for k,v in e.items() if k!='op'},rng) for e in items]
def dispatch(s,op,q,rng):
    m.require(q.get('gm_confirmed') is True,'GM confirmation required for scenario operations')
    if op=='scenario_load':
        m.require(not s['active'] and 'scenario' not in s,'Load into campaign without active scenario');d=validate(q['definition']);id=d['start'];s['scenario']={'definition':d,'current':id,'visits':{id:1},'history':[],'pending':None,'encounter':None};return {'scenario':d['id'],'scene':id,'scenes':len(d['scenes'])}
    sc,scene=current(s);m.require(not scene.get('terminal',False),'Scenario has ended')
    if op=='scene_choose':
        m.require(not s['active'] and sc['pending'] is None and not scene.get('encounter'),'Resolve current scene first');key=q['choice'];m.require(key in scene.get('choices',{}),'Unknown choice');c=scene['choices'][key];effects=run_effects(s,c.get('effects',[]),rng);sc['history'].append({'scene':sc['current'],'choice':key});
        if 'check' in c:
            sc['pending']={'choice':key,'check':c['check']};return {'pending':sc['pending'],'effects':effects}
        return dict(go(sc,c['next']),effects=effects)
    if op=='scene_check':
        m.require(not s['active'] and sc['pending'] is not None,'No pending check');a=m.actor(s,q['id']);m.require(a['pc'] and not m.incapacitated(a),'A living able party character must act');p=sc['pending'];check=p['check'];c=scene['choices'][p['choice']];pr=m.integer(q.get('proficiency',0),0,2);sr=m._perform(s,'check',dict(id=a['id'],**check,proficiency=pr,adv=q.get('adv',False),dis=q.get('dis',False),gm_conditions_resolved=q.get('gm_conditions_resolved',False)),rng);branch='success' if sr['success'] else 'failure';sc['history'].append({'scene':sc['current'],'choice':p['choice'],'actor':a['id'],'check':sr,'outcome':branch});effects=run_effects(s,c.get(branch+'_effects',[]),rng);return dict(go(sc,c[branch]),check=sr,effects=effects)
    if op=='encounter_launch':
        m.require(not s['active'] and scene.get('encounter') and sc['encounter'] is None,'No unlaunched encounter');e=scene['encounter'];m.require(any(a['pc'] and not a['dead'] and a['hp']>0 for a in s['actors'].values()),'No standing party');m._perform(s,'encounter_reset',{'gm_confirmed':True},rng)
        if e.get('positions'):m._perform(s,'deploy',{'positions':e['positions']},rng)
        m._perform(s,'terrain',{'walls':e.get('walls',[]),'difficult':e.get('difficult',[])},rng)
        created=[]
        for spec in e['actors']:
            c={k:v for k,v in spec.items() if k!='op'};m._perform(s,spec['op'],c,rng);created.append(c['id'])
        result=m._perform(s,'start',{'initiatives':e.get('initiative')},rng);sc['encounter']={'opponents':created,'party':sorted(a['id'] for a in s['actors'].values() if a['pc'])};return {'encounter':sc['encounter'],'initiative':result}
    if op=='encounter_resolve':
        m.require(sc['encounter'] is not None,'No launched encounter');e=scene['encounter'];ids=sc['encounter'];outcome=q['outcome'];m.require(outcome in ('victory','defeat'),'Invalid outcome')
        standing=lambda id:not m.actor(s,id)['dead'] and m.actor(s,id)['hp']>0
        verified=not any(standing(id) for id in ids['opponents' if outcome=='victory' else 'party']);m.require(verified or q.get('gm_override') is True,'Outcome not supported by current HP; GM override required')
        if s['active']:m._perform(s,'end',{},rng)
        sc['history'].append({'scene':sc['current'],'encounter_outcome':outcome,'verified':verified});effects=run_effects(s,e.get(outcome+'_effects',[]),rng);return dict(go(sc,e['on_'+outcome]),outcome=outcome,verified=verified,effects=effects)
    raise m.RuleError('Unsupported scenario command')

def scene_view(s,gm=False):
    if not s.get('scenario'):return None
    sc,scene=current(s);out={'scenario':sc['definition']['title'],'scene':sc['current'],'title':scene['title'],'read_aloud':scene['read_aloud'],'terminal':scene.get('terminal',False),'choices':[{'id':id,'label':c['label']} for id,c in scene.get('choices',{}).items()] if not sc['pending'] else [],'pending':sc['pending'] if gm else ({'choice':sc['pending']['choice'],'ability':sc['pending']['check']['ability'],'skill':sc['pending']['check'].get('skill')} if sc['pending'] else None),'encounter_available':bool(scene.get('encounter') and not sc['encounter']),'encounter_active':sc['encounter'] is not None}
    if gm:out['gm_notes']=scene.get('gm_notes','');out['history']=sc['history'][-20:]
    return out
