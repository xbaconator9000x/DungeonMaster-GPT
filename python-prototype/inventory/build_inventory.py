#!/usr/bin/env python3
"""Local metadata inventory of an existing JSON corpus ZIP. No downloads or copied rule text."""
import argparse, collections, hashlib, json, re, sqlite3, zipfile
from pathlib import Path
TYPES = {'creature':'monster','monster':'monster','spell':'spell','item':'item','class':'class','subclass':'subclass','race':'species','background':'background','feat':'feat','optfeature':'optional_feature','variantrule':'rule','condition':'condition','action':'action','hazard':'hazard','trap':'trap','reward':'reward','charoption':'character_option','vehicle':'vehicle','vehupgrade':'vehicle_upgrade','facility':'facility','object':'object','itemMastery':'weapon_mastery','itemProperty':'item_property','skill':'skill','language':'language','sense':'sense','status':'status','deity':'deity','table':'table','classFeature':'class_feature','subclassFeature':'subclass_feature'}
# Complex multi-field formats not parsed with the simple name/source rule.
COMPLEX={'classFeature','subclassFeature','deity'}
DIRECT={'monster','spell','item','baseitem','class','subclass','race','subrace','background','feat','optionalfeature','classFeature','subclassFeature','condition','variantrule','action','hazard','trap','reward','charoption','vehicle','vehicleUpgrade','facility','object','itemMastery','itemProperty','skill','language','sense','status','deity','table'}
ALIASES={'baseitem':'item','subrace':'subspecies','optionalfeature':'optional_feature','vehicleUpgrade':'vehicle_upgrade'}
TAG=re.compile(r'\{@([A-Za-z]+) ([^{}]+)\}')
def ptr(parts): return '/'+'/'.join(str(p).replace('~','~0').replace('/','~1') for p in parts)
def norm(x): return str(x or '').strip().casefold()
def build(archive,out):
 out.mkdir(parents=True,exist_ok=True); dbpath=out/'inventory.sqlite3'
 if dbpath.exists(): dbpath.unlink()
 db=sqlite3.connect(dbpath)
 db.executescript('''CREATE TABLE entities(id INTEGER PRIMARY KEY, category TEXT NOT NULL, name TEXT NOT NULL, source TEXT NOT NULL, parent TEXT NOT NULL, name_key TEXT NOT NULL, source_key TEXT NOT NULL,parent_key TEXT NOT NULL, UNIQUE(category,name_key,source_key,parent_key)); CREATE TABLE locations(id INTEGER PRIMARY KEY,entity_id INTEGER NOT NULL REFERENCES entities(id), kind TEXT NOT NULL, file TEXT NOT NULL, pointer TEXT NOT NULL, section TEXT NOT NULL); CREATE INDEX locations_entity ON locations(entity_id); CREATE INDEX entities_name ON entities(name_key); CREATE TABLE files(path TEXT PRIMARY KEY,bytes INTEGER,sha256 TEXT,manifest_status TEXT);''')
 ids={}; loc=[]; totals=collections.Counter(); direct_ids=set(); ref_ids=set()
 def add(cat,name,source,parent,kind,file,path,section):
  if not isinstance(name,str) or not name.strip(): return
  name=name.strip(); source=str(source or '').strip(); parent=str(parent or '').strip(); key=(cat,norm(name),norm(source),norm(parent))
  if key not in ids:
   cur=db.execute('INSERT INTO entities(category,name,source,parent,name_key,source_key,parent_key) VALUES(?,?,?,?,?,?,?)',(cat,name,source,parent,*key[1:])); ids[key]=cur.lastrowid
  eid=ids[key]; loc.append((eid,kind,file,ptr(path),section));totals[kind]+=1
  (direct_ids if kind=='structured_record' else ref_ids).add(eid)
 def walk(obj,file,path=(),section=''):
  if isinstance(obj,dict):
   typ=obj.get('type'); tag=obj.get('tag')
   if typ=='section' and isinstance(obj.get('name'),str): section=(section+' > ' if section else '')+obj['name']
   if typ=='statblock' and tag in TYPES and not obj.get('prop'):
    parent=obj.get('className','')+'|'+obj.get('classSource','') if tag=='subclass' else ''
    add(TYPES[tag],obj.get('name'),obj.get('source'),parent,'statblock_reference',file,path,section)
   for k,v in obj.items(): walk(v,file,path+(k,),section)
  elif isinstance(obj,list):
   for i,v in enumerate(obj):walk(v,file,path+(i,),section)
  elif isinstance(obj,str):
   for m in TAG.finditer(obj):
    tag,body=m.groups()
    if tag not in TYPES or tag in COMPLEX:continue
    parts=body.split('|');name=parts[0];source=parts[1] if len(parts)>1 else '';parent='';cat=TYPES[tag]
    if tag=='class' and len(parts)>3 and parts[3]:
     cat='subclass';parent=name+'|'+source;name=parts[3];source=parts[4] if len(parts)>4 else ''
    add(cat,name,source,parent,'inline_reference',file,path,section)
 with zipfile.ZipFile(archive) as z:
  if z.testzip() is not None:raise ValueError('Corrupt ZIP')
  manifest=json.loads(z.read('manifest-v2.json')) if 'manifest-v2.json' in z.namelist() else {}
  missing=[]; mismatch=[]
  for name,entry in manifest.items():
   if entry.get('status') not in ('downloaded','cached'):continue
   if name not in z.namelist():missing.append(name)
  for name in z.namelist():
   if not name.endswith('.json') or name.startswith('manifest'):continue
   raw=z.read(name); digest=hashlib.sha256(raw).hexdigest();expected=manifest.get(name,{}).get('sha256'); status='match' if expected==digest else 'unlisted' if not expected else 'mismatch'
   if status=='mismatch':mismatch.append(name)
   db.execute('INSERT INTO files VALUES(?,?,?,?)',(name,len(raw),digest,status)); obj=json.loads(raw)
   if name.startswith('_indexes/'):continue
   if isinstance(obj,dict):
    for prop,items in obj.items():
     if prop not in DIRECT or not isinstance(items,list):continue
     cat=ALIASES.get(prop,TYPES.get(prop,prop))
     for i,record in enumerate(items):
      if isinstance(record,dict):
       parent=str(record.get('className',''))+'|'+str(record.get('classSource','')) if prop=='subclass' else ''
       add(cat,record.get('name'),record.get('source'),parent,'structured_record',name,(prop,i),'')
   walk(obj,name)
 db.executemany('INSERT INTO locations(entity_id,kind,file,pointer,section) VALUES(?,?,?,?,?)',loc)
 db.executescript('''CREATE VIEW entity_status AS SELECT e.id,e.category,e.name,e.source,e.parent, CASE WHEN EXISTS(SELECT 1 FROM locations l WHERE l.entity_id=e.id AND l.kind='structured_record') THEN 'structured_record' WHEN e.source='' THEN 'unspecified_source' ELSE 'reference_only' END AS status FROM entities e;''')
 rows=db.execute('SELECT category,status,count(*) FROM entity_status GROUP BY category,status ORDER BY category,status').fetchall(); categories={}
 for cat,status,count in rows:categories.setdefault(cat,{})[status]=count
 summary={'archive':str(archive.name),'file_count':db.execute('SELECT count(*) FROM files').fetchone()[0],'verified_hashes':db.execute("SELECT count(*) FROM files WHERE manifest_status='match'").fetchone()[0],'missing_manifest_files':missing,'hash_mismatches':mismatch,'unique_entity_keys':len(ids),'locations':dict(totals),'categories':categories,'database_integrity':db.execute('PRAGMA integrity_check').fetchone()[0], 'notes':['Counts are unique category/name/source/parent keys, not necessarily distinct game options.','Unspecified source is not guessed. Inline links with different names or source aliases may remain separate.','Structured record indicates a named top-level record, not validated mechanics. Reference-only indicates no exact matching record in the archive.','Complex inline class feature, subclass feature and deity tags are not parsed.','No rule prose is copied; pointers target original local files.']}
 db.commit();db.close(); (out/'audit.json').write_text(json.dumps(summary,indent=2));print(json.dumps(summary,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('archive',type=Path);p.add_argument('--out',type=Path,default=Path('entity_audit'));a=p.parse_args();build(a.archive,a.out)
