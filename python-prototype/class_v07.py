"""Opt-in single-class SRD resource and action subsets, pp.31–32,50–52,66.
Not a complete class/subclass implementation. GM confirms contexts explicitly.
"""
import mechanics as m
from progression import row
from tactical import clear_line
OPS={'enable_advanced_class','monk_bonus','sorcery_convert','bard_inspire','bard_slot_recovery','inspired_test'}

def sync(a):
    c=a['advanced_class'];cls=c['class'];r=row(cls,a['level'])['resources'];maxima={'Monk':r.get('focus_points',0),'Sorcerer':r.get('sorcery_points',0),'Bard':max(1,m.mod(a['scores']['cha']))};n=maxima[cls];c['remaining']=max(0,n-(c.get('maximum',0)-c.get('remaining',0)));c['maximum']=n

def recharge(a,kind,restore=False):
    c=a['advanced_class'];cls=c['class'];m.flag(restore)
    if restore:m.require(kind=='short' and cls=='Sorcerer' and a['level']>=5 and not c['restoration_used'],'Sorcerous Restoration unavailable');c['remaining']=min(c['maximum'],c['remaining']+a['level']//2);c['restoration_used']=True
    if kind=='long' or cls=='Monk' or (cls=='Bard' and a['level']>=5):c['remaining']=c['maximum']
    if kind=='long':c['created_slots']={};c['restoration_used']=False
    return c.copy()

def use(c,n=1):m.require(c['remaining']>=n,'Insufficient class resource');c['remaining']-=n

def tick(s):return s['minutes']*10+s.get('bardic_combat_ticks',0)+(s['round']-1 if s['active'] else 0)

def dispatch(s,op,q,rng):
    m.require(q.get('gm_confirmed') is True,'GM approval required');a=m.actor(s,q['id']);m.require(a['pc'] and not m.incapacitated(a),'Living conscious PC required')
    if op=='enable_advanced_class':
        m.require(not s['active'] and 'advanced_class' not in a,'Enable outside combat once');cls=a.get('class_engine',{}).get('class');m.require(cls in ('Monk','Sorcerer','Bard'),'Enable matching single-class engine first');a['advanced_class']={'class':cls,'maximum':0,'remaining':0,'created_slots':{},'restoration_used':False};sync(a);return {'advanced_class':a['advanced_class'],'note':'Selected feature subsets; other class abilities require GM adjudication'}
    if op=='inspired_test':
        i=a.get('bardic_inspiration');m.require(i and tick(s)<i['expires_tick'],'No unexpired Bardic Inspiration');mode=q.get('test','check');m.require(mode in ('check','save'),'Only checks and saves; attacks require GM review');spec={k:q[k] for k in ('id','ability','dc','proficiency','skill','extra','adv','dis','gm_conditions_resolved') if k in q};r=m._perform(s,mode,spec,rng);used=False
        if not r['success'] and not r.get('auto_fail') and q.get('use_on_failure') is True:
            extra=rng.randint(1,i['sides']);r.update(inspiration_roll=extra,total=r['total']+extra);r['success']=r['total']>=r['dc'];del a['bardic_inspiration'];used=True
        return {'test':r,'inspiration_used':used,'page':32}
    c=a.get('advanced_class');m.require(c is not None,'Enable advanced class first');cls=c['class'];level=a['level']
    if op=='sorcery_convert':
        m.require(cls=='Sorcerer' and level>=2 and a['class_engine']['sync_slots'],'Synced single-class Sorcerer required');mode=q['mode'];slot=m.integer(q['slot'],1,9);key=str(slot)
        if s['active']:m.turn_actor(s,a['id'])
        if mode=='to_points':
            m.require(a['slots'].get(key,0)>0 and c['remaining']<c['maximum'],'Slot or point capacity unavailable');a['slots'][key]-=1;c['remaining']=min(c['maximum'],c['remaining']+slot)
        else:
            m.require(mode=='to_slot' and slot<=5,'Create slots only at levels 1–5');cost,minimum=[(2,2),(3,3),(5,5),(6,7),(7,9)][slot-1];m.require(level>=minimum,'Sorcerer level too low');m.require(a['slots'].get(key,0)<20,'Prototype slot cap reached');use(c,cost)
            if s['active']:m.spend(a,'bonus')
            a['slots'][key]=a['slots'].get(key,0)+1;c['created_slots'][key]=c['created_slots'].get(key,0)+1
        return {'remaining':c['remaining'],'slots':a['slots'].copy(),'page':66}
    if op=='bard_slot_recovery':
        m.require(cls=='Bard' and level>=5 and c['remaining']<c['maximum'],'Font of Inspiration unavailable');k=str(m.integer(q['slot'],1,9));m.require(a['slots'].get(k,0)>0,'No slot');
        if s['active']:m.turn_actor(s,a['id'])
        a['slots'][k]-=1;c['remaining']+=1;return {'remaining':c['remaining'],'slots':a['slots'].copy(),'page':32}
    if op=='bard_inspire':
        m.require(cls=='Bard','Bard required');t=m.actor(s,q['target']);m.require(t is not a and not t['dead'] and m.distance(a['pos'],t['pos'])<=60 and q.get('gm_can_see_or_hear') is True,'Eligible recipient within 60 ft who can see/hear required');m.require(not t.get('bardic_inspiration') or tick(s)>=t['bardic_inspiration']['expires_tick'],'Recipient already inspired');
        if s['active']:m.turn_actor(s,a['id']);m.spend(a,'bonus')
        use(c);s.setdefault('bardic_combat_ticks',0);t['bardic_inspiration']={'source':a['id'],'sides':int(row(cls,level)['resources']['bardic_die'][1:]),'expires_tick':tick(s)+600};return {'target':t['id'],'die':t['bardic_inspiration'],'remaining':c['remaining'],'page':32}
    m.require(cls=='Monk' and op=='monk_bonus','Monk feature required');a=m.turn_actor(s,a['id']);m.require(q.get('gm_unarmored_monk_weapons') is True and not (a.get('gear',{}).get('armor') or a.get('gear',{}).get('shield')),'Confirm unarmored, eligible Monk weapons');choice=q['choice'];m.require(choice in ('strike','flurry','patient','step'),'Unsupported Monk option');focus=m.flag(q.get('focus',False));m.require(choice=='strike' or level>=2,'Monk level 2 required');m.require(choice!='strike' or not focus,'Ordinary strike does not spend focus');m.require(choice!='flurry' or focus,'Flurry requires Focus Point');m.spend(a,'bonus');b=a['budget'];die=row(cls,level)['resources']['martial_arts'];out={'choice':choice,'page':50}
    if focus:use(c)
    if choice in ('strike','flurry'):
        n=1 if choice=='strike' else 3 if level>=10 else 2;targets=q['targets'];m.require(isinstance(targets,list) and len(targets)==n,'Supply one target per strike');m.require(q.get('gm_clear_and_visible') is True and not m.cond(a)&{'frightened','grappled','charmed','invisible'},'GM confirms clear, visible targets and contextual effects');ability=q.get('ability','dex');m.require(ability in ('str','dex'),'Invalid ability');kind=q.get('damage_type','bludgeoning');m.require(kind=='bludgeoning' or (kind=='force' and level>=6),'Force requires level 6');mod=m.mod(a['scores'][ability]);rs=[]
        for id in targets:
            t=m.actor(s,id);m.require(t is not a and m.distance(a['pos'],t['pos'])<=5 and clear_line(s,a['pos'],t['pos']) and 'invisible' not in m.cond(t),'Adjacent clear target required');
            if t['dead']:rs.append({'target':id,'skipped':'defeated'});continue
            r=m.attack_roll(a,t,5,mod+a['pb'],die+f'{mod:+d}',kind,rng);rs.append({'target':id,'attack':r});from advanced import sync as effects_sync;effects_sync(s)
        out['attacks']=rs
    else:
        if choice=='step':b['dashes']+=1;b['movement']=max(0,m.speed(a)*(1+b['dashes'])-b['movement_spent'])
        if choice=='patient' or focus:a['disengage']=True
        if choice=='patient' and focus:
            a['dodge']=True
            if level>=10:roll=m.dice(rng,'2d'+die.split('d')[1]);a['temp']=max(a['temp'],roll['total']);out['temporary_hp']=a['temp']
        out['note']='Jump distance and level-10 carried ally require GM adjudication';out['budget']=b.copy()
    out['remaining']=c['remaining'];return out
