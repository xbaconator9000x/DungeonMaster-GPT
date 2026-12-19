// One original, two-scene encounter scaffold. No scripts, URLs, rules or raw saves.
export const localOpening=Object.freeze({
 width:10,height:8, first:Object.freeze({x:3,y:5}), second:Object.freeze({x:4,y:5}),
 opponent:Object.freeze({x:3,y:4}),
});
const occupied=[localOpening.first,localOpening.second,localOpening.opponent];
const labels = 'title site returnSite premise opponent goal travel report outcome summary end'.split(' ');
const squareFields=['roughSquare','wallSquare'];
export function localEncounter(value) {
 if(!value||Object.getPrototypeOf(value)!==Object.prototype||Object.keys(value).some(k=>!labels.includes(k)&&!['hp','ac',...squareFields].includes(k)))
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
 const placed=squareFields.filter(key=>Object.hasOwn(value,key));
 if(placed.length>1)throw Error('Choose one terrain square: difficult or blocked, not both.');
 if(placed.length){
  const key=placed[0], p=value[key], label=key==='roughSquare'?'Difficult square':'Blocked square';
  if(!p||Object.getPrototypeOf(p)!==Object.prototype||Object.keys(p).length!==2||
     !Object.hasOwn(p,'column')||!Object.hasOwn(p,'row')||
     !Number.isInteger(p.column)||p.column<1||p.column>localOpening.width||
     !Number.isInteger(p.row)||p.row<1||p.row>localOpening.height)
   throw Error(label+' needs a column from 1 to '+localOpening.width+' and a row from 1 to '+localOpening.height+'.');
  if(occupied.some(({x,y})=>p.column===x+1&&p.row===y+1))
   throw Error(label+' must be unoccupied at the start.');
  result[key]={column:p.column,row:p.row};
 }
 return result;
}
