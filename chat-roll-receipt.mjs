// Strict human-readable transport for an already-requested player roll.
// This parses raw dice, never computes outcomes or grants other approvals.
export function parseRollReceipt(text){
 if(typeof text!=='string'||text.length>2048||text.includes('\n')||text.includes('\r'))throw Error('Paste one complete dice tray result.');
 const parts=text.trim().split(' | '),header=parts.shift();
 const match=/^Roll ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.exec(header);
 if(!match||!parts.length)throw Error('Invalid dice tray request ID or receipt.');
 const receipt={requestId:match[1],authorization:'player-intent'};
 if(parts.length===1&&parts[0]==='no dice')return receipt;
 const dice={},limits={d20:[1,2,20],guidance:[1,1,4],bless:[1,1,4],damage:[0,80,100],healing:[1,2,100],hitDice:[1,20,12],tacticalMind:[1,1,10]};
 for(const part of parts){
  const m=/^(d20|guidance|bless|damage|healing|hitDice|tacticalMind): (none|[1-9][0-9]{0,2}(?:, [1-9][0-9]{0,2})*)$/.exec(part);
  if(!m||Object.hasOwn(dice,m[1]))throw Error('Invalid or duplicate raw dice field.');
  const [min,max,cap]=limits[m[1]],values=m[2]==='none'?[]:m[2].split(', ').map(Number);
  if(values.length<min||values.length>max||values.some(n=>n>cap))throw Error('Raw dice outside receipt limits.');
  dice[m[1]]=m[1]==='guidance'||m[1]==='bless'||m[1]==='tacticalMind'?values[0]:values;
 }
 receipt.playerDice=dice;return receipt;
}
