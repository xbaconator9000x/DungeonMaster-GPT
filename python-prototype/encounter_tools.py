"""SRD encounter budget guidance (pp. 202–203) and GM-approved party rest.
Budget suggestions are not certified balanced encounters or complete stat blocks.
"""
import json
from fractions import Fraction
from pathlib import Path
import mechanics as m
from story import text,slug
from adventure import validate
ROOT=Path(__file__).resolve().parent
OPS={'party_rest','scenario_rotate'}
XP_BUDGET=[(50,75,100),(100,150,200),(150,225,400),(250,375,500),(500,750,1100),(600,1000,1400),(750,1300,1700),(1000,1700,2100),(1300,2000,2600),(1600,2300,3100),(1900,2900,4100),(2200,3700,4700),(2600,4200,5400),(2900,4900,6200),(3300,5400,7800),(3800,6100,9800),(4500,7200,11700),(5000,8700,14200),(5500,10700,17200),(6400,13200,22000)]

def budget(levels):
    m.require(isinstance(levels,list) and 1<=len(levels)<=20,'Provide 1–20 party levels');rows=[XP_BUDGET[m.integer(l,1,20)-1] for l in levels];return dict(zip(('low','moderate','high'),map(sum,zip(*rows))))

def assess(levels,monsters):
    b=budget(levels);d=json.loads((ROOT/'srd_monster_cards.json').read_text())['cards'];m.require(isinstance(monsters,dict) and 1<=len(monsters)<=30 and set(monsters)<=set(d),'Unknown SRD creature');total=0;count=0;warnings=[];groups=[]
    for name,n in sorted(monsters.items()):
        n=m.integer(n,1,100);a=d[name];m.require(type(a['xp']) is int and a['xp']>=0,'XP not available');total+=n*a['xp'];count+=n;groups.append({'monster':name,'count':n,'xp_each':a['xp'],'cr':a['cr'],'page':a['page'],'gm_review':True});
        if Fraction(a['cr'])>min(levels):warnings.append(name+': CR exceeds at least one character level')
        if a.get('source_anomalies'):warnings.append(name+': source anomaly; review before use')
        if a['xp']==0:warnings.append(name+': zero-XP creatures need special handling')
        if not a.get('simple_attack_candidates'):warnings.append(name+': no parsed simple attack candidates')
    if count>2*len(levels):warnings.append('More than two creatures per party member; review action-economy risk')
    if len(groups)>3:warnings.append('More than three distinct stat blocks; additional GM complexity')
    return {'party_levels':levels,'budgets':b,'total_xp':total,'creatures':count,'budget_band':'low_or_less' if total<=b['low'] else 'moderate' if total<=b['moderate'] else 'high' if total<=b['high'] else 'over_high','groups':groups,'warnings':warnings,'source':'SRD5.2.1','pages':[202,203],'note':'Budget guide only; mixed levels summed per-character, stat-block traits, terrain and player resources require GM review.'}

def suggestions(levels,difficulty='moderate',limit=12):
    b=budget(levels);m.require(difficulty in b,'Invalid difficulty');m.integer(limit,1,30);cap=b[difficulty];d=json.loads((ROOT/'srd_monster_cards.json').read_text())['cards'];rows=[]
    for name,a in sorted(d.items()):
        xp=a['xp'];
        if not xp or xp>cap or not a.get('simple_attack_candidates') or a.get('source_anomalies') or Fraction(a['cr'])>min(levels):continue
        n=min(cap//xp,2*len(levels));rows.append((-(xp*n),n,name))
    return {'budget':cap,'difficulty':difficulty,'options':[assess(levels,{name:n}) for _,n,name in sorted(rows)[:limit]],'note':'Single-type candidates only; not approved for automatic spawning.'}

def dispatch(s,op,q,rng):
    m.require(q.get('gm_confirmed') is True and not s['active'],'GM approval outside combat required')
    if op=='party_rest':
        kind=q['kind'];m.require(kind in ('short','long'),'Invalid rest kind');ids=q['actors'];m.require(isinstance(ids,list) and 1<=len(ids)<=20 and len(ids)==len(set(ids)),'Invalid rest party');actors=[m.actor(s,id) for id in ids];m.require(all(a['pc'] and a['hp']>0 and not m.incapacitated(a) for a in actors),'Only living conscious PCs in this rest subset');minutes=m.integer(q.get('minutes',60 if kind=='short' else 480),60 if kind=='short' else 480,1440);m.require(q.get('gm_uninterrupted') is True,'Confirm uninterrupted rest and valid circumstances');end=s['minutes']+minutes;dice=q.get('hit_dice',{});m.require(isinstance(dice,dict) and set(dice)<=set(ids),'Invalid Hit Dice mapping');m.require(kind=='short' or not dice,'Long rest does not spend Hit Dice');results=[]
        for a in actors:
            if kind=='long':
                m.require(a['last_long_rest'] is None or s['minutes']-a['last_long_rest']>=960,'Wait 16 hours after previous Long Rest before starting');r=m._perform(s,'long_rest',{'id':a['id'],'completed_at_minute':end},rng)
            else:r=m._perform(s,'short_rest',{'id':a['id'],'dice':dice.get(a['id'],0)},rng)
            results.append({'actor':a['id'],'result':r})
        s['minutes']=end;return {'kind':kind,'elapsed':minutes,'completed_at_minute':end,'actors':results}
    if op=='scenario_rotate':
        sc=s.get('scenario');m.require(sc is not None and sc['definition']['scenes'][sc['current']].get('terminal') is True,'Current scenario must be complete');d=validate(q['definition']);history=s.setdefault('completed_scenarios',[]);m.require(d['id']!=sc['definition']['id'] and d['id'] not in [x['id'] for x in history],'Scenario ID already completed');history.append({'id':sc['definition']['id'],'title':sc['definition']['title'],'terminal':sc['current'],'history':sc['history'],'minute':s['minutes']});del s['scenario'];r=m._perform(s,'scenario_load',{'definition':d,'gm_confirmed':True},rng);return {'completed':history[-1]['id'],'loaded':r}
    raise m.RuleError('Unsupported encounter tool')
