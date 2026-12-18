"""Real HTTP backend + Playwright DOM transport for v0.6 scenario interface."""
import argparse,json,tempfile,threading,urllib.request,urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright
from local_server import make_server
from campaign import get,verify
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
      with urllib.request.urlopen(req,timeout=5) as r:return {'status':r.status,'data':json.load(r)}
     except urllib.error.HTTPError as e:return {'status':e.code,'data':json.load(e)}
    page.expose_function('__testTransport',transport)
    with urllib.request.urlopen(base+'/') as r:html=r.read().decode()
    shim="<script>window.fetch=async (path,opts)=>{const r=await window.__testTransport(path,opts||{});return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>r.data}}</script>"
    page.set_content(html.replace('<script>\n',shim+'<script>\n',1));page.wait_for_function("document.querySelector('#sceneTitle').textContent.includes('river landing')");checks.append('opening scene rendered');
    if output:page.screenshot(path=str(Path(output)/'v06-scene-desktop.png'),full_page=True)
    page.get_by_role('button',name='Inspect the lantern and stair').click();page.wait_for_function("!document.querySelector('#sceneCheck').hidden");checks.append('choice requires check')
    page.locator('#checkActor').select_option('rowan');page.locator('#checkProf').select_option('1');page.locator('#resolveCheck').click();page.wait_for_function("document.querySelector('#sceneTitle').textContent.includes('Service passage')");checks.append('failed check branches without deadlock')
    page.get_by_role('button',name='Advance to the gate').click();page.wait_for_function("!document.querySelector('#launchEncounter').hidden");checks.append('encounter launch enabled')
    page.locator('#launchEncounter').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 15'");page.wait_for_function("!document.querySelector('#victory').hidden");checks.append('encounter persisted')
    page.locator('#victory').click();page.wait_for_function("document.querySelector('#status').textContent.includes('Outcome not supported')");assert get(db)['revision']==15;checks.append('premature victory rejected')
    page.locator('#partyContext').click();page.wait_for_function("document.querySelector('#contextResult').textContent.includes('observed_opponents')");ctx=json.loads(page.locator('#contextResult').text_content());assert 'gm_notes' not in ctx['context']['scene'];assert 'hp' not in ctx['context']['observed_opponents'][0];checks.append('party context projection')
    page.locator('#weapon').select_option('Longsword');assert not page.locator('#martial').is_disabled();checks.append('mastery control enabled')
    page.locator('#target').select_option('rowan');page.locator('#drink').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 16'");assert not get(db)['state']['actors']['rowan']['inventory'];checks.append('potion inventory persisted')
    page.locator('#next').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 17'");page.locator('#spell').select_option('Bless');page.locator('#target').select_option('rowan');page.locator('#cast').click();page.wait_for_function("document.querySelector('#raw').value.includes('Bless')");assert get(db)['revision']==17;checks.append('complex spell template no execution')
    page.locator('#execute').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 18'");assert get(db)['state']['actors']['ness']['concentration']=='Bless';checks.append('concentration spell persisted')
    page.locator('#dropConc').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 19'");assert not get(db)['state']['advanced_effects'];checks.append('drop concentration control')
    page.locator('#autoTurn').click();page.wait_for_function("document.querySelector('#revision').textContent==='Revision 20'");checks.append('companion automation persisted')
    page.locator('#verify').click();page.wait_for_function("document.querySelector('#result').textContent.includes('verified')");checks.append('journal verified')
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(150);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');checks.append('mobile no horizontal overflow')
    if output:page.screenshot(path=str(Path(output)/'v06-combat-mobile.png'),full_page=True)
    browser.close()
   assert not errors,errors;checks.append('no uncaught browser errors');return {'passed':len(checks),'checks':checks,'errors':errors,'replay':verify(db),'transport':'DOM fetch bridge to real local HTTP server (test-only transport)'}
  finally:server.shutdown();server.server_close();thread.join()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--output',type=Path);a=p.parse_args();print(json.dumps(smoke(a.output),indent=2))
