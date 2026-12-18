"""Opt-in Light, Nick and Cleave subsets. SRD 5.2.1 pp. 89–90.
Requires GM-approved, ordinary melee profiles with exact weapon dice and
ability modifier; magical bonuses, two-weapon fighting styles and reach
variants are outside this module. No retroactive changes to older journals.
"""
import re
import mechanics as m
from martial import WEAPONS,strike
from tactical import clear_line
from advanced import sync
OPS={'enable_combos','light_sequence','cleave_attack'}

def profile(a,key,definition):
    m.require(key in a['attacks'] and isinstance(definition,dict) and set(definition)=={'weapon','ability','mastery'},'Invalid weapon mapping');name=definition['weapon'];ability=definition['ability'];w=WEAPONS.get(name);m.require(w is not None and ability in ('str','dex'),'Unknown weapon or ability');mastery=m.flag(definition['mastery']);v=a['attacks'][key];m.require('Melee' in w['category'] and not v['ranged'] and v['range']==w['reach']==5 and v['long_range']==5,'Ordinary 5-ft melee profile required');m.require(ability=='str' or 'Finesse' in w['properties'],'Dexterity requires Finesse');m.require(w['damage_type']==v['type'],'Damage type mismatch');mod=m.mod(a['scores'][ability]);m.require(v['damage'] in (w['damage']+f'{mod:+d}',w['damage'] if mod==0 else ''),'Profile must use unmodified base weapon dice and ability modifier');m.require(v['bonus']==mod+a['pb'],'Profile must use normal proficient attack bonus');return {'weapon':name,'ability':ability,'mastery':w['mastery'] if mastery else None,'light':'Light' in w['properties'],'damage':w['damage'],'sneak_eligible':'Finesse' in w['properties']}

def attack(s,a,key,target,q,rng,extra=False):
    p=profile(a,key,dict(weapon=a['combo_profiles'][key]['weapon'],ability=a['combo_profiles'][key]['ability'],mastery=a['combo_profiles'][key]['mastery'] is not None));v=a['attacks'][key];t=m.actor(s,target);m.require(t is not a and not t['dead'] and m.distance(a['pos'],t['pos'])<=5 and clear_line(s,a['pos'],t['pos']),'Valid adjacent melee target required');m.require(not m.cond(a)&{'frightened','grappled','charmed','invisible'} and 'invisible' not in m.cond(t),'Contextual effects require direct GM adjudication');mod=m.mod(a['scores'][p['ability']]);expr=p['damage']+f'{min(0,mod):+d}' if extra else v['damage'];r=m.attack_roll(a,t,m.distance(a['pos'],t['pos']),v['bonus'],expr,v['type'],rng,cover=q.get('cover',0));sync(s);return r

def dispatch(s,op,q,rng):
    m.require(q.get('gm_confirmed') is True,'GM approval required');a=m.actor(s,q['id']);
    if op=='enable_combos':
        m.require(not s['active'] and a['pc'],'Configure outside combat for a PC');p=q['profiles'];m.require(isinstance(p,dict) and 1<=len(p)<=12,'Invalid profiles');a['combo_profiles']={k:profile(a,k,v) for k,v in p.items()};return {'profiles':a['combo_profiles'],'note':'GM confirms equipment, mastery and weapon handling'}
    a=m.turn_actor(s,q['id']);b=a['budget'];p=a.get('combo_profiles',{});key=q['weapon'];m.require(key in p,'Weapon not approved');m.require(q.get('gm_clear_and_visible') is True,'Confirm visibility and cover');target=q['target'];extra=q['extra_target'];m.require(b['action'],'Attack action unavailable')
    if op=='light_sequence':
        other=q['extra_weapon'];m.require(other in p and other!=key and p[key]['light'] and p[other]['light'],'Different Light weapon required');m.require(not b.get('light_used'),'Light extra attack already used this turn');nick=p[other]['mastery']=='Nick';m.require(nick or b['bonus'],'Bonus action unavailable');m.spend(a,'action');r=attack(s,a,key,target,q,rng);b['light_used']=True
        if not nick:m.spend(a,'bonus')
        if extra==target and m.actor(s,extra)['dead']:return {'attack':r,'extra':None,'note':'Target defeated; extra attack skipped','nick':nick}
        return {'attack':r,'extra':attack(s,a,other,extra,q,rng,True),'nick':nick,'page':89}
    m.require(p[key]['mastery']=='Cleave' and not b.get('cleave_used'),'Cleave requires unlocked mastery and unused extra attack');t=m.actor(s,target);u=m.actor(s,extra);m.require(t is not u and m.distance(t['pos'],u['pos'])<=5 and m.distance(a['pos'],u['pos'])<=5 and not u['dead'],'Cleave target must be distinct and within reach of both');m.spend(a,'action');r=attack(s,a,key,target,q,rng);out={'attack':r,'extra':None,'page':90}
    if r['hit']:b['cleave_used']=True;out['extra']=attack(s,a,key,extra,q,rng,True)
    return out
