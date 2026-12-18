"""Journalled narrative and bounded automation. Original campaign conventions.
Dialogue is authored or model-proposed, never inferred to be an official rule.
"""
import mechanics as m
from story import text,slug,world
from tactical import clear_line
OPS={'persona_set','dialogue','memory_add','memory_reveal','social_check','auto_run','reaction_move','session_close'}

def narrative(s):
    return s.setdefault('narrative',{'personas':{},'memories':{},'dialogue':[],'summaries':[]})

def speaker(s,key):
    if key in s['actors']:return s['actors'][key]['name']
    m.require(key in s.get('world',{}).get('npcs',{}),'Unknown speaker');return s['world']['npcs'][key]['name']

def perspective(s,key,gm=False):
    n=s.get('narrative',{});speaker(s,key);p=n.get('personas',{}).get(key)
    return {'id':key,'name':speaker(s,key),'persona':p if gm else ({'voice':p['voice'],'traits':p['traits']} if p else None),'memories':[v for v in n.get('memories',{}).values() if gm or v['visibility']=='party' or (v['visibility']=='private' and key in v['knowers'])],'dialogue':[v for v in n.get('dialogue',[]) if gm or v['visibility']=='party' or (v['visibility']=='private' and key in v['participants'])][-30:]}

def public_view(s,gm=False):
    n=s.get('narrative',{});return {'personas':n.get('personas',{}) if gm else {k:{'voice':v['voice'],'traits':v['traits']} for k,v in n.get('personas',{}).items()},'memories':[v for v in n.get('memories',{}).values() if gm or v['visibility']=='party'][-50:],'dialogue':[v for v in n.get('dialogue',[]) if gm or v['visibility']=='party'][-40:],'summaries':[v for v in n.get('summaries',[]) if gm or v['visibility']=='party'][-10:]}

def auto_run(s,q,rng):
    m.require(s['active'],'No active encounter');m.require(q.get('gm_visibility_cover_confirmed') is True,'GM must approve visibility and cover');limit=m.integer(q.get('limit',12),1,30);steps=[];reason='limit'
    for _ in range(limit):
        if not s['active']:reason='encounter_inactive';break
        if len({a['team'] for a in s['actors'].values() if not a['dead'] and a['hp']>0})<2:reason='encounter_outcome_review';break
        id=s['order'][s['turn']];a=m.actor(s,id);mode=a.get('control_mode','manual' if a['pc'] else 'opponent')
        if mode not in ('companion','opponent'):reason='manual_turn';break
        r=m._perform(s,'automated_turn',{'id':id,'gm_confirmed':True,'gm_visibility_cover_confirmed':True,'gm_components_confirmed':q.get('gm_components_confirmed') is True},rng);steps.append({'actor':id,'result':r})
        if r.get('blocked'):reason='gm_review';break
    return {'steps':steps,'reason':reason,'current':s['order'][s['turn']] if s['active'] else None,'round':s['round']}

def reaction_move(s,q,rng):
    """Explicit 5-ft reaction policies; attack immediately before the provoking step.
    No automatic reach weapons, special reactions, forced movement or unseen targets.
    """
    a=m.turn_actor(s,q['id']);path=q['path'];m.require(isinstance(path,list) and 1<=len(path)<=100,'Provide 1–100 squares');policies=q.get('reactions',{});m.require(isinstance(policies,dict),'Reaction mapping required');m.require(all(k in s['actors'] and k!=a['id'] for k in policies),'Unknown reactor')
    # Preflight movement on a copy (does not roll). Ensures bad routes cannot be partially accepted.
    import copy
    m._perform(copy.deepcopy(s),'move',{'id':a['id'],'path':path,'gm_resolved_reactions':True,'gm_fear_movement_ok':q.get('gm_fear_movement_ok')},rng)
    events=[];moved=[]
    for n in path:
        if m.incapacitated(a) or m.speed(a)==0:break
        reactors=sorted((x for x in s['actors'].values() if x['team']!=a['team'] and not m.incapacitated(x) and x['budget'].get('reaction') and not x.get('oa_blocked',False) and m.distance(a['pos'],x['pos'])<=5<m.distance(n,x['pos']) and not a['disengage']),key=lambda x:x['id'])
        for x in reactors:
            m.require(x['id'] in policies,'Missing reaction decision: '+x['id']);wname=policies[x['id']]
            if wname is None:events.append({'actor':x['id'],'declined':True});continue
            w=x['attacks'].get(wname);m.require(w and not w['ranged'] and w['range']==5,'Only approved 5-ft melee attacks supported');m.require(clear_line(s,x['pos'],a['pos']) and not (m.cond(x)&{'blinded','frightened','charmed','grappled','invisible'}) and 'invisible' not in m.cond(a),'Contextual reaction requires GM adjudication');m.spend(x,'reaction');r=m.attack_roll(x,a,5,w['bonus'],w['damage'],w['type'],rng);events.append({'actor':x['id'],'weapon':wname,'attack':r});
            if m.incapacitated(a):break
        if m.incapacitated(a):break
        m._perform(s,'move',{'id':a['id'],'path':[n],'gm_resolved_reactions':True,'gm_fear_movement_ok':q.get('gm_fear_movement_ok')},rng);moved.append(n)
    return {'position':a['pos'],'path':moved,'reactions':events,'stopped':len(moved)!=len(path)}

