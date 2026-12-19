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
const column=document.querySelector('#rough-column'),row=document.querySelector('#rough-row');
function refresh(){
 const values=Object.fromEntries(entries.map(([key,,example])=>[key,typeof example==='number'?controls.get(key).valueAsNumber:controls.get(key).value]));
 for(const el of [...controls.values(),column,row])el.removeAttribute('aria-invalid');
 if(column.value||row.value||column.validity.badInput||row.validity.badInput)
  values.roughSquare={column:column.valueAsNumber,row:row.valueAsNumber};
 const missing=entries.find(([key])=>!controls.get(key).value);
 if(missing){status.textContent='Enter '+missing[1].toLowerCase()+'.';download.disabled=true;return null;}
 try{
  const {id,...result}=localEncounter(values);
  status.textContent='Ready to download. No table has been created.';download.disabled=false;return result;
 }catch(error){
  if(error.message.startsWith('Difficult square')||error.message.startsWith('The difficult square'))
   for(const el of [column,row])el.setAttribute('aria-invalid','true');
  const key=error.message.match(/: (\w+)\.$/)?.[1];
  controls.get(key)?.setAttribute('aria-invalid','true');
  const title=entries.find(([name])=>name===key)?.[1];
  status.textContent=title?'Check '+title.toLowerCase()+'. Use the stated number range or plain text without angle brackets or extra spaces.':error.message;
  download.disabled=true;return null;
 }
}
const picker=document.querySelector('#import-file');
const importStatus=document.querySelector('#import-status');
const review=document.querySelector('#import-review');
const preview=document.querySelector('#import-preview');
let pending=null,selection=0;
function clearPreview(){pending=null;review.hidden=true;preview.replaceChildren();}
picker.addEventListener('change',async()=>{
 const file=picker.files[0];
 if(!file)return;
 const selected=++selection;
 picker.value=''; // Selecting the same file again should work.
 clearPreview();importStatus.textContent='Checking encounter file…';
 try{
  if(file.size>8192)throw Error('Choose a JSON file no larger than 8 KiB.');
  let parsed;
  try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));}
  catch{throw Error('Could not read valid UTF-8 encounter JSON.');}
  const {id,...values}=localEncounter(parsed);
  if(selected!==selection)return;
  for(const [key,label] of entries){
   const dt=document.createElement('dt'),dd=document.createElement('dd');
   dt.textContent=label;dd.textContent=values[key];preview.append(dt,dd);
  }
  const dt=document.createElement('dt'),dd=document.createElement('dd');
  dt.textContent='Difficult square';
  dd.textContent=values.roughSquare?'Column '+values.roughSquare.column+', row '+values.roughSquare.row:'None';
  preview.append(dt,dd);
  pending=values;review.hidden=false;
  importStatus.textContent='Valid encounter. Review the preview before replacing any fields.';
 }catch(error){
  if(selected===selection)importStatus.textContent=error.message+' The editor fields were not changed.';
 }
});
document.querySelector('#import-apply').addEventListener('click',()=>{
 if(!pending)return;
 for(const [key] of entries)controls.get(key).value=pending[key];
 column.value=pending.roughSquare?.column??'';row.value=pending.roughSquare?.row??'';
 clearPreview();refresh();controls.get('title').focus();
 importStatus.textContent='Preview loaded. Edit the fields and download a new copy when ready.';
});
document.querySelector('#import-cancel').addEventListener('click',()=>{
 picker.focus();clearPreview();importStatus.textContent='Preview discarded. The editor fields were not changed.';
});
form.addEventListener('input',refresh);
document.querySelector('#example').addEventListener('click',()=>{
 if([...controls.values(),column,row].some(el=>el.value||el.validity.badInput)&&!confirm('Replace the current fields with the example?'))return;
 for(const [key,,example] of entries)controls.get(key).value=example;
 column.value='';row.value='';
 refresh();controls.get('title').focus();
});
form.addEventListener('submit',event=>{
 event.preventDefault();const result=refresh();if(!result)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)+'\n'],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='local-encounter.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
});
refresh();
