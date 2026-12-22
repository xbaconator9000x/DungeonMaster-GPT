// Fictional characters entering through the real reviewed SRD flow.
import { engine } from '../engine.mjs';
import { waypostDemo } from '../web/waypost-demo.mjs';
import { writeSave } from '../save-store.mjs';
const e=engine(()=>0.99);
export function create(file,name,cls){
 let s=waypostDemo(e);s.srdCreation={step:'identity'};
 const execute=cmd=>{s=e.resolve(s,{id:'creation-'+s.revision,expectedRevision:s.revision,playerApproved:true,...cmd}).state;};
 const pick=(step,value)=>execute({type:'srdCreationStep',step,value});
 pick('identity',{name,class:cls,species:'dwarf',background:'criminal'});
 pick('scores',{method:'standard',scores:cls==='fighter'?{str:15,dex:12,con:13,int:8,wis:14,cha:10}:{str:12,dex:15,con:13,int:8,wis:14,cha:10},boosts:{dex:1,con:2}});
 pick('training',{size:'medium',skills:cls==='fighter'?['athletics','insight']:['acrobatics','insight','perception','persuasion'],
  languages:['elvish','gnomish'],features:{class:cls==='fighter'?{fightingStyle:'defense',masteries:['longsword','greatsword','mace']}:{expertise:['stealth','perception'],extraLanguage:'orc',masteries:['dagger','shortbow']}}});
 pick('gear',{classPackage:'cash',backgroundPackage:'cash',purchases:[{id:'dagger',qty:1}],weapon:'dagger'});
 execute({type:'finalizeSRDCharacter'});
 s.actors.pc.known.push({fact:'SECRET_OTHER_CAMPAIGN'});
 writeSave(file,s,{create:true});
}
