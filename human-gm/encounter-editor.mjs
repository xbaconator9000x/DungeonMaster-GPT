import { localEncounter } from './local-encounter.mjs';
const form=document.querySelector('#editor');
const status=document.querySelector('#validation');
const download=document.querySelector('#download');
const entries=[
 ['title','Adventure title','The Glasshouse Key'], ['site','Opening location','Fern Glasshouse'],
 ['premise','Opening description','Bring the glasshouse key back before the doors are locked.'],
 ['opponent','Opponent name','Brass Custodian'], ['hp','Opponent HP (1–30)',7], ['ac','Opponent AC (8–18)',11],
 ['returnSite','Return location',"Gardener’s Office"], ['goal','Quest goal','Return the glasshouse key'],
 ['travel','Travel button label',"Return to the gardener’s office"], ['report','Report button label','Hand over the key'],
 ['outcome','Quest outcome','Key returned'], ['summary','Summary','The adventurers returned the key to the gardener.'],
 ['end','Ending message','The glasshouse adventure is complete.'],
];
const controls=new Map();
for(const [key,title,example] of entries){
 const numeric=typeof example==='number',long=['premise','summary','end'].includes(key);
 const label=document.createElement('label');label.textContent=title;label.htmlFor=key;
 const el=document.createElement(long?'textarea':'input');el.id=el.name=key;el.required=true;
 if(numeric){el.type='number';el.min=key==='hp'?1:8;el.max=key==='hp'?30:18;el.step=1;}
 else el.maxLength=long?180:60;
 document.querySelector(['title','site','premise','opponent','hp','ac'].includes(key)?'#opening':'#closing').append(label,el);
 controls.set(key,el);
}
function refresh(){
 const values=Object.fromEntries(entries.map(([key,,example])=>[key,typeof example==='number'?controls.get(key).valueAsNumber:controls.get(key).value]));
 for(const el of controls.values())el.removeAttribute('aria-invalid');
 const missing=entries.find(([key])=>!controls.get(key).value);
 if(missing){status.textContent='Enter '+missing[1].toLowerCase()+'.';download.disabled=true;return null;}
 try{
  const {id,...result}=localEncounter(values);
  status.textContent='Ready to download. No table has been created.';download.disabled=false;return result;
 }catch(error){
  const key=error.message.match(/: (\w+)\.$/)?.[1];
  controls.get(key)?.setAttribute('aria-invalid','true');
  const title=entries.find(([name])=>name===key)?.[1];
  status.textContent=title?'Check '+title.toLowerCase()+'. Use the stated number range or plain text without angle brackets or extra spaces.':error.message;
  download.disabled=true;return null;
 }
}
form.addEventListener('input',refresh);
document.querySelector('#example').addEventListener('click',()=>{
 if([...controls.values()].some(el=>el.value)&&!confirm('Replace the current fields with the example?'))return;
 for(const [key,,example] of entries)controls.get(key).value=example;
 refresh();controls.get('title').focus();
});
form.addEventListener('submit',event=>{
 event.preventDefault();const result=refresh();if(!result)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)+'\n'],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='local-encounter.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
});
refresh();
