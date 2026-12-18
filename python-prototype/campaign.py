#!/usr/bin/env python3
"""Transactional offline campaign journal and command-line interface."""
import argparse, hashlib, json, random, sqlite3
from contextlib import contextmanager
from pathlib import Path
from mechanics import new_state,perform,RuleError

def dump(o):return json.dumps(o,sort_keys=True,separators=(',',':'),ensure_ascii=False)
def digest(o):return hashlib.sha256(dump(o).encode()).hexdigest()
@contextmanager
def connect(path):
 c=sqlite3.connect(path,timeout=10);c.row_factory=sqlite3.Row
 try:
  with c:yield c
 finally:c.close()

def initialize(path,seed,width=12,height=12):
 p=Path(path)
 if p.exists():raise RuleError('Campaign file already exists')
 s=new_state(width,height)
 with connect(p) as c:
  c.executescript('CREATE TABLE campaign(id INTEGER PRIMARY KEY CHECK(id=1),seed TEXT NOT NULL,initial TEXT NOT NULL,state TEXT NOT NULL,revision INTEGER NOT NULL);CREATE TABLE events(revision INTEGER PRIMARY KEY,command TEXT NOT NULL,result TEXT NOT NULL,state_hash TEXT NOT NULL);')
  c.execute('INSERT INTO campaign VALUES(1,?,?,?,0)',(str(seed),dump(s),dump(s)))
 return {'revision':0,'state':s}
def event_rng(seed,rev):return random.Random(int(hashlib.sha256(f'{seed}:{rev}'.encode()).hexdigest(),16))
def get(path):
 with connect(path) as c:
  r=c.execute('SELECT revision,state FROM campaign WHERE id=1').fetchone();return {'revision':r['revision'],'state':json.loads(r['state'])}
def apply(path,command,expected=None):
 with connect(path) as c:
  c.execute('BEGIN IMMEDIATE');r=c.execute('SELECT * FROM campaign WHERE id=1').fetchone();rev=r['revision']
  if expected is not None and expected!=rev:raise RuleError(f'Stale revision: expected {expected}, current {rev}')
  # Canonical state serialization makes deterministic replay possible.
  s,result=perform(json.loads(r['state']),command,event_rng(r['seed'],rev+1));rev+=1
  c.execute('INSERT INTO events VALUES(?,?,?,?)',(rev,dump(command),dump(result),digest(s)))
  c.execute('UPDATE campaign SET state=?,revision=? WHERE id=1',(dump(s),rev))
  return {'revision':rev,'result':result,'state_hash':digest(s)}
def apply_batch(path,commands,expected=None,*,expected_hash=None,return_state=False):
 """All-or-nothing sequence; each event has independent deterministic RNG."""
 if not isinstance(commands,list) or not 1<=len(commands)<=100:raise RuleError('Provide 1–100 commands')
 with connect(path) as c:
  c.execute('BEGIN IMMEDIATE');r=c.execute('SELECT * FROM campaign WHERE id=1').fetchone();rev=r['revision']
  if expected is not None and expected!=rev:raise RuleError(f'Stale revision: expected {expected}, current {rev}')
  s=json.loads(r['state']);results=[]
  if expected_hash is not None and digest(s)!=expected_hash:raise RuleError('Stale state checksum')
  for command in commands:
   rev+=1;s,result=perform(s,command,event_rng(r['seed'],rev));h=digest(s)
   c.execute('INSERT INTO events VALUES(?,?,?,?)',(rev,dump(command),dump(result),h));results.append({'revision':rev,'result':result,'state_hash':h})
  c.execute('UPDATE campaign SET state=?,revision=? WHERE id=1',(dump(s),rev))
  out={'revision':rev,'results':results,'state_hash':digest(s)}
  if return_state:out['state']=s
  return out

