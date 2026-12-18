"""Additional SRD 5.2.1 mechanics, CC-BY-4.0; see srd/ATTRIBUTION.txt.
Combat-scoped timed effects deliberately expire at encounter end. GM handles
noncombat duration carryover, unusual geometry, components and visibility.
"""
import mechanics as m
from tactical import clear_line
from spell_registry import ADVANCED_SPELLS
OPS={'drop_concentration','potion','configure_creature','dispel_effect'}
POTIONS={'Potion of Healing':'2d4+2','Potion of Healing (greater)':'4d4+4','Potion of Healing (superior)':'8d4+8','Potion of Healing (supreme)':'10d4+20'}
CONC={'Bless','Bane','Hold Person','Shield of Faith','Guidance'}
SKILLS={'acrobatics':'dex','animal handling':'wis','arcana':'int','athletics':'str','deception':'cha','history':'int','insight':'wis','intimidation':'cha','investigation':'int','medicine':'wis','nature':'int','perception':'wis','performance':'cha','persuasion':'cha','religion':'int','sleight of hand':'dex','stealth':'dex','survival':'wis'}

def modifiers(a):return a.get('advanced_mods',{})
def attack_mods(a,t):
    # Effects are removed by sync after resolution, including nested attacks.
    ad=modifiers(a);td=modifiers(t);vex=a['id'] in td.get('vex',[]);sap=bool(ad.get('sap'));steady=bool(a.get('budget',{}).get('steady_aim_adv'))
    if vex:t.setdefault('advanced_consumed',[]).append(['vex',a['id']])
    if sap:a.setdefault('advanced_consumed',[]).append(['sap',None])
    if steady:a['budget']['steady_aim_adv']=False
    return vex or steady,sap

def roll_bonus(a,rng):
    x=modifiers(a);return (rng.randint(1,4) if x.get('bless') else 0)-(rng.randint(1,4) if x.get('bane') else 0)
def check_bonus(a,skill,ability,rng):
    if skill is None:return 0
    m.require(SKILLS.get(skill)==ability,'Skill does not match normal ability; GM handles alternate ability')
    return rng.randint(1,4) if skill in modifiers(a).get('guidance',[]) else 0

def sync(s):
    if 'advanced_effects' not in s:return
    # Cascade concentration loss when a linked condition incapacitates a caster.
    cleared={id:set(a.pop('advanced_cleared_conditions',[])) for id,a in s['actors'].items()}
    consumed={id:a.pop('advanced_consumed',[]) for id,a in s['actors'].items()}
    while True:
        effects=s['advanced_effects'];valid=[]
        for e in effects:
            src=s['actors'].get(e['source']);t=s['actors'].get(e['target'])
            if not t or t['dead']:continue
            if e['kind']=='condition' and e['value'] in cleared.get(e['target'],set()):continue
            if [e['kind'],e['source'] if e['kind']=='vex' else None] in consumed.get(e['target'],[]):continue
            if e['concentration'] and (not src or src['dead'] or src['concentration']!=e['spell'] or m.incapacitated(src)):continue
            valid.append(e)
        s['advanced_effects']=valid
        by={}
        for e in valid:
            d=by.setdefault(e['target'],{});kind=e['kind']
            if kind=='condition':d['conditions']=sorted(set(d.get('conditions',[])+[e['value']]))
            elif kind=='guidance':d['guidance']=sorted(set(d.get('guidance',[])+[e['value']]))
            elif kind=='ac':d['ac']=max(d.get('ac',0),e['value'])
            elif kind=='vex':d['vex']=sorted(set(d.get('vex',[])+[e['source']]))
            elif kind=='slow':d['slow']=max(d.get('slow',0),e['value'])
            else:d[kind]=True
        changed=False
        for id,a in s['actors'].items():
            if id in by:a['advanced_mods']=by[id]
            else:a.pop('advanced_mods',None)
            if m.incapacitated(a) and a['concentration'] is not None:
                a['concentration']=None;changed=True
        if not changed:break

def clear_concentration(s,id):
    a=m.actor(s,id);a['concentration']=None
    if 'advanced_effects' in s:s['advanced_effects']=[e for e in s['advanced_effects'] if not(e['source']==id and e['concentration'])]
    sync(s)

