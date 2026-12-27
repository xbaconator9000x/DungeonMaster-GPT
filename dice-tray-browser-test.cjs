const {chromium}=require('playwright');const assert=require('node:assert/strict');const {pathToFileURL}=require('node:url');const path=require('node:path');const fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:process.env.DMGPT_CHROMIUM||undefined,headless:true,args:['--no-sandbox']});try{
const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(pathToFileURL(path.resolve('web/dice-tray.html')).href);
await page.locator('#roll').click();const one=JSON.parse(await page.locator('#output').inputValue());assert(one.d20[0]>=1&&one.d20[0]<=20&&one.guidance>=1&&one.guidance<=4&&one.total===one.d20[0]+one.guidance+6);assert(await page.locator('#roll').isDisabled());assert(await page.locator('#new').isVisible());const screenshot=process.env.DMGPT_DICE_SCREENSHOT||path.join('evidence','dice-tray-mobile.png');fs.mkdirSync(path.dirname(screenshot),{recursive:true});await page.screenshot({path:screenshot,fullPage:true});await page.reload();assert.equal(await page.locator('#output').inputValue(),JSON.stringify(one));assert(await page.locator('#roll').isDisabled());await page.locator('#new').click();await page.locator('#mode').selectOption('advantage');await page.locator('#guidance').uncheck();await page.locator('#roll').click();const adv=JSON.parse(await page.locator('#output').inputValue());assert(adv.d20.length===2&&adv.total===Math.max(...adv.d20)+6&&adv.guidance===0);await page.locator('#new').click();await page.locator('#custom').click();await page.locator('#sides').selectOption('100');await page.locator('#count').fill('4');await page.locator('#customModifier').fill('3');await page.locator('#roll').click();const custom=JSON.parse(await page.locator('#output').inputValue());assert(custom.dice.length===4&&custom.dice.every(x=>x>=1&&x<=100)&&custom.total===custom.dice.reduce((a,b)=>a+b,3));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);await page.locator('#new').click();await page.locator('#requestPanel summary').click();const req={requestId:'00000000-0000-0000-0000-000000000012',kind:'saving-throw',mode:'normal',d20Count:1,modifier:2,bless:true};await page.locator('#requestInput').fill(JSON.stringify(req));await page.locator('#loadRequest').click();await page.locator('#roll').click();await page.locator('#chatOutput').waitFor({state:'visible'});const bound=JSON.parse(await page.locator('#output').inputValue());assert.equal(bound.requestId,req.requestId);assert.deepEqual(Object.keys(bound.playerDice),['d20','bless']);assert(bound.playerDice.bless>=1&&bound.playerDice.bless<=4);const text='Roll '+req.requestId+' | d20: '+bound.playerDice.d20.join(', ')+' | bless: '+bound.playerDice.bless;assert(await page.locator('#chatOutput').isVisible());assert.equal(await page.locator('#chatOutput').inputValue(),text);assert(!(await page.locator('#output').isVisible()));await page.reload();assert.equal(await page.locator('#output').inputValue(),JSON.stringify(bound));assert.equal(await page.locator('#chatOutput').inputValue(),text);await page.locator('#new').click();await page.locator('#requestInput').fill(JSON.stringify(req));await page.locator('#loadRequest').click();assert.equal(await page.locator('#output').inputValue(),JSON.stringify(bound));assert(await page.locator('#roll').isDisabled());assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);// Two real tabs with the exact same file-origin request, loaded before
// either submits. Observe actual randomness count in each tab so matching
// dice cannot pass by chance. The browser's Web Locks API is used where available.
await page.locator('#new').click();
const other=await context.newPage();other.on('pageerror',e=>errors.push(e.message));
await other.goto(pathToFileURL(path.resolve('web/dice-tray.html')).href);
const simultaneous={...req,requestId:'00000000-0000-0000-0000-000000000013',bless:false};
for(const tab of [page,other]){
 if(!(await tab.locator('#requestInput').isVisible()))await tab.locator('#requestPanel summary').click();
 await tab.locator('#requestInput').fill(JSON.stringify(simultaneous));await tab.locator('#loadRequest').click();
 await tab.evaluate(()=>{window.drawCount=0;crypto.getRandomValues=a=>{window.drawCount++;a.fill(11);return a;};});
}
const hasLocks=await page.evaluate(()=>typeof navigator.locks?.request==='function');
if(hasLocks)await Promise.all([page.locator('#roll').click(),other.locator('#roll').click()]);
else{await page.locator('#roll').click();await page.locator('#chatOutput').waitFor({state:'visible'});await other.locator('#roll').click();}
await Promise.all([page.locator('#chatOutput').waitFor({state:'visible'}),other.locator('#chatOutput').waitFor({state:'visible'})]);
assert.equal(await page.locator('#output').inputValue(),await other.locator('#output').inputValue());
assert.equal((await page.evaluate(()=>window.drawCount))+(await other.evaluate(()=>window.drawCount)),1);
await page.locator('#new').click();
const shortRest={requestId:'00000000-0000-0000-0000-000000000014',kind:'short-rest-healing',diceCount:2,diceSides:8,modifier:-2};
if(!(await page.locator('#requestInput').isVisible()))await page.locator('#requestPanel summary').click();
await page.locator('#requestInput').fill(JSON.stringify(shortRest));await page.locator('#loadRequest').click();
await page.evaluate(()=>{let i=0;crypto.getRandomValues=a=>{a[0]=[0,4][i++];return a;};});
await page.locator('#roll').click();await page.locator('#chatOutput').waitFor({state:'visible'});
assert.equal(await page.locator('#chatOutput').inputValue(),'Roll '+shortRest.requestId+' | hitDice: 1, 5');
assert.equal(await page.locator('#total').textContent(),'3');
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
await page.locator('#new').click();
const tactical={requestId:'00000000-0000-0000-0000-000000000015',kind:'tactical-mind',diceCount:1,diceSides:10};
if(!(await page.locator('#requestInput').isVisible()))await page.locator('#requestPanel summary').click();
await page.locator('#requestInput').fill(JSON.stringify(tactical));await page.locator('#loadRequest').click();
await page.evaluate(()=>{crypto.getRandomValues=a=>{a[0]=9;return a;};});
await page.locator('#roll').click();await page.locator('#chatOutput').waitFor({state:'visible'});
const tacticalText='Roll '+tactical.requestId+' | tacticalMind: 10';
assert.equal(await page.locator('#chatOutput').inputValue(),tacticalText);
assert.equal(await page.locator('#total').textContent(),'10');
await page.reload();assert.equal(await page.locator('#chatOutput').inputValue(),tacticalText);
assert(await page.locator('#roll').isDisabled());
await page.locator('#new').click();
const champion={requestId:'00000000-0000-0000-0000-000000000016',kind:'weapon-attack',mode:'normal',d20Count:1,modifier:5,damageCount:1,damageSides:6,damageModifier:3,criticalMinimum:19};
if(!(await page.locator('#requestInput').isVisible()))await page.locator('#requestPanel summary').click();
await page.locator('#requestInput').fill(JSON.stringify(champion));await page.locator('#loadRequest').click();
await page.evaluate(()=>{let i=0;crypto.getRandomValues=a=>{a[0]=[18,5,5][i++];return a;};});
await page.locator('#roll').click();await page.locator('#chatOutput').waitFor({state:'visible'});
assert.equal(await page.locator('#chatOutput').inputValue(),'Roll '+champion.requestId+' | d20: 19 | damage: 6, 6');
await page.reload();assert(await page.locator('#roll').isDisabled());
await page.locator('#new').click();
const healing={requestId:'00000000-0000-0000-0000-000000000017',kind:'healing',spell:'healing-word',source:'feat-pact',level:1,diceCount:2,diceSides:4,modifier:3};
if(!(await page.locator('#requestInput').isVisible()))await page.locator('#requestPanel summary').click();
await page.locator('#requestInput').fill(JSON.stringify(healing));await page.locator('#loadRequest').click();
await page.evaluate(()=>{let i=0;crypto.getRandomValues=a=>{a[0]=[0,3][i++];return a;};});
await page.locator('#roll').click();await page.locator('#chatOutput').waitFor({state:'visible'});
assert.deepEqual(JSON.parse(await page.locator('#output').inputValue()),{requestId:healing.requestId,authorization:'player-intent',playerDice:{healing:[1,4]}});
assert.equal(await page.locator('#total').textContent(),'8');
await page.reload();assert(await page.locator('#roll').isDisabled());
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
assert.equal(errors.length,0);console.log('Reusable tray browser pass: mobile, guided roll, roll lock, reload, advantage, custom dice, layout, cross-tab receipt, raw Hit Dice with per-die minimum, Tactical Mind bound d10 and reload, Champion nat19 double dice.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
