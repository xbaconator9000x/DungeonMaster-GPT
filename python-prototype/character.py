"""Partial SRD level-1 character draft, not a complete legal-build validator."""
import argparse,json
from pathlib import Path
from mechanics import ABILITIES,mod,require,integer
from srd_tables import armor_ac,weapon_profile
ROOT=Path(__file__).resolve().parent
TABLE=json.loads((ROOT/'srd_tables.json').read_text())
COST={8:0,9:1,10:2,11:3,12:4,13:5,14:7,15:9}
def draft(class_name,species,background,scores,increases,method='standard',size=None,armor=None,shield=False,weapons=(),gm_weapon_proficient=(),gm_armor_training=False,gm_shield_training=False):
 require(class_name in TABLE['classes'] and species in TABLE['species'] and background in TABLE['backgrounds'],'Use an indexed SRD option');require(set(scores)==set(ABILITIES),'Six scores required');[integer(v,3,18) for v in scores.values()];require(method in ('standard','point_buy','gm_rolled'),'Unknown generation method')
 if method=='standard':require(sorted(scores.values())==[8,10,12,13,14,15],'Invalid standard array')
 if method=='point_buy':require(all(v in COST for v in scores.values()) and sum(COST[v] for v in scores.values())<=27,'Point buy exceeds 27 or score outside 8–15')
 bg=TABLE['backgrounds'][background];cl=TABLE['classes'][class_name];sp=TABLE['species'][species];require(set(increases)<=set(bg['ability_options']) and all(type(x) is int for x in increases.values()) and sorted(increases.values()) in ([1,2],[1,1,1]),'Invalid background increases');scores={k:v+increases.get(k,0) for k,v in scores.items()};require(max(scores.values())<=20,'Ability above 20');size=size or (sp['sizes'][0] if len(sp['sizes'])==1 else None);require(size in sp['sizes'],'Select a valid size')
 require(armor is None or (armor in TABLE['armor'] and TABLE['armor'][armor]['category']!='Shield'),'Invalid armor');require(armor is None or gm_armor_training is True,'GM must confirm armor training');require(not shield or gm_shield_training is True,'GM must confirm shield training')
 hp=cl['hit_die']+mod(scores['con'])+int(species=='Dwarf');speed=sp['speed'];
 if armor and TABLE['armor'][armor]['strength_min'] and scores['str']<TABLE['armor'][armor]['strength_min']:speed=max(0,speed-10)
 profiles={w:weapon_profile(TABLE,w,scores,2 if w in gm_weapon_proficient else 0) for w in weapons}
 return {'status':'partial_draft_requires_gm_completion','source':'SRD5.2.1','class':class_name,'species':species,'background':background,'size':size,'scores':scores,'level':1,'proficiency':2,'hp':hp,'hit_die':cl['hit_die'],'ac':armor_ac(TABLE,armor,mod(scores['dex']),shield),'speed':speed,'save_proficiencies':cl['save_proficiencies'],'background_skills':bg['skills'],'background_tool':bg['tool'],'origin_feat':bg['feat'],'attacks':profiles,'unresolved_choices':['class skill and equipment choices','species traits and lineage (except Dwarf HP)','class features and alternate AC formulas','feat effects','spell selections and spell slots','weapon properties/masteries and ammunition'],'citations':[21,22,cl['page'],sp['page'],bg['page'],91,92]}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('json',type=Path);a=p.parse_args();print(json.dumps(draft(**json.loads(a.json.read_text())),indent=2))
