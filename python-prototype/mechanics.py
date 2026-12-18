"""Executable subset of SRD 5.2.1; see srd/ATTRIBUTION.txt.
GM supplies validated builds, situational modifiers, visibility and exceptions.
No automatic expansion-rule substitution. All distances are feet on a 5-ft grid.
"""
import copy, random, re

ABILITIES=('str','dex','con','int','wis','cha')
DAMAGE=set('acid bludgeoning cold fire force lightning necrotic piercing poison psychic radiant slashing thunder'.split())
CONDITIONS=set('blinded deafened frightened grappled incapacitated invisible paralyzed petrified poisoned prone restrained stunned unconscious charmed'.split())
INCAP={'incapacitated','paralyzed','petrified','stunned','unconscious'}
ZERO={'grappled','paralyzed','petrified','restrained','unconscious'}
SPELLS={
 'Fire Bolt':{'level':0,'action':'action','range':120,'page':132},
 'Sacred Flame':{'level':0,'action':'action','range':60,'page':159},
 'Cure Wounds':{'level':1,'action':'action','range':5,'page':121},
 'Healing Word':{'level':1,'action':'bonus','range':60,'page':139},
}
XP=[0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000]
class RuleError(ValueError): pass

def require(ok,msg):
 if not ok: raise RuleError(msg)
def integer(v,lo,hi):
 require(type(v) is int and lo<=v<=hi,f'Expected integer {lo}..{hi}: {v!r}');return v
def flag(v):
 require(type(v) is bool,'Expected true/false');return v
def mod(score):return (integer(score,1,30)-10)//2
def pb(level):return 2+(integer(level,1,20)-1)//4
def xp_level(xp):return sum(x<=integer(xp,0,10**9) for x in XP)
def distance(a,b):return 5*max(abs(a[0]-b[0]),abs(a[1]-b[1]))
def dice(rng,expr,critical=False):
 m=re.fullmatch(r'(\d{1,2})d(4|6|8|10|12|20|100)([+-]\d{1,3})?',expr)
 require(m is not None,'Dice expression must be NdS+/-M (no spaces)')
 n=integer(int(m[1]),1,50)*(2 if critical else 1);s=int(m[2]);bonus=int(m[3] or 0)
 rolls=[rng.randint(1,s) for _ in range(n)]
 return {'dice':rolls,'sides':s,'bonus':bonus,'total':sum(rolls)+bonus}
def d20(rng,bonus=0,adv=False,dis=False):
 integer(bonus,-100,100); flag(adv);flag(dis)
 rolls=[rng.randint(1,20) for _ in range(2 if adv!=dis else 1)]
 natural=max(rolls) if adv and not dis else min(rolls) if dis and not adv else rolls[0]
 return {'rolls':rolls,'natural':natural,'bonus':bonus,'total':natural+bonus,'mode':'advantage' if adv and not dis else 'disadvantage' if dis and not adv else 'normal'}
def new_state(width=12,height=12):
 return {'width':integer(width,2,100),'height':integer(height,2,100),'walls':[],'difficult':[],'actors':{},'order':[],'turn':0,'round':0,'active':False,'minutes':0,'notes':[]}
def pos(s,p):
 require(isinstance(p,(list,tuple)) and len(p)==2,'Position must be [x,y]');return [integer(p[0],0,s['width']-1),integer(p[1],0,s['height']-1)]
def actor(s,id):
 require(id in s['actors'],f'Unknown actor {id}');return s['actors'][id]
def cond(a):return set(a['conditions'])|set(a.get('advanced_mods',{}).get('conditions',[]))
def incapacitated(a):return bool(cond(a)&INCAP) or a['dead']
def speed(a):return 0 if cond(a)&ZERO or a['dead'] or a.get('budget',{}).get('steady_aim') else max(0,a['speed']-5*a['exhaustion']-a.get('speed_penalty',0)-a.get('advanced_mods',{}).get('slow',0))
def bonus(a,ability,proficiency=0):return mod(a['scores'][ability])+proficiency*a['pb']-2*a['exhaustion']
def turn_actor(s,id):
 require(s['active'] and s['order'][s['turn']]==id,'Not this actor’s turn');a=actor(s,id);require(not incapacitated(a),'Actor cannot act');return a