def attach(s,a,t,name,kind,value,rounds=10,dc=None,repeat=None):
    es=s.setdefault('advanced_effects',[])
    es[:]=[e for e in es if not(e['source']==a['id'] and e['target']==t['id'] and e['spell']==name)]
    es.append({'source':a['id'],'target':t['id'],'spell':name,'kind':kind,'value':value,'expires_round':s['round']+rounds,'expires_actor':a['id'],'concentration':name in CONC,'dc':dc,'repeat':repeat})
    sync(s)

def before(s,op,q,rng):
    if op=='end':
        for a in s['actors'].values():
            a['budget'].pop('steady_aim',None);a['budget'].pop('steady_aim_adv',None)
    if op=='next' and s['active']:
        b=s['actors'][s['order'][s['turn']]]['budget'];b.pop('steady_aim',None);b.pop('steady_aim_adv',None)
    if not s.get('advanced_effects'):return None
    if op=='next' and s['active']:
        id=s['order'][s['turn']];results=[]
        s['advanced_effects']=[e for e in s['advanced_effects'] if not((e.get('end_next') and e['source']==id and s['round']>=e['end_round']) or (e.get('end_target_turn') and e['target']==id))];sync(s)
        for e in list(s['advanced_effects']):
            if e['target']!=id or not e['repeat'] or e not in s['advanced_effects']:continue
            a=m.actor(s,id)
            if a['dead']:continue
            r=m.save_roll(a,e['repeat'],e['dc'],rng);results.append({'spell':e['spell'],'source':e['source'],'target':id,'save':r})
            if r['success']:s['advanced_effects'].remove(e);sync(s)
        return results

def after(s,op,result,repeat):
    if 'advanced_effects' not in s:return result
    if op=='end' or op=='encounter_reset':
        for a in s['actors'].values():
            if a['concentration'] in CONC:a['concentration']=None
        s['advanced_effects']=[]
    elif op=='next' and s['active']:
        # Expire at the start of the caster's corresponding future turn, or
        # after that round if the caster died and is skipped.
        id=s['order'][s['turn']];expired=[e for e in s['advanced_effects'] if s['round']>e['expires_round'] or (s['round']==e['expires_round'] and (id==e['expires_actor'] or s['order'].index(id)>s['order'].index(e['expires_actor'])))]
        for e in expired:
            if e['concentration'] and e['source'] in s['actors']:s['actors'][e['source']]['concentration']=None
        s['advanced_effects']=[e for e in s['advanced_effects'] if e not in expired]
        if expired:result['expired_effects']=[{'spell':e['spell'],'target':e['target']} for e in expired]
        if repeat:result['repeat_saves']=repeat
    sync(s)
    active={(e['source'],e['spell']) for e in s['advanced_effects'] if e['concentration']}
    for a in s['actors'].values():
        if a['concentration'] in CONC and (a['id'],a['concentration']) not in active:a['concentration']=None
    if op=='next' and s['active']:
        a=m.actor(s,s['order'][s['turn']]);a['budget']['movement']=m.speed(a)
    return result

