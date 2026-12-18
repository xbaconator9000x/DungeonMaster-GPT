#!/usr/bin/env python3
"""Offline, source-aware metadata catalog and SRD lookup. No network access."""
import argparse, collections, hashlib, json, re, sqlite3, unicodedata, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent
SRD='SRD5.2.1'
SOURCE_EDITIONS={'xphb':'2024','xdmg':'2024','xmm':'2024','efa':'2024','frhof':'2024','fraif':'2024'}
ATTRIBUTION=(ROOT/'srd/ATTRIBUTION.txt').read_text().strip()
def key(s):
 s=unicodedata.normalize('NFKC',str(s or '')).casefold().replace('’',"'").replace('–','-').replace('‑','-')
 return ' '.join(s.split())
def edition(source): return '2024' if source==SRD else SOURCE_EDITIONS.get(key(source),'unclassified')
def pointer(path):return '/'+ '/'.join(str(v).replace('~','~0').replace('/','~1') for v in path)
def resolve_pointer(obj,p):
 for x in p.split('/')[1:]:
  x=x.replace('~1','/').replace('~0','~');obj=obj[int(x)] if isinstance(obj,list) else obj[x]
 return obj
def ro(path):
 c=sqlite3.connect(Path(path).resolve().as_uri()+'?mode=ro',uri=True);c.row_factory=sqlite3.Row;return c