def spend(a,kind):
 require(a['budget'][kind],f'{kind} already spent');a['budget'][kind]=False

def create(s,id,name,team,scores,hp,ac,position,level=1,speed_ft=30,pc=True,spell_ability=None,spells=(),slots=None,resist=(),immune=(),vulnerable=(),save_proficiencies=(),attacks=None,hit_die=8,proficiency=None):
 require(isinstance(id,str) and bool(re.fullmatch(r'[A-Za-z0-9_-]{1,40}',id)) and id not in s['actors'],'Invalid or duplicate actor ID');require(not s['active'],'Cannot add during combat')
 require(isinstance(name,str) and bool(name.strip()) and isinstance(team,str) and bool(team.strip()),'Name/team required');flag(pc)
 require(set(scores)==set(ABILITIES),'All six ability scores required');[mod(v) for v in scores.values()];integer(level,1,20);integer(hp,1,10000);integer(ac,0,50);integer(speed_ft,0,200)
 require(spell_ability is None or spell_ability in ABILITIES,'Invalid spell ability');require(set(spells)<=set(SPELLS),'Unsupported spell in executable loadout');require(not spells or spell_ability is not None,'Spell ability required')
 require(set(save_proficiencies)<=set(ABILITIES),'Invalid save proficiency'); require(set(resist)|set(immune)|set(vulnerable)<=DAMAGE,'Invalid damage type')
 p=pos(s,position);require(p not in s['walls'] and all(x['pos']!=p for x in s['actors'].values()),'Occupied position')
 slots={str(k):integer(v,0,20) for k,v in (slots or {}).items()};require(all(k in '123456789' and len(k)==1 for k in slots),'Invalid slot level')
 require(hit_die in (6,8,10,12),'Invalid hit die'); attacks=copy.deepcopy(attacks or {})
 for n,w in attacks.items():
  require(isinstance(n,str) and bool(n) and set(w)=={'bonus','damage','type','range','long_range','ranged'},'Attack fields required: bonus, damage, type, range, long_range, ranged')
  integer(w['bonus'],-30,50);dice(random.Random(0),w['damage']);require(w['type'] in DAMAGE,'Invalid attack damage type');integer(w['range'],5,1000);integer(w['long_range'],w['range'],1000);flag(w['ranged'])
 a={'id':id,'name':name,'team':team,'scores':scores,'level':level,'xp':XP[level-1],'pb':pb(level) if proficiency is None else integer(proficiency,0,9),'hp':hp,'max_hp':hp,'temp':0,'ac':ac,'pos':p,'speed':speed_ft,'pc':pc,'dead':False,'stable':False,'death_success':0,'death_fail':0,'conditions':[],'exhaustion':0,'resist':sorted(set(resist)),'immune':sorted(set(immune)),'vulnerable':sorted(set(vulnerable)),'save_proficiencies':list(save_proficiencies),'spell_ability':spell_ability,'spells':list(spells),'slots':slots.copy(),'slot_max':slots.copy(),'attacks':attacks,'hit_die':hit_die,'hit_dice':level if pc else 0,'concentration':None,'last_long_rest':None,'budget':{},'dodge':False,'disengage':False,'initiative':None,'inventory':{},'gp':0}
 s['actors'][id]=a;return {'actor':id,'proficiency':a['pb'],'page':23}
def add_condition(a,c):
 require(c in CONDITIONS,'Unknown condition');require(not a['dead'],'Dead actor');
 if c not in a['conditions']:a['conditions'].append(c)
 if c=='unconscious' and 'prone' not in a['conditions']:a['conditions'].append('prone')
 if incapacitated(a):a['concentration']=None

def remove_condition(a,c):
 if c in a['conditions']:a['conditions'].remove(c)
 if c in a.get('advanced_mods',{}).get('conditions',[]):a.setdefault('advanced_cleared_conditions',[]).append(c)
