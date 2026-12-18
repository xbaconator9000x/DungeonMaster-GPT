"""Loopback-only GM console. Standard library; no internet or LLM dependency.
Run: python local_server.py campaign.sqlite3 [--port 8765]
"""
import argparse,json,secrets,sqlite3
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit,parse_qs
from pathlib import Path
from campaign import get,apply_batch,journal,verify
from tactical import plan,reachable,path_to
from mechanics import actor,RuleError,SPELLS,speed,incapacitated
from bridge import retrieve
ROOT=Path(__file__).resolve().parent
MAX_BODY=200_000

def make_server(db,port=8765,packdb=None):
    db=Path(db).resolve();get(db);token=secrets.token_urlsafe(32)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def reply(self,status,data,ctype='application/json; charset=utf-8'):
            raw=json.dumps(data,ensure_ascii=False).encode() if ctype.startswith('application/json') else data.encode()
            self.send_response(status);self.send_header('Content-Type',ctype);self.send_header('Content-Length',str(len(raw)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer');self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");self.end_headers();self.wfile.write(raw)
        def trusted_host(self):return self.headers.get('Host') in (f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}')
        def do_GET(self):
            if not self.trusted_host():return self.reply(403,{'error':'Invalid host'})
            u=urlsplit(self.path);args=parse_qs(u.query);param=lambda k,d=None:args.get(k,[d])[0]
            try:
                if u.path=='/':return self.reply(200,(ROOT/'console.html').read_text().replace('__GM_TOKEN__',token),'text/html; charset=utf-8')
                if u.path=='/api/state':return self.reply(200,dict(get(db),spells=SPELLS))
                if u.path=='/api/gear':
                    from equipment import CATALOG
                    return self.reply(200,{k:{'category':v['category'],'price_cp':v['price_cp'],'page':v['page']} for k,v in sorted(CATALOG.items())})
                if u.path=='/api/context':
                    from gm_context import project
                    g=get(db);return self.reply(200,{'revision':g['revision'],'context':project(g['state'],param('role','party'))})
                if u.path=='/api/encounter-budget':
                    from encounter_tools import suggestions
                    levels=[int(v) for v in param('levels','').split(',') if v];return self.reply(200,suggestions(levels,param('difficulty','moderate')))
                if u.path=='/api/handoff':
                    from session_bridge import request
                    return self.reply(200,request(db,param('intent','')))
                if u.path=='/api/perspective':
                    from session import perspective
                    g=get(db);return self.reply(200,{'revision':g['revision'],'perspective':perspective(g['state'],param('id'),False)})
                if u.path=='/api/scene':
                    from adventure import scene_view
                    g=get(db);return self.reply(200,{'revision':g['revision'],'scene':scene_view(g['state'],param('role','party')=='gm')})
                if u.path=='/api/journal':return self.reply(200,journal(db)[-100:])
                if u.path=='/api/verify':return self.reply(200,verify(db))
                if u.path=='/api/plan':return self.reply(200,plan(get(db)['state'],param('id')))
                if u.path=='/api/routes':
                    s=get(db)['state'];a=actor(s,param('id'));b=a['budget'];current=s['active'] and s['order'][s['turn']]==a['id'];
                    if not current:raise RuleError('Not current actor')
                    if incapacitated(a):return self.reply(200,[])
                    c,p=reachable(s,a,max(0,speed(a)*(1+b['dashes'])-b['movement_spent']));return self.reply(200,[{'pos':list(x),'cost':v,'path':path_to(p,x)} for x,v in sorted(c.items())])
                if u.path=='/api/progression':
                    from progression import row
                    return self.reply(200,row(param('class'),int(param('level','1'))))
                if u.path=='/api/monster':
                    d=json.loads((ROOT/'srd_monster_cards.json').read_text());return self.reply(200,dict(d['cards'][param('name')],source=d['source'],license=d['license'],attribution=d['attribution']))
                if u.path=='/api/rule':return self.reply(200,retrieve(param('name',''),param('category','spell'),param('source','SRD5.2.1'),param('parent'),packdb=packdb))
                return self.reply(404,{'error':'Unknown route'})
            except (RuleError,ValueError,TypeError,KeyError,sqlite3.Error) as e:return self.reply(400,{'error':str(e)})
        def do_POST(self):
            if not self.trusted_host() or not secrets.compare_digest(self.headers.get('X-GM-Token',''),token):return self.reply(403,{'error':'Invalid host or GM token'})
            if self.path not in ('/api/commands','/api/review','/api/commit'):return self.reply(404,{'error':'Unknown route'})
            try:
                n=int(self.headers.get('Content-Length','0'))
                if not 0<n<=MAX_BODY or self.headers.get('Content-Type','').split(';')[0]!='application/json':raise RuleError('Invalid request body')
                data=json.loads(self.rfile.read(n))
                if self.path=='/api/review':
                    from session_bridge import review
                    return self.reply(200,review(db,data['proposal']))
                if self.path=='/api/commit':
                    from session_bridge import commit
                    return self.reply(200,commit(db,data['proposal'],data['checksum'],data.get('approved',False)))
                rev=data['revision']
                if type(rev) is not int:raise RuleError('Revision required')
                return self.reply(200,apply_batch(db,data['commands'],rev))
            except (RuleError,ValueError,TypeError,KeyError,sqlite3.Error) as e:return self.reply(409 if 'Stale revision' in str(e) else 400,{'error':str(e)})
    server=ThreadingHTTPServer(('127.0.0.1',port),Handler);server.daemon_threads=True;return server

def main():
    p=argparse.ArgumentParser();p.add_argument('db',type=Path);p.add_argument('--port',type=int,default=8765);p.add_argument('--packdb',type=Path);args=p.parse_args();s=make_server(args.db,args.port,args.packdb);print(f'GM console: http://127.0.0.1:{s.server_port}',flush=True)
    try:s.serve_forever()
    except KeyboardInterrupt:pass
    finally:s.server_close()
if __name__=='__main__':main()