def build(archive,out=ROOT/'catalog.sqlite3'):
 out=Path(out); tmp=out.with_suffix('.tmp');tmp.unlink(missing_ok=True)
 db=sqlite3.connect(tmp);db.row_factory=sqlite3.Row
 db.executescript('''CREATE TABLE entries(id INTEGER PRIMARY KEY,category TEXT NOT NULL,name TEXT NOT NULL,name_key TEXT NOT NULL,source TEXT NOT NULL,source_key TEXT NOT NULL,parent TEXT NOT NULL,edition TEXT NOT NULL,kind TEXT NOT NULL,file TEXT NOT NULL,pointer TEXT NOT NULL,page INTEGER,section TEXT NOT NULL,license TEXT NOT NULL,UNIQUE(category,name_key,source_key,parent,kind,file,pointer,page));
 CREATE INDEX entry_lookup ON entries(category,name_key,source_key);CREATE INDEX entry_name ON entries(name_key);CREATE TABLE references_audit(entity_id INTEGER PRIMARY KEY,category TEXT,name TEXT,source TEXT,parent TEXT,occurrences INTEGER,status TEXT,local_candidates INTEGER,srd_candidates INTEGER);
 CREATE TABLE files(path TEXT PRIMARY KEY,sha256 TEXT,bytes INTEGER);CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT);''')
 def add(cat,name,src,kind,file='',ptr='',page=None,section='',parent='',license='unverified'):
  if not isinstance(name,str) or not name.strip():return
  db.execute('INSERT OR IGNORE INTO entries(category,name,name_key,source,source_key,parent,edition,kind,file,pointer,page,section,license) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',(cat,name.strip(),key(name),src,key(src),parent,edition(src),kind,file,ptr,page,section,license))
 inv=ro(ROOT/'inventory/inventory.sqlite3'); sr=ro(ROOT/'srd/srd.sqlite3')
 # Validate all original data before indexing any source pointers.
 with zipfile.ZipFile(archive) as z:
  if z.testzip():raise ValueError('Corrupt archive')
  for f in inv.execute('SELECT * FROM files'):
   raw=z.read(f['path']);h=hashlib.sha256(raw).hexdigest()
   if h!=f['sha256'] or len(raw)!=f['bytes']:raise ValueError('File mismatch: '+f['path'])
   db.execute('INSERT INTO files VALUES(?,?,?)',(f['path'],h,len(raw)))
  for r in inv.execute("SELECT e.*,l.file,l.pointer,l.section FROM entities e JOIN locations l ON e.id=l.entity_id WHERE l.kind='structured_record'"):
   add(r['category'],r['name'],r['source'],'structured_record',r['file'],r['pointer'],section=r['section'],parent=r['parent'])
  # Named book sections are navigation targets, never automatic mechanical definitions.
  for f in db.execute('SELECT path FROM files').fetchall():
   fn=f[0]
   if not fn.endswith(('/book.json','/adventure.json')):continue
   obj=json.loads(z.read(fn));
   def walk(o,p=(),trail=(),src=fn.split('/')[0]):
    if isinstance(o,dict):
     if 'data' in o and isinstance(o['data'],list) and isinstance(o.get('source'),str):src=o['source']
     name=o.get('name'); typ=o.get('type')
     if isinstance(name,str) and typ in ('section','entries','inset','insetReadaloud'):
      trail=(*trail,name); add('section',name,src,'section_pointer',fn,pointer(p),page=o.get('page') if isinstance(o.get('page'),int) else None,section=' > '.join(trail))
     for k,v in o.items():walk(v,p+(k,),trail,src)
    elif isinstance(o,list):
     for i,v in enumerate(o):walk(v,p+(i,),trail,src)
   walk(obj)
 # Open SRD entities from verified bookmark structure and visible headings.
 def openadd(cat,name,page,section,parent='',kind='srd_heading'):
  add(cat,name,SRD,kind,'SRD_CC_v5.2.1.pdf',str(page),page,section,parent,'CC-BY-4.0')
 for r in sr.execute('SELECT * FROM bookmarks'):
  p=r['path'].split(' > ');title=r['title'];cat=None;parent=''
  if len(p)==3 and p[1]=='Classes':cat='class'
  elif len(p)==4 and p[1]=='Classes' and ' Subclass: ' in title:cat='subclass';parent=p[2];title=title.split(' Subclass: ',1)[1]
  elif len(p)==4 and p[1:3]==['Character Origins','Character Backgrounds']:cat='background'
  elif len(p)==4 and p[1:3]==['Character Origins','Character Species']:cat='species'
  if cat:openadd(cat,title,r['page'],r['path'],parent,'srd_bookmark')
  openadd('section',r['title'],r['page'],r['path'],kind='srd_bookmark')
 # Strict heading + following descriptor checks; avoid treating arbitrary page headings as spells/items.
 spell_desc=re.compile(r'^(?:Level [1-9] |[A-Za-z]+ Cantrip\b)',re.I)
 item_desc=re.compile(r'^(?:Armor|Weapon|Wondrous Item|Potion|Ring|Rod|Scroll|Staff|Wand)\b',re.I)
 feat_desc=re.compile(r'^(?:Origin|General|Fighting Style|Epic Boon) Feat\b',re.I)
 for r in sr.execute('SELECT * FROM pages WHERE page BETWEEN 87 AND 253'):
  p=r['page']; lines=[x.strip() for x in r['raw_text'].splitlines() if x.strip()];heads=set(r['headings'].splitlines())
  # Match one or two consecutive heading lines, including wrapped item names.
  for i,line in enumerate(lines):
   if line not in heads:continue
   if p in (87,88) and i+1<len(lines) and feat_desc.match(lines[i+1]):openadd('feat',line,p,'Feats')
   if 107<=p<=175 and i+1<len(lines) and spell_desc.match(lines[i+1]):openadd('spell',line,p,'Spell Descriptions')
   if 209<=p<=253 and not (i>0 and lines[i-1] in heads and line[:1].islower()):
    for n in (1,2):
     if i+n<len(lines) and item_desc.match(lines[i+n]) and (n==1 or lines[i+1] in heads):
      title=' '.join(lines[i:i+n]);openadd('item',title,p,'Magic Items A–Z');break
   if 176<=p<=191 and line not in ('Rules Glossary','Glossary Conventions','Rules Definitions'):
    m=re.fullmatch(r'(.+?)\s+\[(Action|Condition|Hazard|Area of Effect|Attitude)\]',line)
    if m:openadd({'Action':'action','Condition':'condition','Hazard':'hazard'}.get(m[2],'rule'),m[1],p,'Rules Glossary')
    else:openadd('rule',line,p,'Rules Glossary')
   if 93<=p<=100:
    m=re.fullmatch(r'(.+?)\s+\((?:[\d,]+ (?:CP|SP|GP|PP|EP)|Varies)\)',line)
    if m:openadd('item',m[1],p,'Equipment')
   if p==90 and line in {'Cleave','Graze','Nick','Push','Sap','Slow','Topple','Vex'}:openadd('weapon_mastery',line,p,'Equipment > Mastery Properties')
  if p==91:
   for i,line in enumerate(lines[:-1]):
    if re.match(r'^\d+d\d+ (?:Bludgeoning|Piercing|Slashing)',lines[i+1]):openadd('item',line,p,'Weapons table',kind='srd_table_locator')
  if p==92:
   openadd('item','Shield',p,'Armor table',kind='srd_table_locator')
   for i,line in enumerate(lines[:-1]):
    if re.fullmatch(r'\d+(?: \+ Dex modifier(?: \(max 2\))?)?',lines[i+1]) and line in {'Padded Armor','Leather Armor','Studded Leather Armor','Hide Armor','Chain Shirt','Scale Mail','Breastplate','Half Plate Armor','Ring Mail','Chain Mail','Splint Armor','Plate Armor'}:openadd('item',line,p,'Armor table',kind='srd_table_locator')
 # Stat block index (printed TOC page numbers), verified against the target page.
 for idx in (2,3,4):
  txt=sr.execute('SELECT raw_text FROM pages WHERE page=?',(idx,)).fetchone()[0]
  if idx==2:txt=txt.split('Index of Stat',1)[-1]
  for line in txt.splitlines():
   m=re.fullmatch(r'(.+?)\.{3,}\s*(\d{3})',line.strip())
   if not m:continue
   title=m[1].strip();page=int(m[2]);target=sr.execute('SELECT raw_text FROM pages WHERE page=?',(page,)).fetchone()
   if 258<=page<=364 and target and key(title) in key(target[0]):openadd('monster',title,page,'Index of Stat Blocks',kind='srd_index_locator')
 # Individually named optional features and level headings; all remain locators.
 for r in sr.execute('SELECT page,headings FROM pages WHERE page BETWEEN 66 AND 74'):
  p=r['page']
  if p not in (66,67,72,73,74):continue
  heads=r['headings'].splitlines()
  for title in heads:
   if title.startswith('Level ') or title.endswith('Spell List') or title in ('Metamagic Options','Eldritch Invocation Options'):continue
   if p==66 and title!='Careful Spell':continue
   openadd('optional_feature',title,p,'Metamagic Options' if p in (66,67) else 'Eldritch Invocation Options','Sorcerer' if p in (66,67) else 'Warlock')
 # Candidate matching: only exact explicit source and parent is resolved. SRD alternatives never substitute.
 for r in inv.execute("SELECT e.*,count(l.id) AS n FROM entities e JOIN locations l ON l.entity_id=e.id WHERE l.kind!='structured_record' GROUP BY e.id"):
  candidates=db.execute("SELECT source_key,parent,kind FROM entries WHERE category=? AND name_key=? AND kind!='section_pointer'",(r['category'],key(r['name']))).fetchall()
  local=[x for x in candidates if x['kind']=='structured_record'];open_=[x for x in candidates if x['source_key']==key(SRD)]
  exact=[x for x in local if r['source_key'] and x['source_key']==key(r['source']) and key(x['parent'])==key(r['parent'])]
  status='ambiguous_exact_local' if len(exact)>1 else 'exact_local' if exact else 'local_name_candidate' if local else 'srd_name_candidate' if open_ else 'unresolved'
  db.execute('INSERT INTO references_audit VALUES(?,?,?,?,?,?,?,?,?)',(r['id'],r['category'],r['name'],r['source'],r['parent'],r['n'],status,len(local),len(open_)))
 for k,v in {'archive_sha256':hashlib.sha256(Path(archive).read_bytes()).hexdigest(),'srd_attribution':ATTRIBUTION,'scope':'Metadata and locators only; no expansion rule prose copied. SRD candidates are not exact expansion replacements.'}.items():db.execute('INSERT INTO meta VALUES(?,?)',(k,v))
 db.commit(); assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok'; db.close();tmp.replace(out)

