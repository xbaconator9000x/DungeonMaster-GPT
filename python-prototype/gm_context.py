"""Bounded context projections for human or future GPT GM integration.
The localhost console remains GM-only; party projection is NOT an access control boundary.
No LLM calls, no remote APIs, no hidden information sent by this module.
"""
import argparse,json
from campaign import get
from adventure import scene_view
from mechanics import cond,speed

def project(s,role='party'):
    if role not in ('party','gm'):raise ValueError('Role must be party or gm')
    gm=role=='gm';w=s.get('world',{});pc={id:a for id,a in s['actors'].items() if a['pc']};party=[];enemies=[]
    for id,a in sorted(s['actors'].items()):
        if a['pc'] or gm:
            party.append({'id':id,'name':a['name'],'team':a['team'],'level':a['level'],'hp':a['hp'],'max_hp':a['max_hp'],'temporary_hp':a['temp'],'ac':a['ac']+a.get('advanced_mods',{}).get('ac',0),'conditions':sorted(cond(a)),'position':a['pos'],'speed':speed(a),'budget':a['budget'],'slots':a['slots'],'inventory':a['inventory'],'gp':a['gp'],'xp':a['xp'],'concentration':a['concentration'],'attacks':a['attacks'],'spells':a['spells'],'class_resources':a.get('class_engine',{}).get('remaining',{}),'controller':a.get('control_mode','manual' if a['pc'] else 'opponent')})
            if 'advanced_class' in a:party[-1]['advanced_class']=a['advanced_class']
            if 'gear' in a:party[-1].update(gear=a['gear'],coin_remainder_cp=a.get('coin_remainder_cp',0))
            if 'bardic_inspiration' in a:party[-1]['bardic_inspiration']=a['bardic_inspiration']
        else:
            # Invisibility and hidden foes require explicit GM handling. Do not reveal them to party.
            if 'invisible' not in cond(a) and (a.get('controller_hidden') is not True):
                enemies.append({'id':id,'name':a['name'],'position':a['pos'],'status':'defeated' if a['dead'] else 'down' if a['hp']==0 else 'injured' if a['hp']<a['max_hp'] else 'standing','conditions':sorted(cond(a))})
    location=w.get('locations',{}).get(w.get('current_location'))
    out={'role':role,'minutes':s['minutes'],'encounter':{'active':s['active'],'round':s['round'],'current':s['order'][s['turn']] if s['active'] else None},'actors':party,'observed_opponents':enemies,'location':location,'quests':[{'id':id,'title':q['title'],'status':q['status'],'objectives':q['objectives']} for id,q in w.get('quests',{}).items()],'facts':[x for x in w.get('facts',[]) if gm or x['visibility']=='party'][-50:],'scene':scene_view(s,gm),'notes':s['notes'][-20:] if gm else []}
    if gm:
        out['npcs']=w.get('npcs',{});out['terrain']={'width':s['width'],'height':s['height'],'walls':s['walls'],'difficult':s['difficult']};out['active_effects']=s.get('advanced_effects',[])
    else:
        out['encounter']['current']=out['encounter']['current'] if out['encounter']['current'] in pc or any(e['id']==out['encounter']['current'] for e in enemies) else None
        out['location']=({'name':location['name']} if location else None)
    if 'narrative' in s:
        from session import public_view
        out['narrative']=public_view(s,gm)
    return out

def main():
    p=argparse.ArgumentParser();p.add_argument('db');p.add_argument('--role',choices=['gm','party'],default='party');a=p.parse_args();g=get(a.db);print(json.dumps({'revision':g['revision'],'context':project(g['state'],a.role)},ensure_ascii=False,indent=2))
if __name__=='__main__':main()
