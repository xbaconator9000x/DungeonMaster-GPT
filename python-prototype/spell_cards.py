#!/usr/bin/env python3
"""Extract SRD spell header fields, preserving page citations. CC-BY-4.0."""
import json,re
from engine import ROOT,ro,key,SRD,ATTRIBUTION

def extract():
 cards=[]
 with ro(ROOT/'catalog.sqlite3') as cat, ro(ROOT/'srd/srd.sqlite3') as srd:
  for row in cat.execute('SELECT * FROM entries WHERE category=? AND source=? ORDER BY name_key',('spell',SRD)):
   text=srd.execute('SELECT raw_text FROM pages WHERE page=?',(row['page'],)).fetchone()[0]
   lines=[x.strip() for x in text.splitlines() if x.strip()]; card=None
   for i,l in enumerate(lines):
    if key(l)!=row['name_key'] or i+1>=len(lines):continue
    desc=lines[i+1];m=re.match(r'^(?:Level ([1-9]) (\w+)|(\w+) Cantrip)\b',desc,re.I)
    if not m:continue
    # Only fields with explicit labels; stop at duration, or if sequence does not match.
    fields={};current=None;required=['Casting Time','Range','Components','Duration'];labels=re.compile(r'^(Casting Time|Range|Components?|Duration):\s*(.*)$')
    j=i+2
    for line in lines[j:j+16]:
     found=labels.match(line)
     if found:
      label='Components' if found[1]=='Component' else found[1]
      if label not in required or label in fields:break
      current=label;fields[current]=found[2]
      if current=='Duration':break
     elif current in ('Casting Time','Range','Components'):fields[current]+=' '+line
     elif current is None:desc+=' '+line
    level=int(m[1]) if m[1] else 0
    card={'name':row['name'],'source':SRD,'edition':'2024 rules family','license':'CC-BY-4.0','page':row['page'],'level':level,'school':m[2] or m[3], 'descriptor':desc,'casting_time':fields.get('Casting Time'), 'range':fields.get('Range'), 'components':fields.get('Components'), 'duration_first_line':fields.get('Duration'),'status':'header_fields_found' if all(fields.get(x) for x in required) else 'partial_header','notes':'Duration may continue on another line; page is authoritative. No effect automation or class eligibility inferred.'}
    break
   if card:cards.append(card)
 return cards
if __name__=='__main__':
 cards=extract(); (ROOT/'srd_spell_cards.json').write_text(json.dumps({'attribution':ATTRIBUTION,'cards':cards},ensure_ascii=False,indent=2));print(len(cards),sum(x['status']=='header_fields_found' for x in cards))
