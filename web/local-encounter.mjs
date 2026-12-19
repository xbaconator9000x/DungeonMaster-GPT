// One original, two-scene encounter scaffold. No scripts, URLs, rules or raw saves.
const labels = 'title site returnSite premise opponent goal travel report outcome summary end'.split(' ');
export function localEncounter(value) {
 if(!value||Object.getPrototypeOf(value)!==Object.prototype||Object.keys(value).length!==labels.length+2)
  throw Error('Expected exactly the fields in the local encounter example, including HP and AC.');
 const result={id:'local-encounter-v1'};
 for(const key of labels){
  const text=value[key], max=['premise','summary','end'].includes(key)?180:60;
  if(!Object.hasOwn(value,key)||typeof text!=='string'||text.length<1||text.length>max||
     text!==text.trim()||/[\p{Cc}\p{Cf}\x3c\x3e]/u.test(text))
   throw Error('Invalid local encounter label: '+key+'.');
  result[key]=text;
 }
 for(const [key,min,max] of [['hp',1,30],['ac',8,18]]){
  if(!Object.hasOwn(value,key)||!Number.isInteger(value[key])||value[key]<min||value[key]>max)throw Error('Invalid local encounter stat: '+key+'.');
  result[key]=value[key];
 }
 return result;
}
