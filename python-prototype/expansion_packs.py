"""Offline local expansion import. No downloads, no code execution, no inferred licence.
Import only records supplied by the user for which their use is authorised.
Definitions remain references, not automatically executable mechanics.
"""
import argparse,hashlib,json,re,sqlite3
from contextlib import closing
from pathlib import Path
from engine import key,SRD
from mechanics import require,RuleError
CATEGORIES={'item','class','subclass','class_feature','subclass_feature','species','subspecies','background','feat','optional_feature','condition','action','vehicle','trap','hazard','spell','monster','rule','weapon_mastery'}
TYPES={'item':'item','baseitem':'item','magicvariant':'item','class':'class','subclass':'subclass','classFeature':'class_feature','subclassFeature':'subclass_feature','race':'species','subrace':'subspecies','background':'background','feat':'feat','optionalfeature':'optional_feature','condition':'condition','action':'action','vehicle':'vehicle','trap':'trap','hazard':'hazard','spell':'spell','monster':'monster','variantrule':'rule'}
SCHEMA='''CREATE TABLE IF NOT EXISTS packs(id TEXT,version TEXT,sha256 TEXT NOT NULL,rights TEXT NOT NULL,metadata TEXT NOT NULL,PRIMARY KEY(id,version));
CREATE TABLE IF NOT EXISTS definitions(pack_id TEXT,version TEXT,category TEXT,name TEXT,name_key TEXT,source TEXT,source_key TEXT,parent TEXT,parent_key TEXT,edition TEXT,citation TEXT,definition TEXT NOT NULL,PRIMARY KEY(pack_id,version,category,name_key,source_key,parent_key),FOREIGN KEY(pack_id,version) REFERENCES packs(id,version));
CREATE INDEX IF NOT EXISTS definition_lookup ON definitions(category,name_key,source_key,parent_key);'''
def canonical(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False)
def text(v,limit=500):require(isinstance(v,str) and 0<len(v.strip())<=limit,'Invalid text field');return v.strip()
def slug(v):require(isinstance(v,str) and bool(re.fullmatch(r'[A-Za-z0-9_.-]{1,80}',v)),'Invalid pack ID/version');return v

def validate(pack):
    require(isinstance(pack,dict),'Pack object required');require(pack.get('format')=='dm-expansion-1','Unknown pack format');id=slug(pack['id']);version=slug(pack['version']);rights=text(pack['rights'],2000);rows=pack['records'];require(isinstance(rows,list) and 0<len(rows)<=100000,'Pack must contain 1–100000 records');seen=set();clean=[]
    for r in rows:
        require(isinstance(r,dict),'Record must be object');cat=r['category'];require(cat in CATEGORIES,'Unsupported category '+str(cat));name=text(r['name']);source=text(r['source']);require(key(source)!=key(SRD),'Canonical SRD namespace reserved');parent=r.get('parent','');require(isinstance(parent,str) and len(parent)<=500,'Invalid parent');edition=text(r['edition'],50);cite=text(r['citation'],1000);definition=r['definition'];require(isinstance(definition,dict) and bool(definition),'Nonempty structured definition required');finger=(cat,key(name),key(source),key(parent));require(finger not in seen,'Duplicate identity within pack: '+name);seen.add(finger);clean.append({'category':cat,'name':name,'source':source,'parent':parent.strip(),'edition':edition,'citation':cite,'definition':definition})
    return {'format':'dm-expansion-1','id':id,'version':version,'rights':rights,'records':clean}

