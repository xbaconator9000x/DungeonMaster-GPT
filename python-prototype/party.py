"""Companion control and NPC combat planner v2. Opt-in only, no model inference.
GM confirms visibility, cover, and party control. Original v0.5 planner retained.
"""
import mechanics as m
from tactical import plan,clear_line
OPS={'control_mode','automated_turn'}

def dispatch(s,op,q,rng):
    a=m.actor(s,q['id']);m.require(q.get('gm_confirmed') is True,'GM approval required')
    if op=='control_mode':
        mode=q['mode'];m.require(mode in ('manual','companion','opponent') and (a['pc'] or mode!='companion') and (not a['pc'] or mode!='opponent'),'Invalid controller for actor');a['control_mode']=mode;return {'id':a['id'],'mode':mode}
    m.require(s['active'] and s['order'][s['turn']]==a['id'],'Not current actor');m.require(a.get('control_mode') in ('companion','opponent') or not a['pc'] and a.get('control_mode')!='manual','Actor not approved for automation');m.require(q.get('gm_visibility_cover_confirmed') is True,'GM must approve visibility and cover');results=[]
    p=plan(s,a['id'])
    if p['reason'].startswith('GM must'):return {'plan':p,'steps':[],'next':None,'blocked':p['reason']}
    if not m.incapacitated(a):
        # Conservative support policy: reserve a healing slot for standing allies below 1/3 HP or unconscious allies.
        b=a['budget'];friends=sorted((t for t in s['actors'].values() if t['team']==a['team'] and not t['dead'] and t['hp']*3<t['max_hp'] and m.distance(a['pos'],t['pos'])<=60 and clear_line(s,a['pos'],t['pos']) and 'invisible' not in m.cond(t)),key=lambda t:(t['hp']/t['max_hp'],t['id']))
        if a.get('control_mode')=='companion' and q.get('gm_components_confirmed') is True and friends and b['bonus'] and not b['slot_used'] and 'Healing Word' in a['spells']:
            slots=sorted(int(k) for k,v in a['slots'].items() if v>0)
            if slots:
                c={'id':a['id'],'spell':'Healing Word','target':friends[0]['id'],'slot':slots[0],'components_ok':True,'clear_path':True,'visible':True};results.append({'command':dict(c,op='cast'),'result':m._perform(s,'cast',c,rng)})
        p=plan(s,a['id'])
        for command in p['commands']:
            k=command['op'];payload={x:y for x,y in command.items() if x!='op'}
            if k!='attack':results.append({'command':command,'result':m._perform(s,k,payload,rng)});continue
            # Separate approved strikes; reselect a legal target after each hit without teleporting or additional movement.
            count=a.get('attacks_per_action',1)
            for i in range(count):
                candidates=[]
                for t in s['actors'].values():
                    if t['team']==a['team'] or t['dead'] or t['hp']==0 or 'invisible' in m.cond(t) or not clear_line(s,a['pos'],t['pos']):continue
                    for name,w in a['attacks'].items():
                        d=m.distance(a['pos'],t['pos']);
                        if d<=w['long_range']:candidates.append((d>w['range'],t['hp'],d,t['id'],name))
                if not candidates:break
                _,_,_,id,name=min(candidates);a['budget']['action']=True;c={'id':a['id'],'target':id,'weapon':name,'clear_path':True}
                res=m._perform(s,'attack',c,rng);results.append({'command':dict(c,op='attack'),'result':res})
                if m.incapacitated(a):break
    next_turn=m._perform(s,'next',{},rng) if q.get('advance',True) else None
    return {'plan':p,'steps':results,'next':next_turn,'note':'Deterministic simple tactical policy; no autonomous narration, full spell selection or tactical mastery'}
