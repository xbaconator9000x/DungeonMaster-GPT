"""GM-confirmed bridges from partial SRD data to combat actors.
Source data remains separate; incomplete automation is explicit.
"""
import json
from pathlib import Path
import mechanics as m
ROOT=Path(__file__).resolve().parent
OPS={'spawn_srd','create_draft','update_build'}

def dispatch(s,op,q,rng):
    m.require(not s['active'] and q.get('gm_confirmed') is True,'GM-confirmed build operations outside combat only')
    if op=='spawn_srd':
        d=json.loads((ROOT/'srd_monster_cards.json').read_text());name=q['monster'];m.require(name in d['cards'],'No parsed SRD header');c=d['cards'][name]
        m.require(not c.get('source_anomalies') or q.get('gm_anomaly_confirmed') is True,'GM must review source anomalies before spawn');m.require(q.get('gm_single_square') is True,'GM must approve single-square abstraction; size not simulated')
        # Explicitly approved profiles only; unparsed rider/trait effects remain manual.
        selected=q.get('simple_attacks',[]);m.require(isinstance(selected,list) and set(selected)<=set(c['simple_attack_candidates']),'Unknown simple attack candidate')
        attacks={n:c['simple_attack_candidates'][n] for n in selected};overrides=q.get('gm_attacks',{});m.require(not set(attacks)&set(overrides),'Duplicate attack profile');attacks.update(overrides)
        r=m.create(s,id=q['id'],name=q.get('name',name),team=q.get('team','opponents'),scores=c['scores'],hp=c['hp'],ac=c['ac'],position=q['position'],speed_ft=c['walking_speed'],pc=False,proficiency=c['pb'],attacks=attacks,resist=q.get('resist',[]),immune=q.get('immune',[]),vulnerable=q.get('vulnerable',[]))
        a=m.actor(s,q['id']);a['save_overrides']=c['save_bonuses'];a['initiative_override']=c['initiative_modifier'];a['origin']={'source':'SRD5.2.1','name':name,'page':c['page'],'cr':c['cr'],'xp':c['xp'],'size':c['size'],'partial':True};a['attacks_per_action']=m.integer(q.get('attacks_per_action',1),1,6)
        return dict(r,origin=a['origin'],note=c['coverage'])
    if op=='create_draft':
        from character import draft
        d=draft(**q['draft']);cl=d['class'];a_args={'id':q['id'],'name':q['name'],'team':q.get('team','party'),'scores':d['scores'],'hp':d['hp'],'ac':d['ac'],'position':q['position'],'speed_ft':d['speed'],'hit_die':d['hit_die'],'save_proficiencies':d['save_proficiencies'],'attacks':d['attacks'],'spell_ability':q.get('spell_ability'),'spells':q.get('spells',[]),'slots':q.get('slots',{})}
        r=m.create(s,**a_args);a=m.actor(s,q['id']);a['origin']={'source':'SRD5.2.1','class':cl,'species':d['species'],'background':d['background'],'partial':True,'citations':d['citations'],'unresolved_choices':d['unresolved_choices']}
        return dict(r,origin=a['origin'],draft=d)
    if op=='update_build':
        a=m.actor(s,q['id']);m.require(a['pc'] and not a['dead'],'Living PC required');changes=q['changes'];m.require(isinstance(changes,dict) and bool(changes) and set(changes)<={'scores','ac','speed_ft','attacks','spell_ability','spells','slots','save_proficiencies','attacks_per_action'},'Unsupported build update field')
        m.require(not a.get('advanced_class',{}).get('created_slots'),'Finish a Long Rest before editing build with temporary slots');m.require(not a.get('gear',{}).get('configured') or not set(changes)&{'scores','ac','speed_ft','attacks'},'Managed equipment: use gear commands; other build adjustments require separate GM review');temp=m.new_state(2,2);m.create(temp,id='draft',name='Validation',team='party',scores=changes.get('scores',a['scores']),hp=a['max_hp'],ac=changes.get('ac',a['ac']),position=[0,0],level=a['level'],speed_ft=changes.get('speed_ft',a['speed']),attacks=changes.get('attacks',a['attacks']),spell_ability=changes.get('spell_ability',a['spell_ability']),spells=changes.get('spells',a['spells']),slots=changes.get('slots',a['slot_max']),save_proficiencies=changes.get('save_proficiencies',a['save_proficiencies']),hit_die=a['hit_die'])
        v=temp['actors']['draft'];old_slots=a['slot_max'];old_remaining=a['slots'];a['slots']={k:max(0,n-(old_slots.get(k,0)-old_remaining.get(k,0))) for k,n in v['slot_max'].items()}
        for k in ('scores','ac','speed','attacks','spell_ability','spells','slot_max','save_proficiencies'):a[k]=v[k]
        if 'attacks_per_action' in changes:a['attacks_per_action']=m.integer(changes['attacks_per_action'],1,6)
        if 'advanced_class' in a:
            from class_v07 import sync as sync07
            sync07(a)
        return {'updated':sorted(changes),'slot_max':a['slot_max'],'slots':a['slots'],'note':'GM validates class feature prerequisites, HP effects and legality'}
    raise m.RuleError('Unknown build command')
