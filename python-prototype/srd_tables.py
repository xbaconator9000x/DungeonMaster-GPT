"""Extract selected SRD 5.2.1 tables from the existing page index.
CC-BY-4.0. Extraction/normalization changes; attribution in srd/ATTRIBUTION.txt.
These are partial records, not full class/species/feat definitions.
"""
import argparse,json,re,sqlite3
from pathlib import Path
from contextlib import closing
ROOT=Path(__file__).resolve().parent
AB={'Strength':'str','Dexterity':'dex','Constitution':'con','Intelligence':'int','Wisdom':'wis','Charisma':'cha'}
ATTR=(ROOT/'srd/ATTRIBUTION.txt').read_text().strip()
def clean(s):return ' '.join(s.replace('\u00ad','').replace('\u200b','').split())
def build():
 with closing(sqlite3.connect(ROOT/'srd/srd.sqlite3')) as c:
  pages={n:t for n,t in c.execute('select page,raw_text from pages')}
 d={'source':'SRD5.2.1','license':'CC-BY-4.0','attribution':ATTR,'changes':'Selected tables extracted into JSON, whitespace normalized, currency normalized to copper; partial records only.','classes':{},'species':{},'backgrounds':{},'weapons':{},'armor':{}}
 for p in (28,31,36,41,47,49,53,57,61,64,70,77):
  t=pages[p];m=re.search(r'Core (\w+) Traits\s+Primary Ability\s+(.*?)\s+Hit Point Die\s+D(\d+) per .*? level\s+Saving Throw\s+Proficiencies\s+(.*?)\s+Skill Proficiencies',t,re.S);assert m,p
  name,primary,die,saves=m.groups();d['classes'][name]={'primary':clean(primary),'hit_die':int(die),'save_proficiencies':[AB[x] for x in clean(saves).split(' and ')],'page':p,'coverage':'core traits only'}
 for p in (84,85,86):
  for m in re.finditer(r'^([A-Za-z]+)\nCreature Type:\s*(\w+)\nSize:\s*(.*?)\nSpeed:\s*(\d+) feet',pages[p],re.M|re.S):
   n,typ,size,speed=m.groups();d['species'][n]={'type':typ,'sizes':[x for x in ('Small','Medium') if x in size],'speed':int(speed),'page':p,'coverage':'base traits only; lineage and special traits not applied'}
 t=pages[83]
 for m in re.finditer(r'^(Acolyte|Criminal|Sage|Soldier)\nAbility Scores:\s*(.*?)\nFeat:\s*(.*?)\nSkill Proficiencies:\s*(.*?)\nTool Proficiency:\s*(.*?)\nEquipment:',t,re.M|re.S):
  n,ab,feat,skills,tool=m.groups();d['backgrounds'][n]={'ability_options':[AB[x] for x in clean(ab).split(', ')],'feat':clean(feat).split(' (see')[0],'skills':clean(skills).split(' and '),'tool':clean(tool),'page':83,'coverage':'ability options, feat name, skills, tool; equipment not parsed'}
 # The weapon table is column-sequential in the existing index. Identify records by damage + mastery + cost.
 lines=[x.strip() for x in pages[91].splitlines() if x.strip()];groups={'Simple Melee Weapons','Simple Ranged Weapons','Martial Melee Weapons','Martial Ranged Weapons'};mastery={'Cleave','Graze','Nick','Push','Sap','Slow','Topple','Vex'}
 i=next(i for i,x in enumerate(lines) if x in groups);group=None
 while i<len(lines):
  if lines[i] in groups:group=lines[i];i+=1;continue
  n=lines[i];damage=lines[i+1];assert re.fullmatch(r'(?:\d+d\d+|1) (Bludgeoning|Piercing|Slashing)',damage),(n,damage);i+=2;props=[]
  while i<len(lines) and lines[i] not in mastery:props.append(lines[i]);i+=1
  assert i+2<len(lines),n;ma,wt,cost=lines[i:i+3];i+=3;prop=clean(' '.join(props));rng=re.search(r'Range (\d+)/(\d+)',prop);cm=re.fullmatch(r'([\d,]+) (CP|SP|GP)',cost);assert cm,(n,cost)
  d['weapons'][n]={'category':group,'damage':damage.split()[0],'damage_type':damage.split()[1].lower(),'properties':prop,'mastery':ma,'weight':wt,'price_cp':int(cm[1].replace(',',''))*{'CP':1,'SP':10,'GP':100}[cm[2]],'range':list(map(int,rng.groups())) if rng else None,'reach':10 if 'Reach' in prop else 5,'page':91}
 # Armor records: table after second Armor heading, fixed six-column order.
 lines=[x.strip() for x in pages[92].splitlines() if x.strip()];i=next(i for i,x in enumerate(lines) if x.startswith('Light Armor ('));group=None
 while i<len(lines):
  if re.match(r'^(Light Armor|Medium Armor|Heavy Armor|Shield) \(',lines[i]):group=lines[i].split(' (')[0];i+=1;continue
  n,ac,st,stealth,wt,cost=lines[i:i+6];i+=6;cm=re.fullmatch(r'([\d,]+) (CP|SP|GP)',cost);assert cm,(n,cost)
  d['armor'][n]={'category':group,'base_ac':int(re.search(r'\d+',ac)[0]),'dex_modifier':'Dex modifier' in ac,'dex_cap':2 if 'max 2' in ac else None,'strength_min':int(st.split()[1]) if st.startswith('Str ') else None,'stealth_disadvantage':stealth=='Disadvantage','weight':wt,'price_cp':int(cm[1].replace(',',''))*{'CP':1,'SP':10,'GP':100}[cm[2]],'page':92}
 assert len(d['classes'])==12 and len(d['species'])==9 and len(d['backgrounds'])==4 and len(d['weapons'])==38 and len(d['armor'])==13,{k:len(v) for k,v in d.items() if isinstance(v,dict)}
 return d

