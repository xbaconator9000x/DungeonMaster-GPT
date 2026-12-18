"""SRD 5.2.1 creature-target combat spell subset (CC BY 4.0).
Area candidate calculation uses a flat grid, center points and wall checks.
GM confirms exact area/cover, components, object effects and unusual geometry.
"""
import mechanics as m
from spell_registry import V07_SPELLS
from tactical import clear_line
from advanced import attach,sync
AREAS={'Burning Hands':('cone',15,'dex',3,6,'fire'),'Shatter':('sphere',10,'con',3,8,'thunder'),'Lightning Bolt':('line',100,'dex',8,6,'lightning'),'Cone of Cold':('cone',60,'con',8,8,'cold')}

def area_candidates(s,a,name,q):
    shape,extent,*_=AREAS[name];origin=a['pos'];direction=None
    if shape=='sphere':
        origin=m.pos(s,q['center']);m.require(m.distance(a['pos'],origin)<=60 and clear_line(s,a['pos'],origin),'Invalid sphere center')
    else:
        direction=q.get('direction');m.require(isinstance(direction,list) and len(direction)==2 and all(type(v) is int and -1<=v<=1 for v in direction) and direction!=[0,0],'Direction must be one of eight adjacent vectors')
    ids=[]
    for t in s['actors'].values():
        if t['dead'] or (shape!='sphere' and t is a):continue
        dx,dy=t['pos'][0]-origin[0],t['pos'][1]-origin[1]
        if shape=='sphere':inside=25*(dx*dx+dy*dy)<=extent*extent
        else:
            ux,uy=direction;norm=ux*ux+uy*uy;dot=dx*ux+dy*uy;cross=dx*uy-dy*ux
            inside=dot>0 and 25*dot*dot<=extent*extent*norm and (2*abs(cross)<=dot if shape=='cone' else 4*cross*cross<=norm)
        if inside and clear_line(s,origin,t['pos']):ids.append(t['id'])
    return sorted(ids)

def cast(s,q,rng):
    a=m.turn_actor(s,q['id']);name=q['spell'];spec=V07_SPELLS[name];m.require(name in a['spells'] and a['spell_ability'] is not None,'Spell not in executable loadout');m.require(q.get('components_ok') is True and q.get('clear_path') is True,'Confirm components and path');m.require(not m.cond(a)&{'frightened','grappled','charmed','invisible'} or q.get('gm_conditions_resolved') is True,'GM must resolve contextual conditions');b=a['budget'];m.require(not b.get('surge_restricted'),'Action Surge cannot be used for Magic action');m.spend(a,'action');slot=m.integer(q.get('slot',spec['level']),0,9)
    if spec['level']:
        m.require(slot>=spec['level'] and a['slots'].get(str(slot),0)>0 and not b['slot_used'],'No usable slot');a['slots'][str(slot)]-=1;b['slot_used']=True
    else:m.require(slot==0,'Cantrips do not use slots')
    modifier=m.mod(a['scores'][a['spell_ability']]);dc=8+modifier+a['pb'];r={'spell':name,'slot':slot,'page':spec['page']}
    if name in AREAS:
        shape,extent,ability,dice,sides,kind=AREAS[name];ids=area_candidates(s,a,name,q);m.require(q.get('gm_area_confirmed') is True,'GM must confirm complete affected area');m.require(isinstance(q['targets'],list) and len(q['targets'])==len(set(q['targets'])) and set(q['targets'])==set(ids),'Target list must equal computed area candidates; unusual geometry requires manual adjudication');covers=q.get('save_cover',{});m.require(isinstance(covers,dict) and set(covers)<=set(ids) and all(v in (0,2,5) for v in covers.values()),'Invalid cover');m.require(name!='Shatter' or all(s['actors'][id].get('creature_type') is not None for id in ids),'Shatter requires confirmed creature types');dr=m.dice(rng,f'{dice+slot-spec["level"]}d{sides}');effects=[]
        for id in ids:
            t=m.actor(s,id);sr=m.save_roll(t,ability,dc,rng,dis=name=='Shatter' and t.get('creature_type')=='construct',extra=covers.get(id,0) if ability=='dex' else 0);value=dr['total']//2 if sr['success'] else dr['total'];d=m.damage(t,value,kind,rng);e={'target':id,'save':sr,'effect':d};
            if name=='Cone of Cold' and t['dead']:t['death_form']='frozen_statue';e['death_form']='frozen_statue'
            effects.append(e);sync(s)
        return dict(r,shape=shape,targets=ids,roll=dr,effects=effects,note='Flat-grid center-point area only; GM handles terrain, objects, height and exact creature spaces')
    t=m.actor(s,q['target']);m.require(not t['dead'] and m.distance(a['pos'],t['pos'])<=spec['range'] and clear_line(s,a['pos'],t['pos']),'Valid in-range creature required')
    if name=='Vicious Mockery':
        m.require(t is not a and (q.get('visible') is True or q.get('audible') is True),'Confirm target visible or audible');sr=m.save_roll(t,'wis',dc,rng);r['save']=sr
        if not sr['success']:
            dr=m.dice(rng,f'{1+sum(a["level"]>=v for v in (5,11,17))}d6');r.update(roll=dr,effect=m.damage(t,dr['total'],'psychic',rng))
            if not t['dead']:
                attach(s,a,t,name,'sap',True,2);s['advanced_effects'][-1]['end_target_turn']=True
        return r
    if name=='Ray of Sickness':
        adjacent=any(x['team']!=a['team'] and not m.incapacitated(x) and m.distance(a['pos'],x['pos'])<=5 for x in s['actors'].values());ar=m.attack_roll(a,t,m.distance(a['pos'],t['pos']),modifier+a['pb'],f'{slot+1}d8','poison',rng,True,q.get('adv',False),q.get('dis',False) or adjacent,q.get('cover',0),q.get('visible',True),q.get('seen',True))
        if ar['hit'] and not t['dead']:
            m.require(q.get('gm_poison_condition_confirmed') is True,'GM must confirm condition immunity adjudicated');
            if q.get('gm_target_poison_immune') is not True:
                attach(s,a,t,name,'condition','poisoned',2);s['advanced_effects'][-1].update(end_next=True,end_round=s['round']+1)
        return dict(r,attack=ar)
    m.require(q.get('visible') is True,'Confirm visibility')
    if name=='Power Word Kill':
        if t['hp']<=100:m.kill(t);return dict(r,instant_death=True,target=t['id'])
        dr=m.dice(rng,'12d12');return dict(r,instant_death=False,roll=dr,effect=m.damage(t,dr['total'],'psychic',rng))
    if name=='Disintegrate':
        m.require(q.get('cover',0) in (0,2,5),'Invalid cover');sr=m.save_roll(t,'dex',dc,rng,extra=q.get('cover',0));r['save']=sr
        if not sr['success']:
            before=t['hp'];dr=m.dice(rng,f'{10+3*(slot-6)}d6+40');d=m.damage(t,dr['total'],'force',rng);r.update(roll=dr,effect=d)
            if before>0 and d['damage']>0 and t['hp']==0:
                m.kill(t);d['dead']=True;t['death_form']='disintegrated';r.update(disintegrated=True,note='GM adjudicates possessions and revival restrictions')
        return r
    raise m.RuleError('Unsupported spell')
