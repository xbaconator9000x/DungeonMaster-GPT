"""New SRD-based combat operations. Existing v0.4 commands remain supported.
Attribution: srd/ATTRIBUTION.txt. Explicit GM inputs are not inferred.
"""
import mechanics as m
from tactical import clear_line, plan

from spell_registry import EXTRA_SPELLS

def expire(s,id,when):
    for a in s['actors'].values():
        effects=a.get('timed_effects')
        if effects is None:continue
        a['timed_effects']=[e for e in effects if not (e['expires_actor']==id and e['when']==when)]
        refresh(a)

def refresh(a):
    effects=a.get('timed_effects',[])
    a['speed_penalty']=max([e['value'] for e in effects if e['kind']=='speed'] or [0])
    a['oa_blocked']=any(e['kind']=='oa_block' for e in effects)
    a['guided']=any(e['kind']=='guided' for e in effects)

def effect(a,kind,source,when,value=0,expiry_actor=None):
    # Same named effects do not stack. Replace only the same caster's instance.
    es=a.setdefault('timed_effects',[])
    es[:]=[e for e in es if not(e['kind']==kind and e['source']==source)]
    es.append({'kind':kind,'source':source,'when':when,'expires_actor':expiry_actor or source,'value':value});refresh(a)

def end_effects(s):
    for a in s['actors'].values():
        if 'timed_effects' in a:a['timed_effects']=[];refresh(a)

def attack_sequence(s,q,rng):
    a=m.turn_actor(s,q['id']);count=a.get('attacks_per_action',1)
    attacks=q['attacks'];m.require(isinstance(attacks,list) and 1<=len(attacks)<=count,'Attack sequence exceeds approved attacks per action')
    m.require(a['budget']['action'],'Action already spent');results=[];stop=m.flag(q.get('stop_on_defeat',False));skipped=0
    for spec in attacks:m.require(not m.actor(s,spec['target'])['dead'],'Target was already dead before attack sequence')
    for i,spec in enumerate(attacks):
        m.require(set(spec)<= {'target','weapon','clear_path','adv','dis','cover','visible','seen','gm_conditions_resolved'},'Invalid attack fields')
        # An explicit target per strike is required; no automatic retargeting.
        t=m.actor(s,spec['target'])
        if t['dead'] and stop:skipped=len(attacks)-i;break
        m.require(not t['dead'],'Target dead; choose another living target or fewer attacks')
        m.require(clear_line(s,a['pos'],t['pos']),'Wall blocks attack')
        a['budget']['action']=True
        results.append(m._perform(s,'attack',dict(spec,id=a['id']),rng))
    return {'attacks':results,'count':len(results),'limit':count,'skipped':skipped,'note':'GM-approved Attack action count; unused strikes are forfeited if stop_on_defeat is set'}

