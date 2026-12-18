"""End-to-end new session desk using the real HTTP backend via test transport."""
import argparse,json,tempfile,threading,urllib.request,urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright
from local_server import make_server
from campaign import get,verify,apply
from demo_v06 import bootstrap

def smoke(output=None):
 checks=[];errors=[]
 with tempfile.TemporaryDirectory() as td:
  db=Path(td)/'play.sqlite3';bootstrap(db);server=make_server(db,0);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();base=f'http://127.0.0.1:{server.server_port}'
  try:
   with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=browser.new_page(viewport={'width':1280,'height':1000});page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
    def transport(path,opts):
     assert path.startswith('/api/');body=opts.get('body');req=urllib.request.Request(base+path,data=body.encode() if body is not None else None,headers=opts.get('headers',{}),method=opts.get('method','GET'))
     try:
      with urllib.request.urlopen(req,timeout=10) as r:return {'status':r.status,'data':json.load(r)}
     except urllib.error.HTTPError as e:return {'status':e.code,'data':json.load(e)}
    page.expose_function('__testTransport',transport)
    with urllib.request.urlopen(base+'/') as r:html=r.read().decode()
    shim="<script>window.fetch=async (path,opts)=>{const r=await window.__testTransport(path,opts||{});return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>r.data}}</script>"
    page.set_content(html.replace('<script>\n',shim+'<script>\n',1));page.wait_for_function("document.querySelector('#revision').textContent==='Revision 11'");page.wait_for_function("document.querySelector('#gearItem').options.length===51");checks.append('gear catalog and initial campaign loaded')
    page.locator('#speakerId').select_option('ferryman');page.locator('#perspectiveView').click();page.wait_for_function("document.querySelector('#perspectiveResult').textContent.includes('Ferryman')");checks.append('NPC perspective rendered')
    page.locator('#dialogueLine').fill('The gate needs your help.');page.locator('#recordDialogue').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 12'");assert get(db)['state']['narrative']['dialogue'][0]['text']=='The gate needs your help.';checks.append('dialogue persisted')
    page.locator('#playerIntent').fill('Ask about the lantern');page.locator('#prepareHandoff').click();page.wait_for_function("document.querySelector('#handoffRequest').value.includes('dm-gm-handoff-2')");r=json.loads(page.locator('#handoffRequest').input_value());assert r['player_intent']=='Ask about the lantern';checks.append('manual handoff generated')
    p=dict(r['response_shape'],narrative='The ferryman answers.',commands=[{'op':'dialogue','id':'ferryman','text':'Look near the gate.','gm_confirmed':True}],needs_review=[])
    page.locator('#handoffProposal').fill(json.dumps(p));page.locator('#reviewProposal').click();page.wait_for_function("!document.querySelector('#commitProposal').disabled");assert get(db)['revision']==12;checks.append('review does not roll or mutate')
    page.locator('#handoffProposal').fill(json.dumps(dict(p,narrative='Edited')));assert page.locator('#commitProposal').is_disabled();checks.append('editing invalidates approval')
    page.locator('#handoffProposal').fill(json.dumps(p));page.locator('#reviewProposal').click();page.wait_for_function("!document.querySelector('#commitProposal').disabled");page.locator('#commitProposal').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 13'");assert len(get(db)['state']['narrative']['dialogue'])==2;checks.append('approved proposal committed')
    page.locator('#reviewProposal').click();page.wait_for_function("document.querySelector('#status').textContent.includes('Stale proposal')");assert page.locator('#commitProposal').is_disabled();checks.append('stale proposal rejected')
    page.locator('#restShort').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 14'");assert get(db)['state']['minutes']==60;checks.append('group rest advances clock')
    page.locator('#budgetLevels').fill('1,2');page.locator('#findEncounters').click();page.wait_for_function("document.querySelector('#budgetResult').textContent.includes('225')");checks.append('encounter budget returned')
    page.locator('#gearActor').select_option('rowan');page.locator('#gearSetup').click();q=json.loads(page.locator('#raw').input_value());assert q['op']=='gear_enable' and q['gm_confirmed'] is False;q.update(gm_confirmed=True,armor_training=['Heavy Armor','Shield']);page.locator('#raw').fill(json.dumps(q));page.locator('#execute').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 15'");checks.append('gear setup template executed')
    apply(db,{'op':'gold','id':'rowan','delta':5});page.locator('#refresh').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 16'");page.locator('#gearItem').select_option('Dagger');page.locator('#gearBuy').click();q=json.loads(page.locator('#raw').input_value());assert q['name']=='Dagger' and q['gm_stock_confirmed'] is False;q.update(gm_confirmed=True,gm_stock_confirmed=True);page.locator('#raw').fill(json.dumps(q));page.locator('#execute').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 17'");assert get(db)['state']['actors']['rowan']['inventory']['Dagger']==1;checks.append('purchase template and transaction')
    page.locator('#gearEquip').click();q=json.loads(page.locator('#raw').input_value());assert q['op']=='gear_equip';checks.append('equip template does not change state')
    page.locator('#classAction').select_option('bard_inspire');page.locator('#classTemplate').click();q=json.loads(page.locator('#raw').input_value());assert q['op']=='bard_inspire' and not q['gm_confirmed'];checks.append('class command template')
    if output:page.locator('#sessionDesk').screenshot(path=str(Path(output)/'v07-session-desktop.png'))
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(100);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');checks.append('mobile no horizontal overflow')
    if output:page.locator('#equipmentPanel').screenshot(path=str(Path(output)/'v07-gear-mobile.png'))
    browser.close()
   assert not errors,errors;checks.append('no uncaught browser errors');return {'passed':len(checks),'checks':checks,'errors':errors,'replay':verify(db),'transport':'DOM fetch bridge to real local HTTP server (test-only transport)'}
  finally:server.shutdown();server.server_close();thread.join()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--output',type=Path);a=p.parse_args();print(json.dumps(smoke(a.output),indent=2))
