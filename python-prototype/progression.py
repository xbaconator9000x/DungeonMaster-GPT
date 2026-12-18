"""Single-class SRD 5.2.1 advancement tables, not multiclass/build legality.
CC-BY-4.0; required attribution in srd/ATTRIBUTION.txt.
"""
import json,re,sqlite3
from pathlib import Path
from contextlib import closing
from mechanics import pb
ROOT=Path(__file__).resolve().parent
SPECS={
 'Barbarian':(28,['rages','rage_damage','weapon_mastery']),
 'Bard':(31,['bardic_die','cantrips','prepared_spells',*['slot_'+str(n) for n in range(1,10)]]),
 'Cleric':(36,['channel_divinity','cantrips','prepared_spells',*['slot_'+str(n) for n in range(1,10)]]),
 'Druid':(41,['wild_shape','cantrips','prepared_spells',*['slot_'+str(n) for n in range(1,10)]]),
 'Fighter':(47,['second_wind','weapon_mastery']),
 'Monk':(50,['martial_arts','focus_points','unarmored_movement']),
 'Paladin':(53,['channel_divinity','prepared_spells',*['slot_'+str(n) for n in range(1,6)]]),
 'Ranger':(58,['favored_enemy','prepared_spells',*['slot_'+str(n) for n in range(1,6)]]),
 'Rogue':(62,['sneak_attack']),
 'Sorcerer':(65,['sorcery_points','cantrips','prepared_spells',*['slot_'+str(n) for n in range(1,10)]]),
 'Warlock':(71,['eldritch_invocations','cantrips','prepared_spells','pact_slots','pact_slot_level']),
 'Wizard':(77,['cantrips','prepared_spells',*['slot_'+str(n) for n in range(1,10)]])}
def parse_value(k,v):
 if v=='—':return 0
 if k in ('bardic_die','martial_arts','sneak_attack'):
  assert re.fullmatch(r'(?:\d+)?[dD]\d+',v),(k,v);return v.lower()
 if k=='unarmored_movement':assert re.fullmatch(r'\+\d+ ft\.',v);return int(v.split()[0])
 assert re.fullmatch(r'\+?\d+',v),(k,v);return int(v)
def build():
 classes={}
 with closing(sqlite3.connect(ROOT/'srd/srd.sqlite3')) as c:
  for cls,(page,fields) in SPECS.items():
   t=c.execute('SELECT raw_text FROM pages WHERE page=?',(page,)).fetchone()[0];t=t[t.rfind('\n'+cls+' Features\n'):];lines=[x.strip() for x in t.splitlines() if x.strip()];starts=[]
   for level in range(1,21):
    start=starts[-1]+3+len(fields) if starts else 0
    candidates=[i for i in range(start,len(lines)-1) if lines[i]==str(level) and lines[i+1]==f'+{pb(level)}']
    assert candidates,(cls,level);starts.append(candidates[0])
   rows=[]
   for i,start in enumerate(starts):
    if i<19:end=starts[i+1]
    else:
     # The printed table ends on this page; if prose follows, locate tail by field grammar.
     end=len(lines)
     for candidate in range(start+3+len(fields),len(lines)+1):
      try:[parse_value(k,v) for k,v in zip(fields,lines[candidate-len(fields):candidate])]
      except (AssertionError,ValueError):continue
      end=candidate;break
    values=lines[end-len(fields):end];features=' '.join(lines[start+2:end-len(fields)]);assert features,(cls,i+1)
    data={k:parse_value(k,v) for k,v in zip(fields,values)};slots={k.split('_')[1]:v for k,v in data.items() if k.startswith('slot_') and v>0};rows.append({'level':i+1,'pb':pb(i+1),'features':features,'resources':{k:v for k,v in data.items() if not k.startswith('slot_')},'spell_slots':slots})
   assert len(rows)==20;classes[cls]={'page':page,'levels':rows}
 return {'source':'SRD5.2.1','license':'CC-BY-4.0','attribution':(ROOT/'srd/ATTRIBUTION.txt').read_text().strip(),'changes':'Class advancement tables normalized to records; feature labels only, not full implementations. Pact Magic and multiclassing not merged.','classes':classes}
def row(cls,level):
 from mechanics import require,integer
 d=json.loads((ROOT/'srd_progression.json').read_text());require(cls in d['classes'],'Unknown SRD class');x=d['classes'][cls];return dict(x['levels'][integer(level,1,20)-1],page=x['page'],class_name=cls)
if __name__=='__main__':
 d=build();(ROOT/'srd_progression.json').write_text(json.dumps(d,ensure_ascii=False,indent=2));print('Extracted',sum(len(x['levels']) for x in d['classes'].values()),'class-level rows')
