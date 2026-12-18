"""Selected single-class SRD features. CC-BY-4.0; attribution in srd/ATTRIBUTION.txt.
Explicit GM enablement is required. No multiclass or complete build legality.
"""
import mechanics as m
from progression import row
from tactical import clear_line
OPS={'enable_class','second_wind','action_surge','cunning_action','lay_on_hands'}
CASTERS={'Bard':'cha','Cleric':'wis','Druid':'wis','Paladin':'cha','Ranger':'wis','Sorcerer':'cha','Warlock':'cha','Wizard':'int'}

def sync(a,initial=False):
    c=a['class_engine'];cls=c['class'];level=a['level'];d=row(cls,level);r=d['resources'];caps={}
    if cls=='Fighter':caps={'second_wind':r['second_wind'],'action_surge':0 if level<2 else 1 if level<17 else 2}
    if cls=='Paladin':caps={'lay_on_hands':5*level}
    old=c.get('maximum',{});remaining=c.get('remaining',{});c['maximum']=caps;c['remaining']={k:max(0,n-(old.get(k,0)-remaining.get(k,0))) for k,n in caps.items()}
    if c['sync_slots']:
        slots=d['spell_slots'] if cls!='Warlock' else {str(r['pact_slot_level']):r['pact_slots']}
        if cls=='Warlock' and a['slot_max']!=slots and not initial:
            # Pact slot levels change together. Preserve number expended on upgrade.
            spent=sum(a['slot_max'].values())-sum(a['slots'].values());new={k:max(0,v-spent) for k,v in slots.items()}
        else:new={k:max(0,n-(a['slot_max'].get(k,0)-a['slots'].get(k,0))) for k,n in slots.items()}
        a['slot_max']=slots;a['slots']=new
        if cls in CASTERS:a['spell_ability']=CASTERS[cls]
    if c['sync_attacks']:
        a['attacks_per_action']= (4 if level>=20 else 3 if level>=11 else 2 if level>=5 else 1) if cls=='Fighter' else 2 if cls in ('Barbarian','Monk','Paladin','Ranger') and level>=5 else 1
    return d

def recharge(a,kind):
    c=a.get('class_engine');
    if not c:return None
    if kind=='long':c['remaining']=c['maximum'].copy()
    else:
        if 'second_wind' in c['remaining']:c['remaining']['second_wind']=min(c['maximum']['second_wind'],c['remaining']['second_wind']+1)
        if 'action_surge' in c['remaining']:c['remaining']['action_surge']=c['maximum']['action_surge']
        if c['class']=='Warlock' and c['sync_slots']:a['slots']=a['slot_max'].copy()
    return c['remaining'].copy()

def use(a,k,n=1):
    c=a['class_engine'];m.require(c['remaining'].get(k,0)>=n,'Insufficient class resource: '+k);c['remaining'][k]-=n;return c['remaining'][k]

def dispatch(s,op,q,rng):
    if op=='enable_class':
        m.require(not s['active'] and q.get('gm_confirmed') is True,'GM approval outside combat required');a=m.actor(s,q['id']);m.require(a['pc'] and not a['dead'] and 'class_engine' not in a,'Living PC without configured class required');cls=q['class_name'];m.require(a.get('origin',{}).get('class',cls)==cls,'Class does not match draft');row(cls,a['level']);a['class_engine']={'class':cls,'sync_slots':m.flag(q.get('sync_slots',False)),'sync_attacks':m.flag(q.get('sync_attacks',False)),'maximum':{},'remaining':{}};d=sync(a,True);return {'progression':d,'resources':a['class_engine'],'note':'Single-class subset; GM validates build, subclasses, spell choices and omitted features'}
    a=m.turn_actor(s,q['id']);c=a.get('class_engine');m.require(c is not None,'No enabled class engine');b=a['budget'];cls=c['class'];level=a['level']
    if op=='second_wind':
        m.require(cls=='Fighter','Fighter feature required');m.spend(a,'bonus');remaining=use(a,'second_wind');roll=m.dice(rng,f'1d10+{level}');return {'roll':roll,'heal':m.heal(a,roll['total']),'remaining':remaining,'page':48}
    if op=='action_surge':
        m.require(cls=='Fighter' and level>=2,'Fighter level 2 required');m.require(not b['action'] and not b.get('surge_used'),'Use after regular action; once per turn');remaining=use(a,'action_surge');b.update(action=True,surge_used=True,surge_restricted=True);return {'remaining':remaining,'page':48,'note':'Additional action cannot be Magic action'}
    if op=='cunning_action':
        m.require(cls=='Rogue' and level>=2,'Rogue level 2 required');choice=q['choice'];m.require(choice in ('dash','disengage'),'Hide requires GM adjudication; use manual commands');m.spend(a,'bonus');
        if choice=='dash':b['dashes']+=1;b['movement']=max(0,m.speed(a)*(1+b['dashes'])-b['movement_spent'])
        else:a['disengage']=True
        return {'choice':choice,'budget':b.copy(),'page':62}
    if op=='lay_on_hands':
        m.require(cls=='Paladin','Paladin feature required');t=m.actor(s,q['target']);m.require(not t['dead'] and m.distance(a['pos'],t['pos'])<=5 and clear_line(s,a['pos'],t['pos']),'Living touch target required');m.require(q.get('gm_touch') is True,'GM confirms touch');n=m.integer(q.get('heal',0),0,100);cure=m.flag(q.get('cure_poison',False));m.require(n>0 or cure,'Choose healing or poison removal');m.require(not cure or 'poisoned' in m.cond(t),'Target is not poisoned');m.require(n<=t['max_hp']-t['hp'],'Healing exceeds missing HP');m.spend(a,'bonus');remaining=use(a,'lay_on_hands',n+5*int(cure));result=m.heal(t,n)
        if cure:m.remove_condition(t,'poisoned')
        return {'heal':result,'poison_removed':cure,'remaining':remaining,'page':54}
    raise m.RuleError('Unknown class feature')