def fork(path,dest,revision=None):
 """Branch from a verified revision without editing the source campaign."""
 p=Path(dest)
 if p.exists():raise RuleError('Destination exists')
 with connect(path) as src:
  src.execute('BEGIN');r=src.execute('SELECT * FROM campaign WHERE id=1').fetchone();rev=r['revision'] if revision is None else revision
  if type(rev) is not int or not 0<=rev<=r['revision']:raise RuleError('Invalid branch revision')
  s=json.loads(r['initial']);rows=[]
  for e in src.execute('SELECT * FROM events WHERE revision<=? ORDER BY revision',(rev,)):
   if e['revision']!=len(rows)+1:raise RuleError('Missing journal revision')
   s,result=perform(s,json.loads(e['command']),event_rng(r['seed'],e['revision']))
   if digest(s)!=e['state_hash'] or dump(result)!=e['result']:raise RuleError('Replay mismatch')
   rows.append(tuple(e))
  if len(rows)!=rev:raise RuleError('Incomplete journal')
  if rev==r['revision'] and dump(s)!=r['state']:raise RuleError('Final state mismatch')
  # Exclusive file creation prevents clobbering an existing branch.
  with p.open('xb'):pass
  try:
   with connect(p) as dst:
    dst.executescript('CREATE TABLE campaign(id INTEGER PRIMARY KEY CHECK(id=1),seed TEXT NOT NULL,initial TEXT NOT NULL,state TEXT NOT NULL,revision INTEGER NOT NULL);CREATE TABLE events(revision INTEGER PRIMARY KEY,command TEXT NOT NULL,result TEXT NOT NULL,state_hash TEXT NOT NULL);')
    dst.execute('INSERT INTO campaign VALUES(1,?,?,?,?)',(r['seed'],r['initial'],dump(s),rev));dst.executemany('INSERT INTO events VALUES(?,?,?,?)',rows)
  except Exception:
   p.unlink(missing_ok=True);raise
 return {'revision':rev,'state_hash':digest(s),'destination':str(p)}
def verify(path):
 with connect(path) as c:
  c.execute('BEGIN')
  r=c.execute('SELECT * FROM campaign WHERE id=1').fetchone();s=json.loads(r['initial']);n=0
  for e in c.execute('SELECT * FROM events ORDER BY revision'):
   n+=1
   if n!=e['revision']:raise RuleError('Missing journal revision')
   s,result=perform(s,json.loads(e['command']),event_rng(r['seed'],n))
   if digest(s)!=e['state_hash'] or dump(result)!=e['result']:raise RuleError(f'Replay mismatch at {n}')
  if n!=r['revision'] or dump(s)!=r['state']:raise RuleError('Final state mismatch')
  return {'verified':True,'events':n,'state_hash':digest(s)}
def journal(path):
 with connect(path) as c:return [dict(revision=r['revision'],command=json.loads(r['command']),result=json.loads(r['result']),state_hash=r['state_hash']) for r in c.execute('SELECT * FROM events ORDER BY revision')]
def main():
 p=argparse.ArgumentParser();p.add_argument('db',type=Path);sp=p.add_subparsers(dest='op',required=True)
 n=sp.add_parser('init');n.add_argument('--seed',default='dm-demo');n.add_argument('--width',type=int,default=12);n.add_argument('--height',type=int,default=12)
 a=sp.add_parser('apply');a.add_argument('json');a.add_argument('--revision',type=int)
 b=sp.add_parser('batch');b.add_argument('json');b.add_argument('--revision',type=int)
 f=sp.add_parser('fork');f.add_argument('destination',type=Path);f.add_argument('--revision',type=int)
 for name in ('state','verify','journal'):sp.add_parser(name)
 args=p.parse_args()
 try:
  if args.op=='init':out=initialize(args.db,args.seed,args.width,args.height)
  elif args.op=='apply':out=apply(args.db,json.loads(args.json),args.revision)
  elif args.op=='batch':out=apply_batch(args.db,json.loads(args.json),args.revision)
  elif args.op=='fork':out=fork(args.db,args.destination,args.revision)
  elif args.op=='state':out=get(args.db)
  elif args.op=='verify':out=verify(args.db)
  else:out=journal(args.db)
  print(json.dumps(out,indent=2,ensure_ascii=False))
 except (RuleError,KeyError,TypeError,sqlite3.Error,ValueError) as e:p.exit(2,f'Command rejected: {e}\n')
if __name__=='__main__':main()