def dispatch(s,op,q,rng):
    m.require(q.get('gm_confirmed') is True,'GM confirmation required')
    if op=='auto_run':return auto_run(s,q,rng)
    if op=='reaction_move':return reaction_move(s,q,rng)
    n=narrative(s)
    if op=='persona_set':
        id=slug(q['id']);speaker(s,id);traits=q['traits'];m.require(isinstance(traits,list) and 1<=len(traits)<=8,'Supply 1–8 traits');n['personas'][id]={'voice':text(q['voice'],500),'traits':[text(t,200) for t in traits],'goal':text(q['goal'],1000),'fear':text(q.get('fear','Unspecified'),500),'boundary':text(q.get('boundary','Unspecified'),500)};return {'persona':id}
    if op=='memory_add':
        key=slug(q['key']);m.require(key not in n['memories'],'Duplicate memory');ids=q['knowers'];m.require(isinstance(ids,list) and 1<=len(ids)<=50 and len(set(ids))==len(ids),'Invalid knowers');[speaker(s,k) for k in ids];vis=q.get('visibility','private');m.require(vis in ('private','party','gm'),'Invalid visibility');n['memories'][key]={'id':key,'text':text(q['text']),'knowers':ids,'visibility':vis,'minute':s['minutes']};return {'memory':key}
    if op=='memory_reveal':
        key=slug(q['key']);m.require(key in n['memories'],'Unknown memory');v=n['memories'][key];by=q['by'];m.require(by in v['knowers'],'Speaker does not know memory');m.require(v['visibility']!='gm','GM-only memory cannot be revealed by speaker');ids=q.get('to',[]);m.require(isinstance(ids,list) and len(ids)<=50,'Invalid recipients');[speaker(s,k) for k in ids];v['knowers']=sorted(set(v['knowers'])|set(ids));
        if q.get('party') is True:v['visibility']='party'
        return {'memory':key,'visibility':v['visibility'],'knowers':v['knowers']}
    if op=='dialogue':
        id=slug(q['id']);name=speaker(s,id);ids=q.get('participants',[]);m.require(isinstance(ids,list) and len(ids)<=50,'Invalid participants');[speaker(s,k) for k in ids];vis=q.get('visibility','party');m.require(vis in ('party','private','gm'),'Invalid visibility');v={'speaker':id,'name':name,'text':text(q['text'],4000),'participants':sorted(set(ids)|{id}),'visibility':vis,'minute':s['minutes']};n['dialogue'].append(v);return {'dialogue_index':len(n['dialogue'])-1}
    if op=='social_check':
        m.require(not s['active'],'Use explicit combat actions in encounters');a=m.actor(s,q['id']);m.require(not m.incapacitated(a),'Actor cannot act');npc=slug(q['npc']);m.require(npc in world(s)['npcs'],'Unknown NPC');skill=q['skill'];from advanced import SKILLS
        m.require(skill in ('persuasion','deception','intimidation','performance','animal handling','insight'),'Unsupported social skill');ability=SKILLS[skill];r=m._perform(s,'check',{'id':a['id'],'ability':ability,'skill':skill,'dc':q['dc'],'proficiency':q.get('proficiency',0),'adv':q.get('adv',False),'dis':q.get('dis',False),'gm_conditions_resolved':q.get('gm_conditions_resolved')},rng);delta=m.integer(q.get('success_delta',0) if r['success'] else q.get('failure_delta',0),-20,20);rel=m._perform(s,'relationship',{'key':npc,'delta':delta,'reason':text(q['reason'],1000)},rng);return {'check':r,'relationship':rel,'note':'GM-selected DC and relationship outcome; no automatic mind control'}
    if op=='session_close':
        vis=q.get('visibility','party');m.require(vis in ('party','gm'),'Invalid visibility');n['summaries'].append({'session':world(s)['session'],'text':text(q['text'],12000),'visibility':vis,'minute':s['minutes']});return {'summary':len(n['summaries'])-1}
    raise m.RuleError('Unknown narrative operation')
