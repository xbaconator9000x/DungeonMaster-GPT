"""GM-approved weapon masteries and Rogue Sneak Attack, SRD pages 61–63,90–91.
Opt-in profiles; no assumption that arbitrary custom weapons qualify.
"""
import json
from pathlib import Path
import mechanics as m
from tactical import clear_line
from advanced import attach,sync
WEAPONS=json.loads((Path(__file__).resolve().parent/'srd_tables.json').read_text())['weapons']
OPS={'enable_martial','martial_attack','martial_sequence','steady_aim'}
SUPPORTED={'Graze','Push','Sap','Slow','Topple','Vex'}

def dispatch(s,op,q,rng):
    if op=='enable_martial':
        a=m.actor(s,q['id']);m.require(not s['active'] and a['pc'] and q.get('gm_confirmed') is True,'GM must approve training outside combat');profiles=q['profiles'];m.require(isinstance(profiles,dict) and bool(profiles) and set(profiles)<=set(a['attacks']),'Profiles must reference existing attacks')
        approved={}
        for key,v in profiles.items():
            name=v['weapon'];m.require(name in WEAPONS and v['ability'] in ('str','dex'),'Unknown weapon or attack ability');w=WEAPONS[name];mastery=m.flag(v.get('mastery',False));m.require(not mastery or w['mastery'] in SUPPORTED,'Cleave and Nick not executable yet');m.require(a['attacks'][key]['type']==w['damage_type'],'Damage type does not match weapon');m.require(v['ability']=='str' or 'Finesse' in w['properties'] or ('Ranged' in w['category'] and 'Thrown' not in w['properties']),'Confirm eligible weapon ability');approved[key]={'weapon':name,'ability':v['ability'],'mastery':w['mastery'] if mastery else None,'sneak_eligible':'Finesse' in w['properties'] or 'Ranged' in w['category']}
        a['martial_profiles']=approved;return {'profiles':approved,'note':'GM confirms mastery unlock, proficiency, equipment and profile accuracy'}
    a=m.turn_actor(s,q['id'])
    if op=='steady_aim':
        m.require(a.get('class_engine',{}).get('class')=='Rogue' and a['level']>=3,'Rogue level 3 required');m.require(a['budget']['movement_spent']==0,'Already moved this turn');m.spend(a,'bonus');a['budget']['steady_aim']=True;a['budget']['steady_aim_adv']=True;a['budget']['movement']=0;return {'steady_aim':True,'page':62}
    if op=='martial_sequence':
        seq=q['attacks'];m.require(isinstance(seq,list) and 1<=len(seq)<=a.get('attacks_per_action',1) and a['budget']['action'],'Invalid attack sequence');out=[]
        for spec in seq:
            if m.actor(s,spec['target'])['dead']:
                if q.get('stop_on_defeat',False):break
                raise m.RuleError('Target defeated')
            a['budget']['action']=True;out.append(strike(s,dict(spec,id=a['id']),rng))
        m.require(bool(out),'No attacks executed');return {'attacks':out,'count':len(out)}
    return strike(s,q,rng)

def strike(s,q,rng):
    a=m.turn_actor(s,q['id']);t=m.actor(s,q['target']);key=q['weapon'];p=a.get('martial_profiles',{}).get(key);m.require(p is not None,'Weapon not configured');m.require(not t['dead'] and a is not t,'Invalid target');m.require(q.get('clear_path') is True and clear_line(s,a['pos'],t['pos']),'GM must confirm clear path');m.require(not m.cond(a)&{'frightened','grappled','charmed','invisible'} or q.get('gm_conditions_resolved') is True,'Contextual conditions require GM');w=a['attacks'][key];dist=m.distance(a['pos'],t['pos']);m.require(dist<=w['long_range'],'Out of range');m.spend(a,'action');ability=m.mod(a['scores'][p['ability']]);adjacent=any(x['team']!=a['team'] and not m.incapacitated(x) and m.distance(a['pos'],x['pos'])<=5 for x in s['actors'].values());use=m.flag(q.get('use_mastery',True));mastery=p['mastery'] if use else None
    sneak=m.flag(q.get('sneak_attack',False));extra=0
    if sneak:
        m.require(a.get('class_engine',{}).get('class')=='Rogue' and p['sneak_eligible'] and not a['budget'].get('sneak_used'),'Sneak Attack requires eligible Rogue weapon and unused turn');extra=(a['level']+1)//2
    ally=any(x is not a and x is not t and x['team']==a['team'] and not m.incapacitated(x) and m.distance(x['pos'],t['pos'])<=5 for x in s['actors'].values())
    result=m.attack_roll(a,t,dist,w['bonus'],w['damage'],w['type'],rng,w['ranged'],q.get('adv',False),q.get('dis',False) or dist>w['range'] or (w['ranged'] and adjacent),q.get('cover',0),q.get('visible',True),q.get('seen',True),sneak_dice=extra,sneak_ally=ally)
    if result.get('sneak_dice'):a['budget']['sneak_used']=True
    r={'attack':result,'mastery':mastery,'page':90};sync(s)
    if mastery=='Graze' and not result['hit'] and not t['dead'] and ability>0:r['graze']=m.damage(t,ability,w['type'],rng)
    if not result['hit'] or t['dead'] or not mastery:return r
    if mastery=='Topple':
        sr=m.save_roll(t,'con',8+ability+a['pb'],rng);r['topple_save']=sr
        if not sr['success']:m.add_condition(t,'prone')
    if mastery=='Slow' and result['effect']['damage']>0:attach(s,a,t,'Mastery: Slow','slow',10,1)
    if mastery=='Sap':attach(s,a,t,'Mastery: Sap','sap',True,1)
    if mastery=='Vex' and result['effect']['damage']>0:attach(s,a,t,'Mastery: Vex','vex',True,2);e=s['advanced_effects'][-1];e.update(end_next=True,end_round=s['round']+1)
    if mastery=='Push':
        steps=m.integer(q.get('push_squares',0),0,2)
        if steps:
            m.require(q.get('gm_large_or_smaller') is True,'GM confirms size; larger creatures cannot be pushed');dx=t['pos'][0]-a['pos'][0];dy=t['pos'][1]-a['pos'][1];m.require(dx==0 or dy==0 or abs(dx)==abs(dy),'Non-cardinal/diagonal push requires GM adjudication');dx=(dx>0)-(dx<0);dy=(dy>0)-(dy<0);moved=0
            for _ in range(steps):
                dest=[t['pos'][0]+dx,t['pos'][1]+dy]
                if not (0<=dest[0]<s['width'] and 0<=dest[1]<s['height']) or dest in s['walls'] or not clear_line(s,t['pos'],dest) or any(x is not t and not x['dead'] and x['pos']==dest for x in s['actors'].values()):break
                t['pos']=dest;moved+=5
            r['push']={'feet':moved,'position':t['pos']}
    sync(s);return r