def save_roll(a,ability,dc,rng,adv=False,dis=False,extra=0):
 require(ability in ABILITIES,'Invalid save ability');integer(dc,0,100)
 if ability in ('str','dex') and cond(a)&{'paralyzed','petrified','stunned','unconscious'}:return {'auto_fail':True,'success':False,'dc':dc}
 dis=dis or (ability=='dex' and 'restrained' in cond(a));adv=adv or (ability=='dex' and a['dodge'] and speed(a)>0 and not incapacitated(a))
 base=a.get('save_overrides',{}).get(ability)
 from advanced import roll_bonus
 r=d20(rng,(base-2*a['exhaustion'] if base is not None else bonus(a,ability,int(ability in a['save_proficiencies'])))+extra+roll_bonus(a,rng),adv,dis);return dict(r,dc=dc,success=r['total']>=dc)
def kill(a):a.update(dead=True,hp=0,stable=False,concentration=None)
def damage(a,amount,kind,rng,critical=False):
 integer(amount,0,100000);require(kind in DAMAGE,'Invalid damage type');require(not a['dead'],'Target dead');original=amount
 if kind in a['immune']:amount=0
 else:
  if kind in a['resist'] or 'petrified' in cond(a):amount//=2
  if kind in a['vulnerable']:amount*=2
 before=a['hp'];absorb=min(a['temp'],amount);a['temp']-=absorb;remaining=amount-absorb;a['hp']=max(0,before-remaining)
 if amount>0 and a['hp']==0:
  if not a['pc'] or (amount if before==0 else remaining-before)>=a['max_hp']:kill(a)
  elif before==0:
   a['stable']=False;a['death_fail']=min(3,a['death_fail']+(2 if critical else 1))
   if a['death_fail']>=3:kill(a)
  else:add_condition(a,'unconscious')
 concentration=None
 if amount>0 and a['concentration']:
  concentration=save_roll(a,'con',min(30,max(10,amount//2)),rng)
  if not concentration['success']:a['concentration']=None
 return {'raw':original,'damage':amount,'absorbed':absorb,'hp':a['hp'],'dead':a['dead'],'concentration_save':concentration,'page':17}
def heal(a,n):
 integer(n,0,100000);require(not a['dead'],'Cannot heal dead actor');before=a['hp'];a['hp']=min(a['max_hp'],before+(0 if a.get('advanced_mods',{}).get('no_heal') else n))
 if before==0 and a['hp']>0:
  a.update(stable=False,death_success=0,death_fail=0);remove_condition(a,'unconscious')
 return {'healed':a['hp']-before,'hp':a['hp'],'page':17}
def death_save(a,rng):
 require(a['pc'] and a['hp']==0 and not a['dead'] and not a['stable'],'No death save needed');from advanced import roll_bonus; r=d20(rng,-2*a['exhaustion']+roll_bonus(a,rng));n=r['natural']
 if n==20:heal(a,1)
 elif n==1:a['death_fail']+=2
 elif r['total']>=10:a['death_success']+=1
 else:a['death_fail']+=1
 if a['death_fail']>=3:kill(a)
 if a['death_success']>=3:a.update(stable=True,death_success=0,death_fail=0)
 return dict(r,dead=a['dead'],stable=a['stable'],hp=a['hp'],successes=a['death_success'],failures=a['death_fail'],page=18)
def begin_turn(s,rng):
 a=actor(s,s['order'][s['turn']]);a['budget']={'action':True,'bonus':True,'reaction':True,'movement':speed(a),'movement_spent':0,'dashes':0,'slot_used':False};a['dodge']=False;a['disengage']=False
 death=None
 if a['pc'] and not a['dead'] and not a['stable'] and a['hp']==0:death=death_save(a,rng);a['budget']['movement']=speed(a)
 return {'actor':a['id'],'round':s['round'],'death_save':death}
def start(s,rng,initiatives=None,tie_order=None):
 require(not s['active'] and len([a for a in s['actors'].values() if not a['dead']])>=2,'Need at least two living actors and no active combat');live=[a for a in s['actors'].values() if not a['dead']]
 # Explicit GM totals may be supplied. Ties default to stable actor ID order.
 require(initiatives is None or set(initiatives)=={a['id'] for a in live},'Supply all living initiative totals')
 for a in live:
  a['initiative']=integer(initiatives[a['id']],-100,100) if initiatives is not None else d20(rng,a['initiative_override']-2*a['exhaustion'] if 'initiative_override' in a else bonus(a,'dex'))['total'];a['budget']={'reaction':True};a['dodge']=False;a['disengage']=False
 require(tie_order is None or (len(tie_order)==len(live) and set(tie_order)=={a['id'] for a in live}),'tie_order must list each living actor once');rank={id:i for i,id in enumerate(tie_order or sorted(a['id'] for a in live))}
 s.update(order=[a['id'] for a in sorted(live,key=lambda a:(-a['initiative'],rank[a['id']]))],turn=0,round=1,active=True)
 return dict(begin_turn(s,rng),order=s['order'],page=13,tie_policy='actor ID order; GM can supply tie_order')
def advance(s,rng):
 require(s['active'],'Combat not active')
 for _ in s['order']:
  s['turn']=(s['turn']+1)%len(s['order']);s['round']+=int(s['turn']==0)
  if not actor(s,s['order'][s['turn']])['dead']:return begin_turn(s,rng)
 if 'bardic_combat_ticks' in s:s['bardic_combat_ticks']+=s['round']
 s['active']=False;return {'ended':True}
def attack_roll(a,t,range_ft,attack_bonus,expr,kind,rng,ranged=False,adv=False,dis=False,cover=0,visible=True,seen=True,sneak_dice=0,sneak_ally=False):
 require(cover in (0,2,5),'Cover must be 0, 2 or 5; total cover not targetable');flag(visible);flag(seen)
 ac=t['ac']+cover+t.get('advanced_mods',{}).get('ac',0);ca,ct=cond(a),cond(t)
 if t.get('guided'):
  adv=True;t['timed_effects']=[e for e in t['timed_effects'] if e['kind']!='guided'];t['guided']=False
 adv=adv or not seen or bool(ct&{'blinded','restrained','paralyzed','petrified','stunned','unconscious'}) or ('prone' in ct and range_ft<=5)
 dis=dis or not visible or bool(ca&{'blinded','poisoned','prone','restrained'}) or ('prone' in ct and range_ft>5) or (t['dodge'] and speed(t)>0 and not incapacitated(t) and seen)
 from advanced import roll_bonus,attack_mods
 extra_adv,extra_dis=attack_mods(a,t);adv=adv or extra_adv;dis=dis or extra_dis
 r=d20(rng,attack_bonus-2*a['exhaustion']+roll_bonus(a,rng),adv,dis);hit=r['natural']==20 or (r['natural']!=1 and r['total']>=ac)
 crit=hit and (r['natural']==20 or (range_ft<=5 and bool(ct&{'paralyzed','unconscious'})))
 result=dict(r,hit=hit,critical=crit,ac=ac,page=7)
 if hit:
  dr=dice(rng,expr,crit);result['damage_roll']=dr;total=dr['total']
  if sneak_dice and (r['mode']=='advantage' or (r['mode']!='disadvantage' and sneak_ally)):
   extra=dice(rng,f'{sneak_dice}d6',crit);result['sneak_dice']=extra;total+=extra['total']
  result['effect']=damage(t,max(0,total),kind,rng,crit)
 return result

def perform(state,command,rng):
 """Atomic at API boundary: copy state, then apply; exceptions leave input unchanged."""
 s=copy.deepcopy(state);q=copy.deepcopy(command);op=q.pop('op');result=_perform(s,op,q,rng);return s,result

def _perform(s,op,q,rng):
 from advanced import before,after,sync
 sync(s);repeat=before(s,op,q,rng);result=_perform_inner(s,op,q,rng);return after(s,op,result,repeat)

def _perform_inner(s,op,q,rng):
 from advanced import OPS as ADV_OPS,dispatch as adv_dispatch,ADVANCED_SPELLS,cast as adv_cast,clear_concentration
 from martial import OPS as MARTIAL_OPS,dispatch as martial_dispatch
 from adventure import OPS as SCENE_OPS,dispatch as scene_dispatch
 from party import OPS as PARTY_OPS,dispatch as party_dispatch
 from session import OPS as SESSION_OPS,dispatch as session_dispatch
 if op in SESSION_OPS:return session_dispatch(s,op,q,rng)
 from equipment import OPS as GEAR_OPS,dispatch as gear_dispatch
 if op in GEAR_OPS:return gear_dispatch(s,op,q,rng)
 from class_v07 import OPS as CLASS07_OPS,dispatch as class07_dispatch
 if op in CLASS07_OPS:return class07_dispatch(s,op,q,rng)
 from weapon_combo import OPS as COMBO_OPS,dispatch as combo_dispatch
 if op in COMBO_OPS:return combo_dispatch(s,op,q,rng)
 from encounter_tools import OPS as ENCOUNTER_OPS,dispatch as encounter_dispatch
 if op in ENCOUNTER_OPS:return encounter_dispatch(s,op,q,rng)
 if op in SCENE_OPS:return scene_dispatch(s,op,q,rng)
 if op in PARTY_OPS:return party_dispatch(s,op,q,rng)
 if op in MARTIAL_OPS:return martial_dispatch(s,op,q,rng)
 if op in ADV_OPS:return adv_dispatch(s,op,q,rng)
 if op=='cast' and q.get('spell') in ADVANCED_SPELLS:return adv_cast(s,q,rng)
 from spell_v07 import cast as cast_v07
 from spell_registry import V07_SPELLS
 if op=='cast' and q.get('spell') in V07_SPELLS:return cast_v07(s,q,rng)
 if op=='concentrate' and 'advanced_effects' in s:clear_concentration(s,q['id'])
 from extensions import EXTRA_SPELLS,dispatch,expire,end_effects
 from story import OPS,dispatch as story_dispatch
 from builds import OPS as BUILD_OPS,dispatch as build_dispatch
 from class_features import OPS as CLASS_OPS,dispatch as class_dispatch,recharge
 if op in CLASS_OPS:return class_dispatch(s,op,q,rng)
 if op=='cast' and actor(s,q['id'])['budget'].get('surge_restricted') and SPELLS.get(q.get('spell'),{}).get('action')=='action':raise RuleError('Action Surge cannot be used for Magic action')
 if op in OPS:return story_dispatch(s,op,q,rng)
 if op in BUILD_OPS:return build_dispatch(s,op,q,rng)
 SPELLS.update(EXTRA_SPELLS)
 if op in ('configure_attacks','attack_sequence','npc_turn','tactical_attack','tactical_cast'):return dispatch(s,op,q,rng)
 if op=='cast' and q.get('spell') in EXTRA_SPELLS:
  from extensions import cast
  return cast(s,q,rng)
 if op=='create':return create(s,**q)
 if op=='terrain':
  require(not s['active'],'Edit terrain outside combat');walls=[pos(s,p) for p in q.get('walls',[])];require(all(a['pos'] not in walls for a in s['actors'].values()),'Wall on actor');s['walls']=walls;s['difficult']=[pos(s,p) for p in q.get('difficult',[])];return {'walls':len(walls),'difficult':len(s['difficult'])}
 if op=='start':return start(s,rng,q.get('initiatives'),q.get('tie_order'))
 if op=='end':
  require(s['active'],'No active combat');
  if 'bardic_combat_ticks' in s:s['bardic_combat_ticks']+=s['round']
  s['active']=False;end_effects(s);return {'ended':True}
 if op=='next':
  require(s['active'],'Combat not active');old=s['order'][s['turn']]
  expire(s,old,'end')
  for x in s['actors'].values():
   for e in x.get('timed_effects',[]):
    if e['expires_actor']==old and e['when']=='end_next':e['when']='end'
  result=advance(s,rng)
  if s['active']:
   now=s['order'][s['turn']];expire(s,now,'start');actor(s,now)['budget']['movement']=speed(actor(s,now))
  return result
 if op=='note':
  text=q['text'];require(isinstance(text,str) and 0<len(text)<=20000,'Note must be 1–20000 characters');s['notes'].append({'text':text,'round':s['round'],'minute':s['minutes']});return {'note_index':len(s['notes'])-1}
 if op=='clock':
  require(not s['active'],'Use clock outside combat');s['minutes']+=integer(q['minutes'],0,10**7);return {'minutes':s['minutes']}

 a=actor(s,q['id']);target=lambda:actor(s,q['target'])
 if op=='check':
  require('frightened' not in cond(a) or q.get('gm_conditions_resolved') is True,'GM must adjudicate fear source visibility');ability=q['ability'];require(ability in ABILITIES,'Invalid ability');dc=integer(q['dc'],0,100);pr=integer(q.get('proficiency',0),0,2);from advanced import check_bonus; r=d20(rng,bonus(a,ability,pr)+integer(q.get('extra',0),-30,30)+check_bonus(a,q.get('skill'),ability,rng),q.get('adv',False),q.get('dis',False) or bool(cond(a)&{'poisoned'}));return dict(r,dc=dc,success=r['total']>=dc,page=6)
 if op=='save':return save_roll(a,q['ability'],q['dc'],rng,q.get('adv',False),q.get('dis',False),integer(q.get('extra',0),-30,30))
 if op=='damage':return damage(a,q['amount'],q['type'],rng,q.get('critical',False))
 if op=='heal':return heal(a,q['amount'])
 if op=='temp':require(not a['dead'],'Dead actor');n=integer(q['amount'],0,100000);a['temp']=n if q.get('replace',False) else max(n,a['temp']);return {'temp':a['temp']}
 if op=='exhaustion':
  require(not a['dead'],'Dead actor');a['exhaustion']=integer(q['level'],0,6)
  if a['exhaustion']==6:kill(a)
  return {'exhaustion':a['exhaustion'],'dead':a['dead'],'page':181}
 if op=='inventory':
  name=q['name'];require(isinstance(name,str) and bool(name.strip()) and len(name)<=200,'Invalid item name');n=a['inventory'].get(name,0)+integer(q['delta'],-10000,10000);require(n>=0,'Insufficient inventory');
  if 'gear' in a:
   from equipment import protect
   protect(a,name,n)
  a['inventory'][name]=n
  if n==0:del a['inventory'][name]
  return {'name':name,'quantity':n,'note':'Inventory ledger only; item mechanics not inferred'}
 if op=='gold':
  n=a['gp']+integer(q['delta'],-10**8,10**8);require(n>=0,'Insufficient gold');a['gp']=n;return {'gp':n}
 if op=='condition':
  c=q['condition'];require(c in CONDITIONS,'Unknown condition');require(not (c=='unconscious' and a['hp']==0 and not q.get('apply',True)),'Cannot remove zero-HP unconsciousness without healing');add_condition(a,c) if q.get('apply',True) else remove_condition(a,c);return {'conditions':a['conditions']}
 if op=='stabilize':
  require(a['pc'] and a['hp']==0 and not a['dead'],'Only living zero-HP character');require(q.get('gm_confirmed') is True,'GM must confirm first aid or effect');a.update(stable=True,death_success=0,death_fail=0);return {'stable':True,'page':18}
 if op=='concentrate':require(not incapacitated(a),'Cannot concentrate');a['concentration']=q.get('effect');return {'concentration':a['concentration']}
 if op=='xp':a['xp']+=integer(q['amount'],0,10**8);return {'xp':a['xp'],'eligible_level':xp_level(a['xp']),'actual_level':a['level'],'note':'Level-up requires GM build update; not automatic'}
 if op=='short_rest':
  require(not s['active'] and not a['dead'] and a['hp']>0,'Rest requires living conscious actor outside combat');n=integer(q.get('dice',0),0,a['hit_dice']);rolls=[rng.randint(1,a['hit_die']) for _ in range(n)];a['hit_dice']-=n;result=dict(heal(a,sum(max(1,x+mod(a['scores']['con'])) for x in rolls)),rolls=rolls,hit_dice=a['hit_dice'],note='GM confirms elapsed hour; other recharge features manual');resources=recharge(a,'short');
  if 'advanced_class' in a:
   from class_v07 import recharge as recharge07
   result['advanced_class']=recharge07(a,'short',q.get('sorcerous_restoration',False))
  return dict(result,class_resources=resources) if resources is not None else result
 if op=='long_rest':
  require(not s['active'] and not a['dead'] and a['hp']>0,'Rest requires positive HP outside combat');now=integer(q['completed_at_minute'],0,10**9);require(now>=480 and (a['last_long_rest'] is None or now-a['last_long_rest']>=1440),'Long-rest spacing requires 16h wait plus 8h rest');a.update(hp=a['max_hp'],temp=0,hit_dice=a['level'] if a['pc'] else 0,slots=a['slot_max'].copy(),exhaustion=max(0,a['exhaustion']-1),last_long_rest=now);result={'hp':a['hp'],'slots':a['slots'],'page':185,'note':'GM confirms uninterrupted rest, other recharge/reduced stats manual'};resources=recharge(a,'long');
  if 'advanced_class' in a:
   from class_v07 import recharge as recharge07
   result['advanced_class']=recharge07(a,'long')
  return dict(result,class_resources=resources) if resources is not None else result
 if op=='opportunity':
  require(s['active'] and not incapacitated(a) and not a.get('oa_blocked',False),'Reaction unavailable');t=target();require(q.get('gm_trigger') is True and q.get('clear_path') is True,'GM must confirm opportunity trigger and clear path');require(not t['dead'] and t is not a,'Invalid target');w=a['attacks'].get(q['weapon']);require(w is not None and not w['ranged'],'Melee attack required');d=distance(a['pos'],t['pos']);require(d<=w['range'],'Out of reach');spend(a,'reaction');return attack_roll(a,t,d,w['bonus'],w['damage'],w['type'],rng,False,q.get('adv',False),q.get('dis',False),q.get('cover',0),q.get('visible',True),q.get('seen',True))
 a=turn_actor(s,q['id']);b=a['budget'];b['movement']=max(0,speed(a)*(1+b['dashes'])-b['movement_spent'])
 if op in ('dash','disengage','dodge'):
  spend(a,'action')
  if op=='dash':b['dashes']+=1;b['movement']+=speed(a)
  if op=='disengage':a['disengage']=True
  if op=='dodge':a['dodge']=True
  return {'action':op,'budget':b.copy()}
 if op=='stand':
  require('prone' in cond(a) and speed(a)>0,'Cannot stand');cost=speed(a)//2;require(b['movement']>=cost,'Insufficient movement');b['movement']-=cost;b['movement_spent']+=cost;remove_condition(a,'prone');return {'cost':cost}
 if op=='move':
  require(speed(a)>0,'Speed is zero');require(not cond(a)&{'frightened'} or q.get('gm_fear_movement_ok') is True,'GM must confirm movement relative to fear source');path=q['path'];require(isinstance(path,list) and 0<len(path)<=100,'Provide 1–100 adjacent squares');p=a['pos'];cost=0;provoked=set()
  for step in path:
   n=pos(s,step);require(distance(p,n)==5,'Steps must be adjacent');require(n not in s['walls'],'Wall blocks movement');require(not any(x['pos']==n and not x['dead'] and x is not a for x in s['actors'].values()),'Occupied square (GM handles passing through creatures)')
   if n[0]!=p[0] and n[1]!=p[1]:require([p[0],n[1]] not in s['walls'] and [n[0],p[1]] not in s['walls'],'Cannot cut wall corners')
   for x in s['actors'].values():
    if x['team']!=a['team'] and not incapacitated(x) and x['budget'].get('reaction') and not x.get('oa_blocked',False) and distance(p,x['pos'])<=5<distance(n,x['pos']) and not a['disengage']:provoked.add(x['id'])
   cost+=5*(1+int(n in s['difficult'])+int('prone' in cond(a)));p=n
  require(cost<=b['movement'],'Insufficient movement');require(not provoked or q.get('gm_resolved_reactions',False),'Possible opportunity attacks: '+','.join(sorted(provoked))+'; GM resolve/decline before moving')
  b['movement']-=cost;b['movement_spent']+=cost;a['pos']=p;return {'position':p,'cost':cost,'remaining':b['movement'],'possible_reactions':sorted(provoked),'page':13}
 if op=='attack':
  require(not cond(a)&{'frightened','grappled','charmed','invisible'} or q.get('gm_conditions_resolved') is True,'GM must adjudicate context-dependent conditions and modifiers');t=target();require(t is not a and not t['dead'],'Invalid target');require(q.get('clear_path') is True,'GM must confirm clear path/no total cover');w=a['attacks'].get(q['weapon']);require(w is not None,'Unknown attack profile');d=distance(a['pos'],t['pos']);require(d<=w['long_range'],'Out of range');spend(a,'action')
  adjacent=any(x['team']!=a['team'] and not incapacitated(x) and distance(a['pos'],x['pos'])<=5 for x in s['actors'].values())
  return attack_roll(a,t,d,w['bonus'],w['damage'],w['type'],rng,w['ranged'],q.get('adv',False),q.get('dis',False) or d>w['range'] or (w['ranged'] and adjacent),q.get('cover',0),q.get('visible',True),q.get('seen',True))
 if op=='cast':
  require(not cond(a)&{'frightened','grappled','charmed','invisible'} or q.get('gm_conditions_resolved') is True,'GM must adjudicate context-dependent conditions and modifiers');name=q['spell'];require(name in a['spells'] and name in SPELLS,'Spell not in executable loadout');spec=SPELLS[name];t=target();require(not t['dead'],'Target dead');d=distance(a['pos'],t['pos']);require(d<=spec['range'],'Out of range');require(q.get('clear_path') is True and q.get('components_ok') is True,'GM must confirm clear path and components');require(name not in ('Sacred Flame','Healing Word') or q.get('visible',True),'Target must be visible');spend(a,spec['action']);level=integer(q.get('slot',spec['level']),0,9)
  if spec['level']:
   require(level>=spec['level'] and a['slots'].get(str(level),0)>0 and not b['slot_used'],'No usable slot (one slot per turn)');a['slots'][str(level)]-=1;b['slot_used']=True
  else:require(level==0,'Cantrips do not consume slots')
  m=mod(a['scores'][a['spell_ability']]);n=1+sum(a['level']>=x for x in (5,11,17));r={'spell':name,'page':spec['page'],'slot':level}
  if name in ('Healing Word','Cure Wounds'):
   dr=dice(rng,f'{2*level}d{4 if name=="Healing Word" else 8}{m:+d}');r.update(roll=dr,effect=heal(t,max(0,dr['total'])))
  elif name=='Fire Bolt':
   adjacent=any(x['team']!=a['team'] and not incapacitated(x) and distance(a['pos'],x['pos'])<=5 for x in s['actors'].values());r['attack']=attack_roll(a,t,d,m+a['pb'],f'{n}d10','fire',rng,True,q.get('adv',False),q.get('dis',False) or adjacent,q.get('cover',0),q.get('visible',True),q.get('seen',True))
  else:
   sr=save_roll(t,'dex',8+m+a['pb'],rng,q.get('target_adv',False),q.get('target_dis',False));r['save']=sr
   if not sr['success']:r['effect']=damage(t,dice(rng,f'{n}d8')['total'],'radiant',rng)
  return r
 raise RuleError('Unsupported command: '+op)

# Register expanded loadouts for direct callers as well as journal commands.
from spell_registry import EXTRA_SPELLS,ADVANCED_SPELLS
SPELLS.update(EXTRA_SPELLS)
SPELLS.update(ADVANCED_SPELLS)

from spell_registry import V07_SPELLS
SPELLS.update(V07_SPELLS)
