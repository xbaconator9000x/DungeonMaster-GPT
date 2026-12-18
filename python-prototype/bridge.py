"""Source-aware lookup and integrity-checked local record access (no network)."""
import argparse, hashlib, json, zipfile
from contextlib import closing
from pathlib import Path
from engine import ROOT,SRD,ro,resolve,resolve_pointer,ATTRIBUTION

def retrieve(name,category,source,parent=None,archive=None,packdb=None,pack_id=None,version=None):
 with closing(ro(ROOT/'catalog.sqlite3')) as c:
  r=resolve(c,name,category,source,parent)
  if packdb:
   from expansion_packs import resolve as pack_resolve,CATEGORIES
   if category not in CATEGORIES:packdb=None
  if packdb:
   p=pack_resolve(packdb,name,category,source,parent,pack_id,version)
   if p['status'] in ('exact_pack','ambiguous_pack') and r['status'] in ('exact_source','ambiguous_exact_source'):
    # Do not disclose a selected definition when two sources claim the same identity.
    p['exact']=[{k:v for k,v in x.items() if k!='definition'} for x in p['exact']];return dict(r,status='ambiguous_base_and_pack',pack=p,note='Base and local pack both claim this identity; select a record explicitly.')
   if p['status'] in ('exact_pack','ambiguous_pack'):return dict(r,status=p['status'],pack=p,note='Local user-authorised pack; no automatic executable effect.')
   r['pack']=p
  if r['status']!='exact_source':return r
  e=r['exact'][0]
  if e['source']==SRD:
   with closing(ro(ROOT/'srd/srd.sqlite3')) as sr:
    p=sr.execute('SELECT raw_text FROM pages WHERE page=?',(e['page'],)).fetchone()
   r['evidence']={'kind':'page_text_not_entity','page':e['page'],'text':p[0],'attribution':ATTRIBUTION}
  elif archive:
   f=c.execute('SELECT sha256,bytes FROM files WHERE path=?',(e['file'],)).fetchone()
   with zipfile.ZipFile(archive) as z:raw=z.read(e['file'])
   if not f or len(raw)!=f['bytes'] or hashlib.sha256(raw).hexdigest()!=f['sha256']:raise ValueError('Source file integrity check failed')
   obj=resolve_pointer(json.loads(raw),e['pointer'])
   r['evidence']={'kind':'local_structured_record','record':obj,'license':'unverified; local use only as authorized','source':e['source'],'file':e['file'],'pointer':e['pointer']}
  else:r['note']='Exact local pointer found; provide your authorized archive for record access.'
  return r

def main():
 p=argparse.ArgumentParser();p.add_argument('name');p.add_argument('--category',required=True);p.add_argument('--source',required=True);p.add_argument('--parent');p.add_argument('--archive',type=Path);p.add_argument('--packdb',type=Path);p.add_argument('--pack-id');p.add_argument('--version');a=p.parse_args();print(json.dumps(retrieve(a.name,a.category,a.source,a.parent,a.archive,a.packdb,a.pack_id,a.version),ensure_ascii=False,indent=2))
if __name__=='__main__':main()
