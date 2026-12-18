"""Optional development-only headless browser smoke test (Playwright + Chromium).
Uses a disposable copy of the included playable fixture. No remote network.
"""
import argparse,json,shutil,tempfile,threading,urllib.request,urllib.error
from pathlib import Path
from local_server import make_server
from campaign import get,verify
ROOT=Path(__file__).resolve().parent

def smoke(output=None,chromium='/usr/bin/chromium'):
    from playwright.sync_api import sync_playwright
    checks=[];errors=[]
    with tempfile.TemporaryDirectory() as tmp:
        db=Path(tmp)/'browser.sqlite3';shutil.copy2(ROOT/'demo-v05-playable.sqlite3',db)
        server=make_server(db,0);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=chromium,headless=True,args=['--no-sandbox'])
                page=browser.new_page(viewport={'width':1280,'height':1000},device_scale_factor=1);page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
                # Browser network is disabled in the build environment. Exercise actual
                # DOM handlers via a test-only transport to the real loopback server.
                base=f'http://127.0.0.1:{server.server_port}'
                def transport(path,opts):
                    assert path.startswith('/api/') and not path.startswith('//')
                    opts=opts or {};body=opts.get('body');request=urllib.request.Request(base+path,data=body.encode() if body is not None else None,headers=opts.get('headers',{}),method=opts.get('method','GET'))
                    try:
                        with urllib.request.urlopen(request,timeout=5) as response:return {'status':response.status,'data':json.load(response)}
                    except urllib.error.HTTPError as e:return {'status':e.code,'data':json.load(e)}
                page.expose_function('__testTransport',transport)
                with urllib.request.urlopen(base+'/') as response:html=response.read().decode()
                shim="<script>window.fetch=async (path,opts)=>{const r=await window.__testTransport(path,opts||{});return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>r.data}}</script>"
                page.set_content(html.replace('<script>\n',shim+'<script>\n',1));page.wait_for_function("document.querySelectorAll('#map button').length===80 && document.querySelector('#revision').textContent==='Revision 15'");checks.append('desktop grid and initial revision')
                if output:page.screenshot(path=str(Path(output)/'console-desktop.png'),full_page=True)
                def click_and_check(selector,revision):
                    page.locator(selector).first.click();page.wait_for_function(f"document.querySelector('#revision').textContent==='Revision {revision}'");assert get(db)['revision']==revision
                click_and_check('#map button.reach:not([disabled])',16);checks.append('click-to-move persisted')
                click_and_check('[data-action="dodge"]',17);checks.append('action consumed')
                click_and_check('#surge',18);checks.append('action surge restored action')
                click_and_check('[data-action="dash"]',19);checks.append('surged dash consumed action')
                click_and_check('#next',20);click_and_check('#next',21);checks.append('turn order advanced to NPC')
                click_and_check('#npc',22);checks.append('automated NPC turn persisted')
                page.locator('#ruleName').fill('Fireball');page.locator('#lookup').click();page.wait_for_function("document.querySelector('#ruleResult').textContent.includes('131')");checks.append('SRD lookup displays page evidence')
                page.locator('#raw').fill('{"op":"note","text":"Browser smoke-test note"}');click_and_check('#execute',23);checks.append('advanced JSON applied')
                page.locator('#verify').click();page.wait_for_function("document.querySelector('#result').textContent.includes('verified')");assert verify(db)['events']==23;checks.append('browser journal replay verified')
                page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(150);assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),'Mobile horizontal overflow';checks.append('mobile width without horizontal overflow')
                if output:page.screenshot(path=str(Path(output)/'console-mobile.png'),full_page=True)
                browser.close()
            assert not errors,errors
            checks.append('no uncaught browser errors')
            return {'transport':'DOM fetch test bridge to real loopback HTTP; direct Chromium navigation blocked by environment','passed':len(checks),'checks':checks,'browser_errors':errors,'final_revision':get(db)['revision'],'replay':verify(db)}
        finally:server.shutdown();server.server_close();thread.join()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--output',type=Path);p.add_argument('--chromium',default='/usr/bin/chromium');a=p.parse_args();print(json.dumps(smoke(a.output,a.chromium),indent=2))