def lookup(db,name,category=None,source=None):
 sql='SELECT * FROM entries WHERE name_key=?';params=[key(name)]
 if category:sql+=' AND category=?';params.append(category)
 if source:sql+=' AND source_key=?';params.append(key(source))
 sql+=' ORDER BY CASE kind WHEN \'structured_record\' THEN 0 WHEN \'srd_bookmark\' THEN 1 ELSE 2 END,source_key,page,file,pointer'
 return [dict(x) for x in db.execute(sql,params)]
def resolve(db,name,category,source=None,parent=None):
 matches=lookup(db,name,category)
 if parent is not None:matches=[m for m in matches if key(m['parent'])==key(parent)]
 exact=[m for m in matches if source and m['source_key']==key(source) and m['kind']=='structured_record']
 if source and key(source)==key(SRD):
  exact=[m for m in matches if m['source_key']==key(SRD)]
 status='exact_source' if len(exact)==1 else 'ambiguous_exact_source' if exact else 'candidate_only' if matches else 'not_found'
 return {'name':name,'category':category,'requested_source':source,'status':status,'exact':exact,'alternatives':[m for m in matches if m not in exact], 'note':'No fallback is selected automatically; SRD results are page locators, not fully parsed mechanics.'}
def stats(db):
 return {'entries_by_kind':{x[0]:x[1] for x in db.execute('SELECT kind,count(*) FROM entries GROUP BY kind')},'srd_categories':{x[0]:x[1] for x in db.execute("SELECT category,count(distinct name_key||'|'||parent) FROM entries WHERE source=? GROUP BY category",(SRD,))},'reference_status':{x[0]:{'keys':x[1],'occurrences':x[2]} for x in db.execute('SELECT status,count(*),sum(occurrences) FROM references_audit GROUP BY status')},'files':db.execute('SELECT count(*) FROM files').fetchone()[0]}