def import_pack(db,pack,confirm_rights=False):
    require(confirm_rights is True,'Confirm authorisation for these local records before importing');p=validate(pack);sha=hashlib.sha256(canonical(p).encode()).hexdigest();db=Path(db);db.parent.mkdir(parents=True,exist_ok=True)
    with closing(sqlite3.connect(db)) as c:
        c.execute('PRAGMA foreign_keys=ON');c.executescript(SCHEMA)
        with c:
            c.execute('BEGIN IMMEDIATE');old=c.execute('SELECT sha256 FROM packs WHERE id=? AND version=?',(p['id'],p['version'])).fetchone()
            if old:
                require(old[0]==sha,'Pack ID/version already exists with different content; increment version');return {'status':'unchanged','id':p['id'],'version':p['version'],'records':len(p['records']),'sha256':sha}
            c.execute('INSERT INTO packs VALUES(?,?,?,?,?)',(p['id'],p['version'],sha,p['rights'],canonical({'format':p['format'],'rights_confirmed_by_user':True,'license_independently_verified':False})))
            c.executemany('INSERT INTO definitions VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[(p['id'],p['version'],r['category'],r['name'],key(r['name']),r['source'],key(r['source']),r['parent'],key(r['parent']),r['edition'],r['citation'],canonical(r['definition'])) for r in p['records']])
    return {'status':'imported','id':p['id'],'version':p['version'],'records':len(p['records']),'sha256':sha}

def from_local_json(files,pack_id,version,rights,sources,edition):
    """Convert caller-selected local source records. No filesystem traversal or network.
    Exact source allowlist required. Shared-file unrelated sources are excluded.
    """
    allowed={key(x) for x in sources};require(bool(allowed),'Explicit source allowlist required');records=[];seen={};skipped={};duplicates=0
    for file in map(Path,files):
        obj=json.loads(file.read_text());require(isinstance(obj,dict),'Expected top-level object in '+file.name)
        for raw_cat,cat in TYPES.items():
            arr=obj.get(raw_cat,[]);require(isinstance(arr,list),'Invalid dataset list '+raw_cat)
            for i,raw in enumerate(arr):
                if not isinstance(raw,dict) or not isinstance(raw.get('source'),str) or not isinstance(raw.get('name'),str):
                    skipped['missing_identity']=skipped.get('missing_identity',0)+1;continue
                if key(raw['source']) not in allowed:skipped['other_source']=skipped.get('other_source',0)+1;continue
                parent=''
                if cat in ('subclass','class_feature','subclass_feature'):
                    parent='|'.join(str(raw.get(k,'')) for k in ('className','classSource','subclassShortName','subclassSource')).rstrip('|')
                    if cat.endswith('_feature') and type(raw.get('level')) is int:parent+='|level '+str(raw['level'])
                elif cat=='subspecies':parent='|'.join(str(raw.get(k,'')) for k in ('raceName','raceSource')).rstrip('|')
                if cat=='item' and raw_cat=='magicvariant':parent='magicvariant'
                ident=(cat,key(raw['name']),key(raw['source']),key(parent));encoded=canonical(raw)
                if ident in seen:
                    require(seen[ident]==encoded,'Conflicting local records: '+raw['name']);duplicates+=1;continue
                seen[ident]=encoded;citation=f'{file.name} /{raw_cat}/{i}'+(f' • p. {raw["page"]}' if type(raw.get('page')) is int else '')
                records.append({'category':cat,'name':raw['name'],'source':raw['source'],'parent':parent,'edition':edition,'citation':citation,'definition':raw})
    return validate({'format':'dm-expansion-1','id':pack_id,'version':version,'rights':rights,'records':records}),{'excluded':skipped,'duplicates':duplicates}

def resolve(db,name,category,source=None,parent=None,pack_id=None,version=None):
    require(category in CATEGORIES,'Unknown category');sql='SELECT d.*,p.rights,p.sha256 FROM definitions d JOIN packs p ON p.id=d.pack_id AND p.version=d.version WHERE category=? AND name_key=?';params=[category,key(name)]
    if parent is not None:sql+=' AND parent_key=?';params.append(key(parent))
    if pack_id is not None:sql+=' AND pack_id=?';params.append(pack_id)
    if version is not None:sql+=' AND d.version=?';params.append(version)
    sql+=' ORDER BY source_key,pack_id,d.version,parent_key'
    with closing(sqlite3.connect(Path(db).resolve().as_uri()+'?mode=ro',uri=True)) as c:
        c.row_factory=sqlite3.Row;rows=[dict(r) for r in c.execute(sql,params)]
    exact=[r for r in rows if source and r['source_key']==key(source)]
    def metadata(r,definition=False):
        out={k:r[k] for k in ('pack_id','version','category','name','source','parent','edition','citation','rights','sha256')};out['license_independently_verified']=False
        if definition:out['definition']=json.loads(r['definition'])
        return out
    status='exact_pack' if len(exact)==1 else 'ambiguous_pack' if exact else 'candidate_only' if rows else 'not_found'
    return {'name':name,'category':category,'source':source,'status':status,'exact':[metadata(r,len(exact)==1) for r in exact],'alternatives':[metadata(r) for r in rows if r not in exact],'note':'No automatic replacement or executable effects; explicit source and unambiguous version required.'}

def stats(db):
    with closing(sqlite3.connect(Path(db).resolve().as_uri()+'?mode=ro',uri=True)) as c:
        c.row_factory=sqlite3.Row;return {'packs':[dict(r) for r in c.execute('SELECT id,version,sha256,rights FROM packs ORDER BY id,version')],'categories':dict(c.execute('SELECT category,count(*) FROM definitions GROUP BY category').fetchall()),'integrity':c.execute('PRAGMA integrity_check').fetchone()[0]}

def main():
    p=argparse.ArgumentParser();p.add_argument('db',type=Path);sp=p.add_subparsers(dest='op',required=True)
    i=sp.add_parser('import');i.add_argument('file',type=Path);i.add_argument('--confirm-rights',action='store_true')
    c=sp.add_parser('import-local');c.add_argument('files',type=Path,nargs='+');c.add_argument('--id',required=True);c.add_argument('--version',required=True);c.add_argument('--rights',required=True);c.add_argument('--source',nargs='+',required=True);c.add_argument('--edition',required=True);c.add_argument('--confirm-rights',action='store_true')
    r=sp.add_parser('resolve');r.add_argument('name');r.add_argument('--category',required=True);r.add_argument('--source');r.add_argument('--parent');r.add_argument('--pack-id');r.add_argument('--version');sp.add_parser('stats');a=p.parse_args()
    try:
        if a.op=='import':out=import_pack(a.db,json.loads(a.file.read_text()),a.confirm_rights)
        elif a.op=='import-local':
            require(a.confirm_rights,'Confirm authorisation before processing');pack,report=from_local_json(a.files,a.id,a.version,a.rights,a.source,a.edition);out=dict(import_pack(a.db,pack,a.confirm_rights),conversion=report)
        elif a.op=='resolve':out=resolve(a.db,a.name,a.category,a.source,a.parent,a.pack_id,a.version)
        else:out=stats(a.db)
        print(json.dumps(out,ensure_ascii=False,indent=2))
    except (RuleError,ValueError,KeyError,TypeError,sqlite3.Error,OSError) as e:p.exit(2,f'Command rejected: {e}\n')
if __name__=='__main__':main()