def cast(s,q,rng):
    a=m.turn_actor(s,q['id']);name=q['spell'];spec=EXTRA_SPELLS[name]
    m.require(name in a['spells'],'Spell not prepared in executable loadout')
    m.require(not m.cond(a)&{'frightened','grappled','charmed','invisible'} or q.get('gm_conditions_resolved') is True,'GM must adjudicate contextual conditions')
    m.require(q.get('components_ok') is True and q.get('clear_path') is True,'GM must confirm components and clear path')
    level=m.integer(q.get('slot',spec['level']),0,9);b=a['budget']
    m.spend(a,spec['action'])
    if spec['level']:
        m.require(level>=spec['level'] and a['slots'].get(str(level),0)>0 and not b['slot_used'],'No usable slot (one slot per turn)');a['slots'][str(level)]-=1;b['slot_used']=True
    else:m.require(level==0,'Cantrip cannot use slot')
    modifier=m.mod(a['scores'][a['spell_ability']]);dc=8+modifier+a['pb'];n=1+sum(a['level']>=x for x in (5,11,17));r={'spell':name,'page':spec['page'],'slot':level}
    def target(id,range_ft,seen=False):
        t=m.actor(s,id);m.require(not t['dead'],'Target dead');m.require(m.distance(a['pos'],t['pos'])<=range_ft,'Out of range');m.require(clear_line(s,a['pos'],t['pos']),'Wall blocks target');m.require(not seen or q.get('visible') is True,'GM must confirm target visibility');return t
    def save_damage(t,ability,amount,kind,half=False,cover=0):
        m.require(cover in (0,2,5),'Invalid save cover');sr=m.save_roll(t,ability,dc,rng,extra=cover if ability=='dex' else 0)
        value=(amount//2 if half else 0) if sr['success'] else amount
        return {'target':t['id'],'save':sr,'effect':m.damage(t,value,kind,rng) if value else None}
    if name=='False Life':
        m.require(q.get('target',a['id'])==a['id'],'Self only');dr=m.dice(rng,'2d4+4');v=dr['total']+5*(level-1);a['temp']=v if q.get('replace_temp') is True else max(v,a['temp']);return dict(r,roll=dr,temp=a['temp'])
    if name=='Magic Missile':
        ids=q['targets'];m.require(isinstance(ids,list) and len(ids)==level+2,'One target ID per dart required');ts=[target(id,120,True) for id in ids];m.require(q.get('gm_no_shield') is True,'GM must resolve Shield reactions before applying darts');
        # Explicit damage-roll policy, with damage grouped per creature for simultaneity.
        mode=q.get('roll_mode','shared');m.require(mode in ('shared','per_dart'),'Invalid dart roll mode');rolls=[m.dice(rng,'1d4+1')['total'] for _ in range(1 if mode=='shared' else len(ids))];totals={}
        for i,t in enumerate(ts):totals[t['id']]=totals.get(t['id'],0)+rolls[0 if mode=='shared' else i]
        return dict(r,rolls=rolls,roll_mode=mode,effects=[{'target':id,'effect':m.damage(m.actor(s,id),v,'force',rng)} for id,v in totals.items()],note='Grouped simultaneous damage; GM adjudicates Shield and alternate concentration interpretation')
    if name in ('Fireball','Acid Splash'):
        center=m.pos(s,q['center']);m.require(m.distance(a['pos'],center)<=spec['range'] and clear_line(s,a['pos'],center),'Invalid area origin');radius=20 if name=='Fireball' else 5
        # Conservative square-grid candidate set. GM supplies exact affected set for
        # sphere geometry, elevation, total cover and unusual creature spaces.
        candidates=sorted(x['id'] for x in s['actors'].values() if not x['dead'] and m.distance(center,x['pos'])<=radius)
        ids=q['targets'];m.require(isinstance(ids,list) and len(ids)==len(set(ids)) and set(ids)<=set(candidates),'Invalid area targets');m.require(q.get('gm_area_confirmed') is True,'GM must confirm complete affected target set, including allies and caster');
        dr=m.dice(rng,f'{level+5 if name=="Fireball" else n}d6');covers=q.get('save_cover',{});m.require(set(covers)<=set(ids),'Unknown save-cover target')
        return dict(r,center=center,candidates=candidates,roll=dr,effects=[save_damage(m.actor(s,id),'dex',dr['total'],'fire' if name=='Fireball' else 'acid',name=='Fireball',covers.get(id,0)) for id in ids],note='GM adjudicates exact sphere and burning objects')
    range_ft=spec['range']*(2**(n-1)) if name=='Spare the Dying' else spec['range'];t=target(q['target'],range_ft)
    if name=='Lesser Restoration':
        c=q['condition'];m.require(c in ('blinded','deafened','paralyzed','poisoned') and c in m.cond(t),'No eligible condition');m.remove_condition(t,c);return dict(r,removed=c,target=t['id'])
    if name=='Spare the Dying':
        m.require(t['hp']==0 and t['pc'],'Target must be living zero-HP character');t.update(stable=True,death_success=0,death_fail=0);return dict(r,stable=True,target=t['id'])
    if name=='Inflict Wounds':
        dr=m.dice(rng,f'{level+1}d10');return dict(r,roll=dr,**save_damage(t,'con',dr['total'],'necrotic',True))
    attack_specs={'Ray of Frost':(f'{n}d8','cold',True),'Shocking Grasp':(f'{n}d8','lightning',False),'Guiding Bolt':(f'{level+3}d6','radiant',True),'Poison Spray':(f'{n}d12','poison',True)}
    expr,kind,ranged=attack_specs[name];adjacent=any(x['team']!=a['team'] and not m.incapacitated(x) and m.distance(a['pos'],x['pos'])<=5 for x in s['actors'].values())
    ar=m.attack_roll(a,t,m.distance(a['pos'],t['pos']),modifier+a['pb'],expr,kind,rng,ranged,q.get('adv',False),q.get('dis',False) or (ranged and adjacent),q.get('cover',0),q.get('visible',True),q.get('seen',True))
    if ar['hit'] and not t['dead']:
        if name=='Ray of Frost':effect(t,'speed',a['id'],'start',10)
        if name=='Shocking Grasp':effect(t,'oa_block',a['id'],'start',expiry_actor=t['id'])
        if name=='Guiding Bolt':effect(t,'guided',a['id'],'end_next')
    return dict(r,attack=ar)

def dispatch(s,op,q,rng):
    if op=='configure_attacks':
        m.require(not s['active'] and q.get('gm_confirmed') is True,'GM must approve attack count outside combat');a=m.actor(s,q['id']);a['attacks_per_action']=m.integer(q['count'],1,6);return {'attacks_per_action':a['attacks_per_action']}
    if op=='attack_sequence':return attack_sequence(s,q,rng)
    if op in ('tactical_attack','tactical_cast'):
        a=m.actor(s,q['id']);t=m.actor(s,q['target']);m.require(clear_line(s,a['pos'],t['pos']),'Wall blocks target');return m._perform(s,'attack' if op=='tactical_attack' else 'cast',q,rng)
    if op=='npc_turn':
        a=m.actor(s,q['id']);m.require(not a['pc'] and q.get('gm_confirmed') is True,'GM approval required for NPC automation');p=plan(s,a['id']);results=[]
        # Do not auto-declare contextual visibility or creature cover.
        m.require(q.get('gm_visibility_cover_confirmed') is True,'GM must confirm visibility and cover assumptions')
        for command in p['commands']:
            op=command['op'];results.append(m._perform(s,op,{k:v for k,v in command.items() if k!='op'},rng))
        return {'plan':p,'results':results,'next':m._perform(s,'next',{},rng) if q.get('advance',True) and p['reason'] not in ('GM must adjudicate contextual conditions','GM must adjudicate visibility') else None}
    raise m.RuleError('Unknown extension command')