def armor_ac(table,armor,dex_mod,shield=False):
 if armor is None:return 10+dex_mod+2*shield
 a=table['armor'][armor];assert a['category']!='Shield';return a['base_ac']+(min(dex_mod,a['dex_cap']) if a['dex_cap'] is not None else dex_mod if a['dex_modifier'] else 0)+2*shield

def weapon_profile(table,name,scores,proficiency=0,ability=None,mode='normal',two_hands=False):
 from mechanics import mod,require,integer
 w=table['weapons'][name];p=w['properties'];ranged='Ranged' in w['category'];thrown=mode=='thrown';require(mode in ('normal','thrown'),'Invalid mode');require(not thrown or 'Thrown' in p,'Weapon not throwable');require(w['damage']!='1','Fixed damage Blowgun not supported by dice engine');ab=ability or ('dex' if ranged and not thrown else 'str');require(ab in ('str','dex'),'Invalid ability');require(ab==('dex' if ranged and not thrown else 'str') or 'Finesse' in p,'Only Finesse permits alternate ability');n=mod(scores[ab]);expr=w['damage'];
 if two_hands and 'Versatile' in p:expr=re.search(r'Versatile \((\d+d\d+)\)',p)[1]
 if ranged or thrown:rr=w['range'];require(rr is not None,'Missing range')
 else:rr=[w['reach']]*2
 return {'bonus':n+integer(proficiency,0,9),'damage':expr+f'{n:+d}','type':w['damage_type'],'range':rr[0],'long_range':rr[1],'ranged':ranged or thrown}

def main():
 d=build();(ROOT/'srd_tables.json').write_text(json.dumps(d,indent=2,ensure_ascii=False));print(json.dumps({k:len(v) for k,v in d.items() if isinstance(v,dict)},indent=2))
if __name__=='__main__':main()