def main():
 p=argparse.ArgumentParser();p.add_argument('--db',type=Path,default=ROOT/'catalog.sqlite3');sub=p.add_subparsers(dest='cmd',required=True)
 b=sub.add_parser('build');b.add_argument('archive',type=Path)
 q=sub.add_parser('lookup');q.add_argument('name');q.add_argument('--category');q.add_argument('--source')
 v=sub.add_parser('resolve');v.add_argument('name');v.add_argument('--category',required=True);v.add_argument('--source');v.add_argument('--parent')
 s=sub.add_parser('stats');g=sub.add_parser('gaps');g.add_argument('--category');g.add_argument('--limit',type=int,default=30)
 r=sub.add_parser('read-srd');r.add_argument('page',type=int)
 a=p.parse_args()
 if a.cmd=='build':build(a.archive,a.db);return
 if a.cmd=='read-srd':
  with ro(ROOT/'srd/srd.sqlite3') as c:
   x=c.execute('SELECT raw_text FROM pages WHERE page=?',(a.page,)).fetchone();print(x[0] if x else 'Page not found');print('\n'+ATTRIBUTION);return
 with ro(a.db) as db:
  if a.cmd=='stats':res=stats(db)
  elif a.cmd=='lookup':res=lookup(db,a.name,a.category,a.source)
  elif a.cmd=='resolve':res=resolve(db,a.name,a.category,a.source,a.parent)
  else:
   sql="SELECT * FROM references_audit WHERE status!='exact_local'";args=[]
   if a.category:sql+=' AND category=?';args.append(a.category)
   sql+=' ORDER BY occurrences DESC,category,name LIMIT ?';args.append(a.limit);res=[dict(x) for x in db.execute(sql,args)]
  print(json.dumps(res,indent=2,ensure_ascii=False))
if __name__=='__main__':main()