def cast(s,q,rng):
    a=m.turn_actor(s,q['id']);name=q['spell'];spec=ADVANCED_SPELLS[name]
    m.require(name in a['spells'],'Spell not in executable loadout');m.require(q.get('components_ok') is True and q.get('clear_path') is True,'GM must confirm components and path')
    m.require(not m.cond(a)&{'frightened','grappled','charmed','invisible'} or q.get('gm_conditions_resolved') is True,'GM must adjudicate contextual conditions')
    b=a['budget'];m.require(not(b.get('surge_restricted') and spec['action']=='action'),'Action Surge cannot be used for Magic action');m.spend(a,spec['action']);level=m.integer(q.get('slot',spec['level']),0,9)
    if spec['level']:
        m.require(level>=spec['level'] and a['slots'].get(str(level),0)>0 and not b['slot_used'],'No usable spell slot');a['slots'][str(level)]-=1;b['slot_used']=True
    else:m.require(level==0,'Cantrip cannot use slot')
    modifier=m.mod(a['scores'][a['spell_ability']]);dc=8+modifier+a['pb'];r={'spell':name,'slot':level,'page':spec['page']}
    def target(id,dist=None,visible=False):
        t=m.actor(s,id);m.require(not t['dead'],'Target dead');m.require(m.distance(a['pos'],t['pos'])<=(spec['range'] if dist is None else dist),'Out of range');m.require(clear_line(s,a['pos'],t['pos']),'Wall blocks target');m.require(not visible or q.get('visible') is True,'GM must confirm visibility');return t
    def targets(limit,visible=False):
        ids=q.get('targets',[q.get('target')]);m.require(isinstance(ids,list) and 1<=len(ids)<=limit and len(ids)==len(set(ids)),'Invalid target list');return [target(id,visible=visible) for id in ids]
    def clear_and_start():
        clear_concentration(s,a['id']);a['concentration']=name
    if name=='Misty Step':
        p=m.pos(s,q['destination']);m.require(q.get('visible') is True and m.distance(a['pos'],p)<=30 and clear_line(s,a['pos'],p),'Destination must be visible and within 30 ft');m.require(p not in s['walls'] and not any(t['pos']==p and not t['dead'] for t in s['actors'].values()),'Destination occupied');a['pos']=p;return dict(r,position=p,teleported=True)
    if name in ('Bless','Bane','Hold Person','Shield of Faith','Guidance','Blindness/Deafness'):
        limit=level+2 if name in ('Bless','Bane') else level-1 if name in ('Hold Person','Blindness/Deafness') else 1
        ts=targets(limit,name in ('Bane','Hold Person','Blindness/Deafness'))
        if name=='Hold Person':m.require(all(t.get('creature_type')=='humanoid' for t in ts),'Hold Person requires confirmed Humanoids')
        if name=='Guidance':m.require(q.get('willing') is True and q.get('skill') in SKILLS,'Confirm willing target and skill')
        if name=='Blindness/Deafness':m.require(q.get('condition') in ('blinded','deafened'),'Choose blinded or deafened')
        if name in CONC:
            s.setdefault('advanced_effects',[]);clear_and_start()
        results=[]
        for t in ts:
            ability={'Bane':'cha','Hold Person':'wis','Blindness/Deafness':'con'}.get(name);sr=m.save_roll(t,ability,dc,rng) if ability else None
            applied=not sr or not sr['success']
            if applied:
                kind,value={'Bless':('bless',True),'Bane':('bane',True),'Hold Person':('condition','paralyzed'),'Shield of Faith':('ac',2),'Guidance':('guidance',q.get('skill')),'Blindness/Deafness':('condition',q.get('condition'))}[name]
                attach(s,a,t,name,kind,value,100 if name=='Shield of Faith' else 10,dc,ability if name in ('Hold Person','Blindness/Deafness') else None)
            results.append({'target':t['id'],'save':sr,'applied':applied})
        return dict(r,effects=results,concentration=name in CONC,note='Combat-scoped durations; GM handles carryover after encounter')
    if name in ('Mass Healing Word','Heal','Mass Heal'):
        if name=='Mass Heal':
            amounts=q['amounts'];m.require(isinstance(amounts,dict) and 1<=len(amounts)<=len(s['actors']) and sum(m.integer(n,1,700) for n in amounts.values())<=700,'Distribute at most 700 HP');ts=[target(id,visible=True) for id in amounts];values=amounts;roll=None
        else:
            ts=targets(6 if name=='Mass Healing Word' else 1,True);roll=m.dice(rng,f'{level-1}d4{modifier:+d}') if name=='Mass Healing Word' else None;values={t['id']:max(0,roll['total']) if roll else 70+10*(level-6) for t in ts}
        results=[]
        for t in ts:
            heal=m.heal(t,values[t['id']]);removed=[]
            if name!='Mass Healing Word':
                for c in ('blinded','deafened','poisoned'):
                    if c in m.cond(t):
                        m.remove_condition(t,c);removed.append(c)
                        if 'advanced_effects' in s:s['advanced_effects']=[e for e in s['advanced_effects'] if not(e['target']==t['id'] and e['kind']=='condition' and e['value']==c)]
            results.append({'target':t['id'],'heal':heal,'removed':removed})
        return dict(r,roll=roll,effects=results)
    if name=='Scorching Ray':
        ids=q['targets'];m.require(isinstance(ids,list) and len(ids)==level+1,'One target ID per ray');ts=[target(id) for id in ids];results=[]
        adjacent=any(x['team']!=a['team'] and not m.incapacitated(x) and m.distance(a['pos'],x['pos'])<=5 for x in s['actors'].values())
        for t in ts:
            if t['dead']:results.append({'target':t['id'],'skipped':'target defeated'});continue
            ar=m.attack_roll(a,t,m.distance(a['pos'],t['pos']),modifier+a['pb'],'2d6','fire',rng,True,q.get('adv',False),q.get('dis',False) or adjacent,q.get('cover_by_target',{}).get(t['id'],0),q.get('visible',True),q.get('seen',True));results.append({'target':t['id'],'attack':ar});sync(s)
        return dict(r,effects=results)
    if name=='Blight':
        t=target(q['target'],visible=True);m.require('creature_type' in t,'GM must confirm creature type');sr={'success':False,'auto_fail':True} if t['creature_type']=='plant' else m.save_roll(t,'con',dc,rng);dr=m.dice(rng,f'{level+4}d8');return dict(r,save=sr,roll=dr,effect=m.damage(t,dr['total']//2 if sr['success'] else dr['total'],'necrotic',rng))
    if name=='Chill Touch':
        t=target(q['target']);n=1+sum(a['level']>=x for x in (5,11,17));ar=m.attack_roll(a,t,m.distance(a['pos'],t['pos']),modifier+a['pb'],f'{n}d10','necrotic',rng,False,q.get('adv',False),q.get('dis',False),q.get('cover',0),q.get('visible',True),q.get('seen',True))
        if ar['hit'] and not t['dead']:
            attach(s,a,t,name,'no_heal',True,1);s['advanced_effects'][-1]['expires_round']=s['round']+2 # next caster turn END, special handled below
            s['advanced_effects'][-1]['end_next']=True;s['advanced_effects'][-1]['end_round']=s['round']+1
        return dict(r,attack=ar)
    raise m.RuleError('Advanced spell not implemented')

def dispatch(s,op,q,rng):
    a=m.actor(s,q['id'])
    if op=='configure_creature':
        m.require(not s['active'] and q.get('gm_confirmed') is True,'GM approval outside combat');kind=q['creature_type'];m.require(kind in 'aberration beast celestial construct dragon elemental fey fiend giant humanoid monstrosity ooze plant undead'.split(),'Unknown creature type');a['creature_type']=kind;return {'creature_type':kind}
    if op=='drop_concentration':clear_concentration(s,a['id']);return {'concentration':None}
    if op=='dispel_effect':
        m.require(q.get('gm_confirmed') is True,'GM adjudication required');old=s.get('advanced_effects',[]);new=[e for e in old if not(e['target']==a['id'] and e['spell']==q['spell'] and e['source']==q['source'])];m.require(len(new)<len(old),'No matching effect');s['advanced_effects']=new;sync(s);return {'removed':len(old)-len(new)}
    if op=='potion':
        m.require(not m.incapacitated(a),'Actor cannot use potion');name=q['name'];m.require(name in POTIONS and a['inventory'].get(name,0)>0,'Potion not in inventory');t=m.actor(s,q.get('target',a['id']));m.require(not t['dead'] and m.distance(a['pos'],t['pos'])<=5 and clear_line(s,a['pos'],t['pos']),'Living adjacent target required');m.require(q.get('gm_touch') is True,'GM confirms access');
        if s['active']:m.turn_actor(s,a['id']);m.spend(a,'bonus')
        a['inventory'][name]-=1
        if not a['inventory'][name]:del a['inventory'][name]
        dr=m.dice(rng,POTIONS[name]);return {'item':name,'target':t['id'],'roll':dr,'heal':m.heal(t,dr['total']),'page':236}
    raise m.RuleError('Unknown advanced command')
