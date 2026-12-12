import {engine} from './engine.mjs';
function tests(engine){
 const e=engine(()=>0.95);let s=e.demo(),n=0;
 function assert(x,m){if(!x)throw Error(m);n++}
 function run(type,extra={}){const r=e.resolve(s,{id:"t"+(s.revision+1),expectedRevision:s.revision,type,...extra});s=r.state;return r.details}
 function reject(type,extra={}){const before=JSON.stringify(s);let rejected=false;try{e.resolve(s,{id:"bad",expectedRevision:s.revision,type,...extra})}catch{rejected=true}assert(rejected&&JSON.stringify(s)===before,"must reject transaction")}
 assert(s.revision===0,"initial");
 run("start",{participants:["pc","raider"]});assert(s.combat.order[0]==="pc","initiative");
 reject("attack",{actor:"pc",target:"raider"});
 reject("move",{actor:"pc",path:[{x:5,y:5}]});
 run("move",{actor:"pc",path:[{x:3,y:5},{x:4,y:5},{x:5,y:5},{x:6,y:5}]});assert(s.combat.economy.move===5,"terrain movement");
 const r=run("attack",{actor:"pc",target:"raider"});assert(r.critical&&s.actors.raider.hp===0,"critical kill");
 reject("attack",{actor:"pc",target:"raider"});
 run("endCombat");run("reward",{actor:"pc",xp:50,gold:8,reason:"raider"});run("quest",{quest:"tollhouse",progress:1,status:"completed"});
 run("travel",{location:"Briarwatch",minutes:1500});assert(s.clock.day===2&&s.clock.minute===600,"calendar");
 run("knowledge",{actor:"mira",fact:"raider defeated",source:"witness"});assert(s.actors.pc.known.length===0,"knowledge separate");
 run("potion",{actor:"pc"});assert(s.actors.pc.inventory[0].qty===1,"potion consumption");
 const loaded=JSON.parse(JSON.stringify(s));assert(JSON.stringify(e.hud(loaded))===JSON.stringify(e.hud(s)),"save/load");
 let stale=false;try{e.resolve(s,{id:"stale",expectedRevision:0,type:"journal",summary:"x",present:[]})}catch{stale=true}assert(stale,"stale revision rejected");
 assert(s.events.length===s.revision,"journal");
 return {assertions:n,revision:s.revision};
}
console.log(JSON.stringify(tests(engine)));

function extraTests(engine){
 const e=engine(()=>0.5);let s=e.demo(),n=0;function ok(v,m){if(!v)throw Error(m);n++}
 function go(type,extra={}){let r=e.resolve(s,{id:"x"+s.revision,expectedRevision:s.revision,type,...extra});s=r.state;return r.details}
 go("start",{participants:["pc","mira","aldric","nyssa","raider"]});
 while(s.combat.order[s.combat.index]!=="nyssa")go("endTurn",{actor:s.combat.order[s.combat.index]});
 const hits=go("cast",{actor:"nyssa",spell:"magic-missile",targets:["raider","raider","raider"]});ok(hits.hits[0].damage===12&&s.actors.raider.hp===0,"missile damage");ok(s.actors.nyssa.slots[1]===1,"slot");
 go("endCombat");s.actors.pc.hp=1;go("start",{participants:["aldric","pc"]});
 while(s.combat.order[s.combat.index]!=="aldric")go("endTurn",{actor:s.combat.order[s.combat.index]});
 const p=e.propose(s,"aldric");ok(p.spell==="healing-word","AI heal decision");const rr=e.resolve(s,p);s=rr.state;ok(s.actors.pc.hp===10&&s.actors.aldric.slots[1]===1,"heal");
 let refused=false;try{go("cast",{actor:"aldric",spell:"bless",targets:["aldric","pc"]})}catch{refused=true}ok(refused,"one slot per turn");
 go("endTurn",{actor:"aldric"});go("endTurn",{actor:"pc"});go("cast",{actor:"aldric",spell:"bless",targets:["aldric","pc"]});ok(s.actors.aldric.concentration.spell==="bless","concentration tracking");
 return {assertions:n,revision:s.revision};
}
console.log(JSON.stringify(extraTests(engine)));

function sourceTests(engine){
 const e=engine(()=>0.5),p=e.rulePolicy();let s=e.demo(),n=0;
 const ok=(b,m)=>{if(!b)throw Error(m);n++};
 const rejects=(fn,m)=>{let fail=false;try{fn()}catch{fail=true}ok(fail,m)};
 ok(Object.keys(p.books).length>=20,"source catalog");
 ok(p.select(s.rules,"class:artificer").required==="efoa","revised artificer priority");
 let profile=p.defaultProfile();
 profile.options.push({key:"class:artificer",name:"Artificer",source:"tce",version:"2020",locator:"class chapter",compatibility:"adapted-legacy",status:"manual-verified"});
 ok(p.select(profile,"class:artificer").status==="reference-required","older artificer cannot replace new");
 profile.options.push({key:"class:artificer",name:"Artificer",source:"efoa",version:"2025",locator:"class chapter",compatibility:"2024",status:"manual-verified"});
 ok(p.select(profile,"class:artificer").option.source==="efoa","new version wins");
 ok(p.select(profile,"class:artificer").status==="manual-only","no false implementation");
 let bad=JSON.parse(JSON.stringify(profile));bad.options[1].status="implemented";rejects(()=>p.validateProfile(bad),"cannot self-declare supported");
 bad=JSON.parse(JSON.stringify(profile));bad.enabled=bad.enabled.filter(x=>x!=="srd");rejects(()=>p.validateProfile(bad),"core required");
 const input={name:"Test",class:"fighter",species:"human",background:"soldier",method:"standard",scores:{str:15,dex:14,con:13,int:8,wis:10,cha:12},boosts:{str:2,con:1}};
 const draft=e.characterDraft(input);ok(draft.scores.str===17&&draft.mods.str===3&&draft.maxHp===12,"derived character scores");
 ok(draft.originFeat==="Savage Attacker"&&!draft.readyForPlay,"draft not final");
 rejects(()=>e.characterDraft({...input,boosts:{wis:2,str:1}}),"illegal background boost");
 rejects(()=>e.characterDraft({...input,scores:{...input.scores,str:14}}),"invalid standard array");
 rejects(()=>e.characterDraft({...input,method:"point-buy",scores:{str:15,dex:15,con:15,int:15,wis:15,cha:15}}),"overspend");
 function go(type,extra){let r=e.resolve(s,{id:"source-"+s.revision,expectedRevision:s.revision,type,...extra});s=r.state}
 rejects(()=>go("draftCharacter",{input}),"player approval required");
 go("draftCharacter",{input,playerApproved:true});ok(s.characterDraft.name==="Test"&&s.actors.pc.name==="Player","draft preserves PC");
 go("rulesProfile",{profile,playerApproved:true});ok(s.rules.options.length===2,"persistent sources");
 go("relationship",{actor:"mira",target:"pc",delta:3,reason:"helped companion"});ok(s.actors.mira.relationships.pc.trust===3&&!s.actors.pc.relationships.mira,"relationship directional");
 go("start",{participants:["pc","raider"]});rejects(()=>go("rulesProfile",{profile,playerApproved:true}),"no changes mid-combat");
 ok(e.validate(JSON.parse(JSON.stringify(s))).revision===s.revision,"reload source state");
 const legacy=e.demo();delete legacy.rules;ok(e.validate(legacy).revision===0,"old saves accepted");
 return {assertions:n,revision:s.revision};
}
console.log(JSON.stringify(sourceTests(engine)));

function reactionTests(engine){
 const e=engine(()=>0.5);let s=e.demo(),n=0;
 const ok=(v,m)=>{if(!v)throw Error(m);n++};
 function go(type,extra={}){const r=e.resolve(s,{type,id:"r-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details}
 function reject(type,extra={}){const before=JSON.stringify(s);let refused=false;try{go(type,extra)}catch{refused=true}ok(refused&&JSON.stringify(s)===before,"expected atomic rejection")}
 s.actors.pc.pos={x:6,y:5};s.actors.pc.ac=10;go("start",{participants:["pc","raider"]});
 go("move",{actor:"pc",path:[{x:5,y:5},{x:4,y:5}]});ok(s.combat.pending.reactors[0]==="raider"&&s.actors.pc.pos.x===6,"before movement");
 reject("endTurn",{actor:"pc"});reject("opportunity",{actor:"pc",choice:"attack"});
 s=JSON.parse(JSON.stringify(s));const p=e.propose(s,"raider");ok(p.type==="opportunity","NPC reaction proposal");
 const d=go("opportunity",{actor:"raider",choice:"attack"});ok(d.attack.hit&&s.actors.pc.hp===8,"reaction damage");ok(s.actors.pc.pos.x===4&&s.combat.economy.move===15&&!s.combat.pending,"queued movement resumes");ok(!s.combat.reactions.raider,"reaction consumed");
 go("endTurn",{actor:"pc"});ok(s.combat.reactions.raider,"reaction refresh at next turn");
 go("move",{actor:"raider",path:[{x:6,y:5},{x:5,y:5}]});go("move",{actor:"raider",path:[{x:6,y:5}]});ok(s.combat.pending.reactors[0]==="pc","player reaction window");let blocked=false;try{e.propose(s,"pc")}catch{blocked=true}ok(blocked,"no automatic PC reaction");
 go("opportunity",{actor:"pc",choice:"decline"});ok(s.combat.reactions.pc&&s.actors.raider.pos.x===6,"decline preserves reaction");
 go("endTurn",{actor:"raider"});go("dodge",{actor:"pc"});ok(s.actors.pc.dodging,"dodge tracked");
 const save=go("savingThrow",{actor:"pc",ability:"dex",dc:10,reason:"test hazard"});ok(save.mode===1&&save.dice.length===2,"dodge dex save advantage");
 go("endTurn",{actor:"pc"});go("move",{actor:"raider",path:[{x:5,y:5}]});const attack=go("attack",{actor:"raider",target:"pc"});ok(attack.mode===-1&&attack.dice.length===2,"dodge attack disadvantage");
 go("endTurn",{actor:"raider"});ok(!s.actors.pc.dodging,"dodge expires");
 go("disengage",{actor:"pc"});go("move",{actor:"pc",path:[{x:3,y:5}]});ok(!s.combat.pending&&s.actors.pc.pos.x===3,"disengage prevents opportunity");
 return {assertions:n,revision:s.revision};
}
console.log(JSON.stringify(reactionTests(engine)));

function mechanicsTests(engine){
 const e=engine(()=>0.5);let s=e.demo(),n=0;const ok=(b,m)=>{if(!b)throw Error(m);n++};
 function go(type,extra={}){const r=e.resolve(s,{type,id:"m-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details}
 function reject(type,extra={}){const before=JSON.stringify(s);let bad=false;try{go(type,extra)}catch{bad=true}ok(bad&&JSON.stringify(s)===before,"atomic rejection")}
 const draft={name:"Art",class:"artificer",species:"human",background:"sage",method:"standard",scores:{str:8,dex:14,con:13,int:15,wis:12,cha:10},boosts:{int:2,con:1}};
 go("draftCharacter",{input:draft,playerApproved:true});ok(s.characterDraft.source==="efoa"&&s.characterDraft.mods.int===3&&s.characterDraft.subclassOptions.length===5&&!s.characterDraft.readyForPlay,"Artificer draft");
 go("grantItem",{actor:"pc",item:"healing-potion",qty:2,dmApproved:true,reason:"loot"});ok(s.actors.pc.inventory[0].qty===4,"grant");
 go("transferItem",{actor:"pc",target:"mira",item:"healing-potion",qty:1,playerApproved:true});ok(s.actors.pc.inventory[0].qty===3&&s.actors.mira.inventory[0].qty===1,"transfer");
 reject("transferItem",{actor:"pc",target:"mira",item:"healing-potion",qty:99,playerApproved:true});
 s.actors.pc.pos={x:6,y:5};s.actors.pc.class="fighter";s.actors.pc.resources={secondWind:{current:2,max:2}};s.actors.pc.hp=2;s.actors.raider.resistances=["slashing"];
 go("start",{participants:["pc","raider"]});go("secondWind",{actor:"pc"});ok(s.actors.pc.hp===9&&s.actors.pc.resources.secondWind.current===1,"second wind");reject("secondWind",{actor:"pc"});
 const hit=go("attack",{actor:"pc",target:"raider"});ok(hit.rawDamage===7&&hit.damage===3&&s.actors.raider.hp===8,"resistance floor");
 go("condition",{actor:"raider",condition:"restrained",change:"apply",dmApproved:true,reason:"fixture"});go("endTurn",{actor:"pc"});ok(s.combat.economy.move===0,"restrained speed");reject("move",{actor:"raider",path:[{x:8,y:5}]});
 const save=go("savingThrow",{actor:"raider",ability:"dex",dc:10,reason:"fixture"});ok(save.mode===-1,"restrained dex saves");
 go("condition",{actor:"raider",condition:"paralyzed",change:"apply",dmApproved:true,reason:"fixture"});ok(go("savingThrow",{actor:"raider",ability:"str",dc:10,reason:"fixture"}).automaticFailure,"paralyzed automatic fail");reject("attack",{actor:"raider",target:"pc"});
 go("endTurn",{actor:"raider"});const crit=go("attack",{actor:"pc",target:"raider"});ok(crit.critical&&crit.dice.length===1===false&&crit.damageDice.length===2,"paralyzed auto critical");
 go("endCombat",{dmReason:"test encounter ends"});go("shortRest",{actor:"pc",dice:0});ok(s.actors.pc.resources.secondWind.current===2,"short rest recovery");
 go("knowledge",{actor:"mira",fact:"secret",source:"private witness"});ok(!Object.hasOwn(e.hud(s).party.find(a=>a.id==="mira"),"known"),"HUD conceals private knowledge");
 return {assertions:n,revision:s.revision};
}
console.log(JSON.stringify(mechanicsTests(engine)));

function starterTests(engine){
 const e=engine(()=>0.5);let s=e.demo(),n=0;const ok=(b,m)=>{if(!b)throw Error(m);n++};
 const input={name:"Rowan",class:"fighter",species:"human",background:"soldier",method:"standard",scores:{str:15,dex:14,con:13,int:8,wis:10,cha:12},boosts:{str:2,con:1}};
 const choices={classSkills:["perception","survival"],humanSkill:"medicine",size:"medium",style:"defense",humanFeat:"tough",equipment:"sword-and-board",languages:["dwarvish","elvish"],gamingSet:"dice-set"};
 function go(type,extra={}){const r=e.resolve(s,{type,id:"starter-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details}
 go("draftCharacter",{input,playerApproved:true});go("finalizeStarter",{input,choices,playerApproved:true});ok(s.actors.pc.characterFinalized&&s.actors.pc.hp===14&&s.actors.pc.ac===19&&s.actors.pc.attack.bonus===5,"finalization");
 ok(s.actors.pc.skills.length===5&&s.characterDraft===null,"skills and draft consumed");
 s.actors.raider.pos={x:3,y:5};go("start",{participants:["pc","raider"]});const hit=go("attack",{actor:"pc",target:"raider"});ok(hit.hit&&s.actors.raider.sapUntil.actor==="pc","sap applied");
 s=JSON.parse(JSON.stringify(s));go("endTurn",{actor:"pc"});const reply=go("attack",{actor:"raider",target:"pc"});ok(reply.mode===-1&&!s.actors.raider.sapUntil,"sap consumed");
 go("endTurn",{actor:"raider"});go("attack",{actor:"pc",target:"raider"});ok(s.actors.raider.hp===0,"enemy killed");go("endCombat");go("quest",{quest:"tollhouse",progress:1,status:"completed"});go("reward",{actor:"pc",xp:50,gold:8,reason:"tollhouse victory"});go("grantItem",{actor:"pc",item:"healing-potion",qty:1,reason:"recovered loot",dmApproved:true});go("shortRest",{actor:"pc",dice:0});
 const loaded=e.validate(JSON.parse(JSON.stringify(s)));ok(loaded.quests.tollhouse.status==="completed"&&loaded.actors.pc.xp===50&&loaded.actors.pc.gold===s.actors.pc.gold,"campaign progression");
 ok(JSON.stringify(e.hud(loaded))===JSON.stringify(e.hud(s)),"HUD resume");return {assertions:n,revision:s.revision};
}
console.log(JSON.stringify(starterTests(engine)));

function edgeTests(engine){
 const e=engine(()=>0.5);let s=e.demo(),n=0;const ok=(b,m)=>{if(!b)throw Error(m);n++};function go(type,extra={}){const r=e.resolve(s,{type,id:"edge-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details}
 s.actors.pc.pos={x:6,y:5};s.actors.pc.ac=10;s.actors.pc.attack.mastery="sap";s.actors.raider.hp=100;s.actors.raider.maxHp=100;
 go("start",{participants:["pc","raider"]});go("attack",{actor:"pc",target:"raider"});go("endTurn",{actor:"pc"});
 go("condition",{actor:"raider",condition:"poisoned",change:"apply",reason:"test",dmApproved:true});const hit=go("attack",{actor:"raider",target:"pc",mode:1});ok(hit.mode===0&&hit.dice.length===1,"advantage and multiple disadvantage cancel");
 go("endTurn",{actor:"raider"});go("endCombat",{dmReason:"reset test"});s.actors.pc.hp=0;s.actors.pc.death.success=1;s.actors.raider.conditions=[];go("start",{participants:["raider","mira"]});while(s.combat.order[s.combat.index]!=="raider")go("endTurn",{actor:s.combat.order[s.combat.index]});const out=go("attack",{actor:"raider",target:"pc"});ok(out.critical&&s.actors.pc.death.failure===2&&s.actors.pc.death.success===1,"unconscious target critical and death saves retained");
 return {assertions:n,revision:s.revision};
}
console.log(JSON.stringify(edgeTests(engine)));

function campaignTests(engine){
 const e=engine(()=>0.5);let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};
 const profile={voice:"Clipped",worldview:"Duty matters",motive:"Find missing brother",fear:"Failure",boundary:"No harm to prisoners",flaw:"Stubborn",values:["loyalty","justice"],goals:["Find brother"]};
 const room=(id,name)=>({id,name,kind:"dungeon",width:8,height:6,scaleFeet:5,walls:[],difficult:[],terrain:[{x:1,y:1,type:"stone"},{x:4,y:4,type:"mud"}],features:[{id:"hidden-chest",kind:"chest",label:"Secret chest",x:4,y:4,hidden:true}],discovered:[{x:1,y:1}],links:[]});
 const a=room("hall","Hall"),b=room("crypt","Crypt");a.links.push({to:"crypt",label:"Stairs",hidden:false});
 const spec={id:"test-campaign",title:"Vault",premise:"Explore the vault",config:{...e.defaultConfig(),genre:"dungeon-crawler",xpDistribution:"equal-party",skillCheckXP:25},maps:[a,b],startMap:"hall",player:{name:"Hero",pos:{x:1,y:1}},companions:[{id:"ally",name:"Ally",pos:{x:2,y:1},profile}]};
 let s=e.newCampaign(spec);const go=(type,extra={})=>{const r=e.resolve(s,{type,id:"c-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};
 const reject=(type,extra)=>{let bad=false;const before=JSON.stringify(s);try{go(type,extra)}catch{bad=true}ok(bad&&JSON.stringify(s)===before,"reject "+type)};
 ok(s.config.genre==="dungeon-crawler"&&s.revision===0,"new campaign");ok(!e.hud(s).map.features.length&&e.hud(s).map.terrain.length===1,"fog projection");
 go("check",{actor:"pc",ability:"str",dc:5,challengeId:"door",meaningful:true});ok(s.actors.pc.xp===25&&s.actors.ally.xp===25,"equal award");
 go("check",{actor:"pc",ability:"str",dc:5,challengeId:"door",meaningful:true});ok(s.actors.pc.xp===25,"no farming");
 go("reward",{actor:"pc",xp:275,awardId:"quest-one",reason:"quest"});ok(s.progress.pendingLevels.pc===2&&s.progress.pendingLevels.ally===2&&s.actors.pc.level===1,"pending level not automatic");
 reject("configure",{config:{...s.config,progression:"milestone"}});
 go("configure",{config:{...s.config,progression:"milestone",rulings:"strict"},playerApproved:true});reject("reward",{actor:"pc",xp:10,awardId:"no-xp",reason:"quest"});
 go("milestone",{milestoneId:"vault",reason:"quest completed",recipients:["pc"],dmApproved:true});ok(s.progress.pendingLevels.pc===3&&s.progress.pendingLevels.ally===2,"individual milestone");reject("milestone",{milestoneId:"vault",reason:"repeat",dmApproved:true});
 reject("enterMap",{mapId:"crypt",positions:{pc:{x:1,y:1}},minutes:2});go("enterMap",{mapId:"crypt",positions:{pc:{x:1,y:1},ally:{x:2,y:1}},minutes:2,playerApproved:true});ok(s.activeMap==="crypt"&&s.clock.minute===542,"map transition");
 go("revealMap",{cells:[{x:4,y:4}],dmApproved:true});ok(!e.hud(s).map.features.length,"secret not exposed by terrain reveal");go("revealFeature",{feature:"hidden-chest",dmApproved:true});ok(e.hud(s).map.features[0].id==="hidden-chest","reveal feature");
 go("npcProfile",{npcId:"ally",name:"Ally",profile,dmApproved:true});go("conflict",{conflictId:"prisoner",parties:["pc","ally"],cause:"Prisoner decision",consequence:"Ally refuses",status:"active",dmApproved:true});ok(s.world.conflicts.prisoner.status==="active"&&!e.hud(s).party[1].profile,"secret profile");
 reject("ruling",{intent:"Swing chandelier",decision:"allow",reason:"creative",ruleReference:"DM discretion",dmApproved:true});go("ruling",{intent:"Swing chandelier",decision:"conditional",reason:"plausible",ruleReference:"DM discretion",conditions:"Athletics DC 12",playerApproved:true,dmApproved:true});ok(s.world.rulings.length===1&&s.world.rulings[0].conditions==="Athletics DC 12","ruling logged");
 const saved=JSON.parse(JSON.stringify(s));ok(JSON.stringify(e.hud(saved))===JSON.stringify(e.hud(s)),"resume");const other=e.newCampaign({...spec,id:"other"});ok(other.revision===0&&other.actors.pc.xp===0,"independent campaigns");return {assertions:n,revision:s.revision}
}
console.log(JSON.stringify(campaignTests(engine)));

function mapTests(engine){
 const e=engine(()=>0.5);let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};
 const profile={voice:"Dry",worldview:"Order",motive:"Pay debt",fear:"Water",boundary:"No killing captives",flaw:"Pride",values:["honour","duty"],goals:["Return home"]};
 const m={id:"bridge",name:"Bridge & Gate",kind:"battlefield",width:8,height:6,scaleFeet:5,walls:[{x:0,y:0}],difficult:[{x:3,y:2}],terrain:[{x:3,y:2,type:"rubble"},{x:4,y:2,type:"water"},{x:6,y:5,type:"lava"}],features:[{id:"gate",label:"Oak door",kind:"door",x:2,y:2,hidden:false},{id:"secret",label:"SECRET TREASURE",kind:"chest",x:6,y:5,hidden:true}],discovered:[{x:0,y:0},{x:1,y:2},{x:2,y:2},{x:3,y:2},{x:4,y:2}],links:[]};
 let s=e.newCampaign({id:"bridge-test",title:"Bridge",premise:"Cross the bridge",maps:[m],startMap:"bridge",player:{name:"PC",pos:{x:1,y:2}},companions:[{id:"ally",name:"Ally",pos:{x:1,y:3},profile}]});
 const go=(type,extra={})=>{const r=e.resolve(s,{type,id:"map-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};
 const enemy={id:"guard",name:"Gate guard",pos:{x:4,y:2},hp:10,ac:12,speed:30,ability:{str:2,dex:0,con:1,int:0,wis:0,cha:0},attack:{name:"Club",bonus:4,dice:1,sides:4,mod:2,range:5,type:"bludgeoning"}};
 go("spawnEncounter",{enemies:[enemy],dmApproved:true});ok(s.actors.guard.hp===10&&s.actors.guard.mapId==="bridge","spawned");go("start",{participants:["pc","ally","guard"]});
 const view=e.hud(s).map,svg=e.renderMap(view);ok(svg.startsWith("<svg")&&svg.endsWith("</svg>"),"valid SVG wrapper");ok(svg.includes("Bridge &amp; Gate")&&svg.includes("Oak door")&&svg.includes("Gate guard"),"escaped labels and visible features");ok(!svg.includes("SECRET TREASURE")&&!svg.includes("#bd5436"),"hidden map data excluded");
 const simple=e.renderMap({...view,detail:"simple"});ok(simple.length<svg.length,"simple mode cheaper");
 while(s.combat.order[s.combat.index]!=="pc")go("endTurn",{actor:s.combat.order[s.combat.index]});go("move",{actor:"pc",path:[{x:2,y:3}]});ok(e.hud(s).map.discovered.some(p=>p.x===2&&p.y===3),"movement discovery");ok(e.renderMap(e.hud(JSON.parse(JSON.stringify(s))).map)===e.renderMap(e.hud(s).map),"deterministic map across save");
 return {assertions:n,revision:s.revision}
}
console.log(JSON.stringify(mapTests(engine)));

function tacticalTests(engine){
 const e=engine(()=>0.5);let n=0;const ok=(b,m)=>{if(!b)throw Error(m);n++};const m={id:"fort",name:"Fort",kind:"battlefield",width:9,height:7,scaleFeet:5,walls:[{x:4,y:0},{x:4,y:1},{x:4,y:2}],difficult:[{x:2,y:4}],terrain:[],features:[],discovered:[],links:[],elevation:[{x:6,y:4,z:5},{x:7,y:4,z:10},{x:7,y:5,z:10}],connectors:[{from:{x:5,y:4},to:{x:6,y:4},kind:"stairs"},{from:{x:6,y:4},to:{x:7,y:4},kind:"stairs"}],obstacles:[{id:"glass",x:4,y:4,height:8,blocksMove:true,blocksSight:false,blocksEffect:true,hidden:false},{id:"low",x:3,y:5,height:4,blocksMove:true,blocksSight:false,blocksEffect:true,hidden:false}]};
 for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++)m.discovered.push({x,y});
 let s=e.newCampaign({id:"fort-test",title:"Fort",premise:"Test",maps:[m],startMap:"fort",player:{name:"PC",pos:{x:1,y:4}},companions:[],config:{...e.defaultConfig(),heightRule:"bg3"}});
 const go=(type,extra={})=>{const r=e.resolve(s,{type,id:"tac-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};
 const guard={id:"guard",name:"Guard",pos:{x:5,y:4},hp:30,ac:10,speed:30,ability:{str:2,dex:0,con:1,int:0,wis:0,cha:0},attack:{name:"Bow",bonus:4,dice:1,sides:6,mod:2,range:80,type:"piercing",melee:false}};
 go("spawnEncounter",{enemies:[guard],dmApproved:true});go("start",{participants:["pc","guard"]});ok(s.combat.order[0]==="pc","initiative");
 const path=e.planPath(s,"pc",{x:3,y:4});ok(path.reachable&&path.cost===10&&path.path.every(p=>!(p.x===2&&p.y===4)),"path avoids difficult terrain");
 ok(!e.planPath(s,"pc",{x:4,y:4}).reachable,"glass collision");ok(e.coverBetween(s,{x:1,y:4},{x:5,y:4}).total&&e.coverBetween(s,{x:1,y:4},{x:5,y:4}).visible,"glass effect vs visibility");
 ok(e.coverBetween(s,{x:1,y:1},{x:6,y:1}).total&&!e.coverBetween(s,{x:1,y:1},{x:6,y:1}).visible,"wall occludes");ok(e.coverBetween(s,{x:1,y:5},{x:5,y:5}).cover>=2,"low wall cover");
 go("moveTo",{actor:"pc",destination:{x:3,y:4}});ok(s.actors.pc.pos.x===3&&s.combat.economy.move===20,"path applied");
 go("endCombat",{dmReason:"test"});s.actors.pc.pos={x:5,y:5};s.actors.guard.pos={x:1,y:5};const route=e.planPath(s,"pc",{x:7,y:5});ok(route.reachable&&route.path.some(p=>p.x===6&&p.y===4),"stairs route");go("exploreTo",{actor:"pc",destination:{x:7,y:5},playerApproved:true});ok(e.elevation(s,s.actors.pc.pos)===10,"elevation applied");ok(e.distance3(s,{x:7,y:5},{x:6,y:5})===10,"vertical distance");
 s.actors.pc.attack={name:"Bow",bonus:4,dice:1,sides:6,mod:2,range:80,type:"piercing",melee:false};go("start",{participants:["pc","guard"]});const hit=go("attack",{actor:"pc",target:"guard"});ok(hit.heightBonus===2,"high ground bonus");
 ok(e.hud(s).map.elevation.length===3,"elevation projection");ok(e.validate(JSON.parse(JSON.stringify(s))).revision===s.revision,"save restore");return {assertions:n,revision:s.revision}
}
console.log(JSON.stringify(tacticalTests(engine)));

function visionTests(engine){
 const e=engine(()=>.5);let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};
 const m={id:"wall",name:"Wall test",kind:"battlefield",width:7,height:5,scaleFeet:5,walls:[{x:3,y:0},{x:3,y:1},{x:3,y:2},{x:3,y:3},{x:3,y:4}],difficult:[],terrain:[],features:[],discovered:[],links:[],visionRadius:30,elevation:[],obstacles:[]};
 let s=e.newCampaign({id:"vision-test",title:"Vision",premise:"Test",maps:[m],startMap:"wall",player:{name:"PC",pos:{x:1,y:2}},companions:[]});
 const view=e.hud(s).map;ok(view.visible.some(p=>p.x===3&&p.y===2),"near wall face visible");ok(!view.visible.some(p=>p.x===4&&p.y===2),"behind wall hidden");ok(!view.discovered.some(p=>p.x===4&&p.y===2),"hidden geometry not discovered");ok(e.renderMap(view).includes("Wall test"),"rendered vision");
 const demo=e.demo();ok(e.hud(demo).map.tokens.some(t=>t.id==="pc"),"legacy token projection");
 return {assertions:n,revision:s.revision}
}
console.log(JSON.stringify(visionTests(engine)));

function environmentTests(engine){
 const e=engine(()=>.5);let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};
 const m={id:"door-room",name:"Door room",kind:"battlefield",width:7,height:5,scaleFeet:5,walls:[],difficult:[],terrain:[],features:[],discovered:[],links:[],elevation:[{x:1,y:2,z:10},{x:2,y:2,z:10},{x:3,y:2,z:10}],obstacles:[{id:"door",kind:"door",open:false,locked:false,x:2,y:2,height:10,blocksMove:true,blocksSight:true,blocksEffect:true,hidden:false}]};for(let y=0;y<5;y++)for(let x=0;x<7;x++)m.discovered.push({x,y});
 let s=e.newCampaign({id:"doors",title:"Door",premise:"Test",maps:[m],startMap:m.id,player:{name:"PC",pos:{x:1,y:2}},companions:[]});const go=(type,extra={})=>{const r=e.resolve(s,{type,id:"env-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};const rejects=(type,extra)=>{const before=JSON.stringify(s);let bad=false;try{go(type,extra)}catch{bad=true}ok(bad&&JSON.stringify(s)===before,"atomic rejection")};
 ok(e.coverBetween(s,{x:1,y:2},{x:3,y:2}).total,"closed door total cover");ok(!e.planPath(s,"pc",{x:3,y:2}).reachable,"closed door blocks path");
 go("door",{actor:"pc",obstacle:"door",choice:"open",playerApproved:true});ok(!e.coverBetween(s,{x:1,y:2},{x:3,y:2}).total&&e.planPath(s,"pc",{x:3,y:2}).reachable,"open door restores path and effect");
 go("exploreTo",{actor:"pc",destination:{x:2,y:2},playerApproved:true});rejects("door",{actor:"pc",obstacle:"door",choice:"close",playerApproved:true});
 rejects("forcedDrop",{actor:"pc",destination:{x:2,y:3},reason:"knockback"});const fall=go("forcedDrop",{actor:"pc",destination:{x:2,y:3},reason:"resolved knockback",dmApproved:true});ok(fall.feet===10&&fall.damage===4&&s.actors.pc.hp===8&&s.actors.pc.conditions.includes("prone"),"fall damage and prone");
 ok(e.validate(JSON.parse(JSON.stringify(s))).maps[m.id].obstacles[0].open,"door persisted");
 return {assertions:n,revision:s.revision}
}
console.log(JSON.stringify(environmentTests(engine)));

function isoTests(engine){
 const e=engine(()=>.5);let n=0;const ok=(b,m)=>{if(!b)throw Error(m);n++};const m={name:"Tower & court",width:4,height:3,scaleFeet:5,fog:true,discovered:[{x:0,y:0},{x:1,y:0},{x:2,y:0}],visible:[{x:0,y:0},{x:1,y:0},{x:2,y:0}],elevation:[{x:1,y:0,z:10}],walls:[{x:2,y:0}],features:[{x:3,y:1,kind:"chest",label:"Secret",hidden:true}],tokens:[{name:"Player",control:"player",pos:{x:0,y:0}},{name:"Hidden guard",control:"enemy",pos:{x:3,y:1}}]};const svg=e.renderIsometric(m,{path:[{x:1,y:0}]});ok(svg.includes("Tower &amp; court"),"escaped title");ok(svg.includes("+10ft")&&svg.includes('data-x="1" data-y="0"'),"elevation and pick coordinates");ok(svg.includes("#a5e2a9"),"route highlight");ok(!svg.includes("Secret")&&!svg.includes("#b64c41"),"fog hides secrets and enemy");ok(svg===e.renderIsometric(JSON.parse(JSON.stringify(m)),{path:[{x:1,y:0}]}),"deterministic rendering");ok(e.renderIsometric(e.hud(e.demo()).map).includes("YOU"),"legacy map support");return {assertions:n,revision:0}
}
console.log(JSON.stringify(isoTests(engine)));

function assetTests(engine){
 const e=engine(()=>.5);let n=0;const ok=(b,m)=>{if(!b)throw Error(m);n++};const m={id:"kit",name:"Kit",kind:"battlefield",width:10,height:8,scaleFeet:5,walls:[],difficult:[],terrain:[],features:[],discovered:[],links:[],assets:[]};for(let y=0;y<8;y++)for(let x=0;x<10;x++)m.discovered.push({x,y});
 let s=e.newCampaign({id:"kit-test",title:"Kit",premise:"Test",maps:[m],startMap:"kit",player:{name:"PC",pos:{x:1,y:2}},companions:[]});
 const go=(type,extra={})=>{const r=e.resolve(s,{type,id:"asset-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};
 const rejects=(type,extra)=>{const before=JSON.stringify(s);let bad=false;try{go(type,extra)}catch{bad=true}ok(bad&&JSON.stringify(s)===before,"atomic rejection: "+type)};
 const place=(id,asset,x,y,extra={})=>({op:"place",id,placement:{id,asset,x,y,width:1,depth:1,height:10,rotation:0,hidden:false,...extra}});
 const edit=edits=>go("editScene",{edits,dmApproved:true,reason:"test layout"});
 rejects("editScene",{edits:[place("wall","stone-wall",2,2)],reason:"unapproved"});
 edit([place("wall","stone-wall",2,2,{depth:3}),place("door","doorway",2,1,{open:false,locked:false})]);ok(s.maps.kit.obstacles.length===4,"compiled geometry");
 ok(e.coverBetween(s,{x:1,y:2},{x:4,y:2}).total,"wall blocks effect");ok(!e.planPath(s,"pc",{x:2,y:2}).reachable,"wall collision");
 edit([{op:"transform",id:"wall",transform:{rotation:90,x:3,y:3}}]);ok(s.maps.kit.obstacles.some(o=>o.x===5&&o.y===3)&&!s.maps.kit.obstacles.some(o=>o.x===2&&o.y===2),"resize/rotate recomputes");
 rejects("editScene",{edits:[{op:"transform",id:"wall",transform:{x:9}}],dmApproved:true,reason:"bounds"});
 rejects("editScene",{edits:[place("bad","crate",1,2)],dmApproved:true,reason:"occupied"});
 go("door",{actor:"pc",obstacle:"asset-door-2-1",choice:"open",playerApproved:true});ok(s.maps.kit.assets.find(a=>a.id==="door").open,"door sync");
 edit([place("platform","platform",7,4,{width:2,depth:2}),place("stair","stairs",6,4,{height:5})]);ok(e.elevation(s,{x:7,y:4})===10&&s.maps.kit.connectors.length===2,"platform and stair geometry");
 edit([{op:"duplicate",id:"wall",newId:"wall-copy",x:3,y:0}]);ok(s.maps.kit.assets.length===5,"duplicate");
 edit([{op:"remove",id:"wall-copy"}]);ok(!s.maps.kit.obstacles.some(o=>o.assetId==="wall-copy"),"remove collision");
 rejects("editScene",{edits:[place("hidden","crate",0,0,{hidden:true}),place("overlap","crate",0,0)],dmApproved:true,reason:"overlap"});
 edit([place("hidden","crate",0,0,{height:4,hidden:true})]);ok(!e.hud(s).map.assets.some(a=>a.id==="hidden")&&!e.hud(s).map.obstacles.some(a=>a.assetId==="hidden"),"secret asset filtered");
 const saved=JSON.parse(JSON.stringify(s));ok(e.validate(saved).revision===s.revision,"save");
 saved.maps.kit.obstacles.find(o=>o.assetId==="wall").height=1;let bad=false;try{e.validate(saved)}catch{bad=true}ok(bad,"tampered geometry rejected");
 return {assertions:n,revision:s.revision}
}
console.log(JSON.stringify(assetTests(engine)));

function packTests(engine){
 const e=engine(()=>.5),p=e.rulePolicy(),pack=e.homebrewPacks()["artificer-expanded"];let n=0;const ok=(b,m)=>{if(!b)throw Error(m);n++};ok(pack.options.length===7&&pack.options.every(o=>o.status==="reference"),"seven source refs");ok(pack.options.at(-1).source==="rthw","reanimator provenance");const initial=p.defaultProfile(),enabled=e.applyHomebrewPack(initial,pack.id,true);ok(!initial.homebrewPacks&&enabled.enabled.includes("rthw"),"immutable enable");ok(e.artificerOptions(enabled).length===6,"all six subclasses");ok(e.artificerOptions(initial).length===5,"legacy defaults");ok(p.select(enabled,"subclass:artificer:reanimator").status==="review-required","no invented automation");ok(p.select(initial,"subclass:artificer:reanimator").status==="unavailable","source gating");ok(e.applyHomebrewPack(enabled,pack.id,true).options.length===7,"idempotent");const disabled=e.applyHomebrewPack(enabled,pack.id,false);ok(!disabled.homebrewPacks.length&&disabled.enabled.includes("rthw"),"disable leaves independent sources");ok(e.artificerOptions(disabled).length===5&&p.select(disabled,"subclass:artificer:reanimator").status==="reference-required","disabled pack managed references inactive");const independent=p.defaultProfile();independent.enabled.push("rthw");independent.options.push({...pack.options.at(-1)});const independentDisabled=e.applyHomebrewPack(e.applyHomebrewPack(independent,pack.id,true),pack.id,false);ok(e.artificerOptions(independentDisabled).includes("reanimator"),"independent option preserved");let state=e.demo();const go=(type,extra={})=>{const r=e.resolve(state,{type,id:"pack-"+state.revision,expectedRevision:state.revision,...extra});state=r.state;return r.details};let bad=false;try{go("homebrewPack",{pack:pack.id,enabled:true})}catch{bad=true}ok(bad,"approval required");go("homebrewPack",{pack:pack.id,enabled:true,playerApproved:true});go("draftCharacter",{playerApproved:true,input:{name:"Art",class:"artificer",species:"human",background:"sage",method:"standard",scores:{str:8,dex:14,con:13,int:15,wis:12,cha:10},boosts:{int:2,con:1}}});ok(state.characterDraft.subclassOptions.includes("reanimator")&&!state.characterDraft.readyForPlay,"draft recognizes pack");ok(e.validate(JSON.parse(JSON.stringify(state))).rules.homebrewPacks.includes(pack.id),"saved pack");return {assertions:n,revision:state.revision}
}
console.log(JSON.stringify(packTests(engine)));

function importTests(engine,fixture){
 const e=engine(()=>.5);let n=0;const ok=(b,m)=>{if(!b)throw Error(m);n++};let s=e.demo();const v=e.importSpec(fixture);ok(v.level===5&&v.mods.str===4&&!v.blockers.length,"normalization");
 const tryCmd=(extra)=>{try{return e.resolve(s,{type:"importCharacter",id:"import-"+s.revision,expectedRevision:s.revision,...extra})}catch{return null}};
 ok(e.importComparison(s,fixture).canInitialize,"initial preview");ok(!tryCmd({record:fixture,playerApproved:true}),"manual approval");ok(!tryCmd({record:{...fixture,hp:null},playerApproved:true,manualApproved:true}),"missing HP");const res=tryCmd({record:fixture,playerApproved:true,manualApproved:true});ok(!!res,"import committed");s=res.state;const a=s.actors.pc;ok(a.level===5&&a.hp===34&&a.hitDice===3&&a.proficiency===3,"progress imported");ok(a.attack.bonus===7&&a.saveModifiers.str===7&&a.importedFeatures.includes("Extra Attack"),"mechanics and reference");ok(!tryCmd({record:fixture,playerApproved:true,manualApproved:true}),"no overwrite");ok(!e.importComparison(s,fixture).canInitialize,"reimport preview only");ok(e.validate(JSON.parse(JSON.stringify(s))).actors.pc.inventory[0].attuned===false,"roundtrip");
 const d=e.ddbReview({data:{name:"Fictional",classes:[{level:3,definition:{name:"Fighter"}}],stats:[{id:1,value:15}],baseHitPoints:20,removedHitPoints:5,inventory:[{id:42,definition:{name:"Sword"},quantity:1,equipped:true,isAttuned:false}],classSpells:[],spells:{},feats:[]}});ok(d.baseScores.str===15&&d.rawHP.removed===5&&!d.readyForPlay,"DDB raw review");ok(d.inventory[0].externalId==="42"&&d.classes[0].name==="fighter","DDB fields");ok(e.importSpec({...fixture,classes:[{name:"fighter",level:3},{name:"wizard",level:2}]}).blockers.length>0,"mixed dice blocked");ok(e.homebrewPacks()["artificer-expanded"].category==="supplemental","classification");return {assertions:n,revision:s.revision}
}
console.log(JSON.stringify(importTests(engine,{"schema":"dmgpt-character-1","source":"manual-json","name":"Example Adventurer","classes":[{"name":"fighter","level":5,"subclass":"Champion"}],"species":"Human","background":"Soldier","scores":{"str":18,"dex":12,"con":14,"int":10,"wis":10,"cha":8},"saves":{"str":7,"dex":1,"con":5,"int":0,"wis":0,"cha":-1},"xp":6500,"hp":34,"maxHp":44,"tempHp":0,"ac":18,"speed":30,"gold":20,"attacks":[{"id":"longsword","name":"Longsword","bonus":7,"dice":1,"sides":8,"mod":4,"range":5,"type":"slashing","melee":true}],"spells":[],"features":["Extra Attack","Second Wind","Action Surge"],"skills":["Athletics","Perception"],"languages":["Common"],"slots":{},"maxSlots":{},"inventory":[{"id":"weapon:longsword","name":"Longsword","qty":1,"equipped":true,"attuned":false}],"hitDice":3,"initiative":1})));

function petTests(engine){
 const e=engine(()=>.5);let n=0,s=e.demo();const ok=(v,m)=>{if(!v)throw Error(m);n++},go=(type,extra={})=>{const r=e.resolve(s,{id:"pet-"+s.revision,expectedRevision:s.revision,type,...extra});s=r.state;return r.details},bad=(type,extra)=>{let rejected=false;const before=JSON.stringify(s);try{go(type,extra)}catch{rejected=true}ok(rejected&&JSON.stringify(s)===before,"reject "+type)};
 Object.assign(s.actors.pc,{class:"artificer",classes:[{name:"artificer",level:5,subclass:"Battle Smith"}],level:5,proficiency:3,ability:{str:1,dex:3,con:2,int:4,wis:0,cha:0},hitDice:5,inventory:[{id:"test-token",name:"Fictional magic token",qty:1,attuned:true,equipped:true}]});
 const pet={id:"construct",name:"Clockwork Test",kind:"steel-defender",pos:{x:3,y:5},hp:22,hitDice:2,repairUses:3};
 bad("registerPet",{owner:"pc",pet,playerApproved:true});go("registerPet",{owner:"pc",pet,playerApproved:true,dmApproved:true});ok(s.actors.construct.maxHp===30&&s.actors.construct.ac===16&&s.actors.construct.attack.mod===6,"linked stats");ok(e.playerControlled(s.actors.construct)&&e.hud(s).party.some(x=>x.id==="construct"&&x.pet.owner==="pc"),"separate sheet");
 go("petTransfer",{actor:"pc",target:"construct",item:"test-token",qty:1,direction:"give",playerApproved:true,dmApproved:true});ok(!s.actors.pc.inventory.length&&!s.actors.construct.inventory[0].attuned,"ownership transfer");go("petAttune",{actor:"construct",item:"test-token",attuned:true,reason:"Reviewed eligible item and rest",playerApproved:true,dmApproved:true});ok(s.actors.construct.inventory[0].attuned,"separate attunement");
 go("petUpgrade",{actor:"construct",name:"Test plating",description:"Reviewed cosmetic modification",reason:"test",playerApproved:true,dmApproved:true});ok(s.actors.construct.pet.upgrades[0].status==="manual","upgrade recorded");
 go("start",{participants:["pc","raider"]});ok(s.combat.order.join(",")==="pc,construct,raider","linked phase");go("endTurn",{actor:"pc"});bad("dash",{actor:"construct",playerApproved:true});bad("move",{actor:"construct",path:[{x:4,y:5}]});go("move",{actor:"construct",path:[{x:4,y:5}],playerApproved:true});let denied=false;try{e.propose(s,"construct")}catch{denied=true}ok(denied,"NPC cannot control owned pet");ok(go("endTurn",{actor:"construct",playerApproved:true}).defaultDodge,"automatic default dodge");go("endTurn",{actor:"raider"});
 go("commandPet",{actor:"pc",target:"construct",playerApproved:true});ok(!s.combat.economy.bonus,"owner bonus spent");go("endTurn",{actor:"pc"});const repair=go("petRepair",{actor:"construct",playerApproved:true});ok(repair.amount===14&&s.actors.construct.hp===30&&s.actors.construct.resources.repair.current===2,"repair uses owner mod");bad("petRepair",{actor:"construct",playerApproved:true});go("endTurn",{actor:"construct",playerApproved:true});go("endCombat",{dmReason:"test"});s.actors.pc.ability.int=5;go("syncPet",{actor:"construct",playerApproved:true,dmApproved:true});ok(s.actors.construct.ac===17&&s.actors.construct.attack.bonus===8,"refresh linked stats");ok(e.validate(JSON.parse(JSON.stringify(s))).actors.construct.inventory[0].attuned,"save roundtrip");return {assertions:n,revision:s.revision}
}
console.log(JSON.stringify(petTests(engine)));

function sharedTurnTests(engine){const e=engine(()=>.5);let s=e.demo(),n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++};Object.assign(s.actors.pc,{class:"artificer",classes:[{name:"artificer",level:5,subclass:"Battle Smith"}],level:5,hitDice:5,proficiency:3,ability:{str:1,dex:3,con:2,int:4,wis:0,cha:0}});const go=(type,extra={})=>{const r=e.resolve(s,{type,id:"shared-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};const focus=actor=>go("focusCompanion",{actor,playerApproved:true});go("registerPet",{owner:"pc",pet:{id:"test-pet",name:"Test",kind:"steel-defender",pos:{x:3,y:5},hp:30,hitDice:5,repairUses:3},dmApproved:true,playerApproved:true});go("start",{participants:["pc","raider"]});ok(s.combat.group.ids.length===2,"shared group");go("move",{actor:"pc",path:[{x:3,y:4}]});focus("test-pet");go("move",{actor:"test-pet",playerApproved:true,path:[{x:4,y:5}]});ok(s.combat.economy.move===30,"pet difficult terrain budget");focus("pc");ok(s.combat.economy.move===25,"owner budget preserved");go("commandPet",{actor:"pc",target:"test-pet",playerApproved:true});focus("test-pet");go("petRepair",{actor:"test-pet",playerApproved:true});focus("pc");ok(!s.combat.economy.bonus&&s.combat.economy.action,"owner bonus spent only");focus("test-pet");ok(!s.combat.economy.action&&s.combat.economy.move===30,"pet action not reset");go("endTurn",{actor:"test-pet",playerApproved:true});ok(s.combat.order[s.combat.index]==="pc","return to owner");let denied=false;try{focus("test-pet")}catch{denied=true}ok(denied,"closed actor cannot reenter");go("endTurn",{actor:"pc"});ok(s.combat.order[s.combat.index]==="raider"&&!s.combat.group,"advance group once");go("endTurn",{actor:"raider"});ok(s.combat.round===2&&s.combat.group.done.length===0,"reset once per round");ok(e.validate(JSON.parse(JSON.stringify(s))).combat.group.owner==="pc","persistent group");return {assertions:n,revision:s.revision}}
console.log(JSON.stringify(sharedTurnTests(engine)));

function defenderReactionTests(engine){let calls=0;const e=engine(()=>{calls++;return .5});let s=e.demo(),n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++},go=(type,extra={})=>{const r=e.resolve(s,{type,id:"deflect-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};Object.assign(s.actors.pc,{class:"artificer",classes:[{name:"artificer",level:5,subclass:"Battle Smith"}],level:5,hitDice:5,proficiency:3,ability:{str:1,dex:3,con:2,int:4,wis:0,cha:0}});s.actors.raider.pos={x:3,y:6};s.actors.raider.hp=s.actors.raider.maxHp=100;go("registerPet",{owner:"pc",pet:{id:"test-pet",name:"Test",kind:"steel-defender",pos:{x:3,y:5},hp:30,hitDice:5,repairUses:3},dmApproved:true,playerApproved:true});go("start",{participants:["pc","raider"]});go("attack",{actor:"pc",target:"raider"});ok(s.combat.economy.attacksRemaining===1,"extra attack");go("commandRend",{actor:"pc",target:"test-pet",playerApproved:true});ok(s.combat.economy.bonus&&s.combat.economy.attacksRemaining===0,"substitution spends attack not bonus");go("focusCompanion",{actor:"test-pet",playerApproved:true});let bad=false;try{go("petRepair",{actor:"test-pet",playerApproved:true})}catch{bad=true}ok(bad,"Rend-only command");go("attack",{actor:"test-pet",target:"raider",playerApproved:true});ok(!s.combat.economy.action,"Rend action spent");go("endTurn",{actor:"test-pet",playerApproved:true});go("endTurn",{actor:"pc"});const before=calls;const pending=go("attack",{actor:"raider",target:"pc"});ok(pending.pending.type==="deflect"&&calls===before,"pre-roll prompt");ok(e.validate(JSON.parse(JSON.stringify(s))).combat.pending.reactors[0]==="test-pet","persistent prompt");bad=false;try{go("deflectAttack",{actor:"test-pet",choice:"deflect"})}catch{bad=true}ok(bad&&calls===before,"explicit reaction choice");const r=go("deflectAttack",{actor:"test-pet",choice:"deflect",playerApproved:true});ok(r.deflected&&r.mode===-1&&!s.combat.reactions["test-pet"]&&!s.combat.pending,"reaction and disadvantage");go("endTurn",{actor:"raider"});ok(s.combat.reactions["test-pet"],"reaction refresh");return {assertions:n,revision:s.revision}}
console.log(JSON.stringify(defenderReactionTests(engine)));

function adventureTests(engine){const e=engine(()=>.5);let s=e.demo(),n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++};const go=(type,extra={})=>{const r=e.resolve(s,{type,id:"adventure-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};const bad=(type,extra)=>{const old=JSON.stringify(s);let denied=false;try{go(type,extra)}catch{denied=true}ok(denied&&old===JSON.stringify(s),"atomic reject "+type)};const d=e.adventureCatalog()["curse-of-strahd"];const pack={schema:"dmgpt-adventure-1",id:d.id,title:d.title,kind:"published",edition:d.edition,sourceUrl:d.url,version:"synthetic-test",entry:"a",nodes:[{id:"a",title:"Private synthetic section A",locator:"Synthetic test locator A",links:["b"],playerTitle:"Arrival"},{id:"b",title:"Private synthetic section B",locator:"Synthetic test locator B",links:["a"]}]};bad("attachAdventure",{pack,dmApproved:true,playerApproved:true});go("attachAdventure",{pack,dmApproved:true,playerApproved:true,authorizedSource:true});ok(!e.adventureGate(s).ready,"source gate");bad("advanceAdventure",{node:"b",dmApproved:true,playerApproved:true});bad("reviewAdventureNode",{locator:pack.nodes[0].locator,reason:"test",dmApproved:true});go("reviewAdventureNode",{locator:pack.nodes[0].locator,reason:"synthetic review only",dmApproved:true,sourceInspected:true});ok(e.adventureGate(s).ready,"review accepted");bad("advanceAdventure",{node:"a",dmApproved:true,playerApproved:true});go("adventureDiscovery",{discoveryId:"fact",text:"Public fact",dmApproved:true});go("adventureAdaptation",{kind:"rules",change:"synthetic conversion",reason:"test",dmApproved:true});bad("adventureAdaptation",{kind:"difficulty",change:"synthetic change",reason:"test",dmApproved:true});const publicView=JSON.stringify(e.hud(s).adventure);ok(publicView.includes("Public fact")&&!publicView.includes("Private synthetic")&&!publicView.includes("locator")&&!publicView.includes("conversion"),"spoiler projection");go("advanceAdventure",{node:"b",dmApproved:true,playerApproved:true});ok(!e.adventureGate(s).ready&&s.adventure.visited.length===2,"new scene requires review");ok(e.validate(JSON.parse(JSON.stringify(s))).adventure.current==="b","persist");ok(e.sourceCatalog().hgtmh2.kind==="third-party","third-party classification");return {assertions:n,revision:s.revision}}
console.log(JSON.stringify(adventureTests(engine)));

function exandriaTests(engine){const e=engine(()=>.5),p=e.rulePolicy();let n=0;const ok=(b,m)=>{if(!b)throw Error(m);n++};const initial=p.defaultProfile(),ids=["wildemount","taldorei-reborn","critical-role-blood-hunter"];let profile=initial;for(const id of ids)profile=e.applyHomebrewPack(profile,id,true);ok(profile.options.length===21,"all 21 references");ok(!initial.homebrewPacks,"immutable profiles");ok(p.select(profile,"subclass:fighter:echo-knight").status==="review-required","unreviewed official subclass");ok(p.select(profile,"class:blood-hunter").status==="review-required","no false Blood Hunter support");ok(e.homebrewPacks()["taldorei-reborn"].category==="third-party"&&e.sourceCatalog().egtw.kind==="setting","provenance");const off=e.applyHomebrewPack(profile,"wildemount",false);ok(p.select(off,"subclass:fighter:echo-knight").status==="reference-required","pack disabling");ok(p.select(off,"class:blood-hunter").status==="review-required","independent pack");ok(e.adventureCatalog()["frozen-sick"].availability==="public-reference","public reference");ok(e.adventureCatalog()["call-of-the-netherdeep"].source==="cotn"&&Object.keys(e.adventureCatalog()).length===7,"five additional adventures");ok(e.applyHomebrewPack(profile,"taldorei-reborn",true).options.length===21,"idempotence");return {assertions:n}}
console.log(JSON.stringify(exandriaTests(engine)));

function compatibilityTests(engine){const e=engine(),p=e.rulePolicy(),profile=e.applyHomebrewPack(e.applyHomebrewPack(p.defaultProfile(),"wildemount"),"taldorei-reborn");let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};const echo=p.compatibility(profile,"subclass:fighter:echo-knight","egtw");ok(echo.eligibility==="legacy-eligible"&&echo.registered&&echo.automation==="not-established","eligibility independent");ok(p.compatibility(profile,"subclass:cleric:moon","tcsr").eligibility==="third-party-eligible","opt-in third party");ok(p.compatibility(p.defaultProfile(),"subclass:cleric:moon","tcsr").eligibility==="source-disabled","source gate");ok(p.compatibility(profile,"subclass:sorcerer:aberrant-mind","tce").eligibility==="superseded","renamed replacement");ok(p.select(profile,"subclass:monk:way-of-four-elements").required==="phb24","alias lookup");ok(p.compatibility(profile,"spell:branding-smite","xge").canonical==="spell:shining-smite","renamed spell");ok(p.compatibility(profile,"class:artificer","tce").eligibility==="superseded","revised artificer");ok(p.compatibility(profile,"species:orc","mpmm").eligibility==="superseded","revised species");ok(p.compatibility(profile,"species:orc","srd").eligibility==="revised","SRD allowed");const a=p.legacyOrigin({background:{increases:["str","str","dex"]},chosenOriginFeat:"Alert",originFeatVerified:true,species:{increases:{str:2}}});ok(a.increases.str===2&&a.increases.dex===1&&a.ignoredSpeciesIncreases,"no double ASI");const b=p.legacyOrigin({background:{increases:["str","dex","wis"],feat:"Existing feat"}});ok(b.feat==="Existing feat"&&b.increases.wis===1,"retain granted feat");for(const v of [{background:{increases:["str","str","str"],feat:"Existing feat"}},{background:{increases:["str","dex","wis"],feat:"Existing feat"},chosenOriginFeat:"Alert"},{background:{increases:["str","dex","wis"]},chosenOriginFeat:"Unverified"}]){let denied=false;try{p.legacyOrigin(v)}catch{denied=true}ok(denied,"invalid origin conversion")}ok(JSON.stringify(p.legacySubclassLevels([1,2,6,14]).map(x=>x.earliest))==="[3,3,6,14]","early unlock floor only");ok(Object.keys(p.replacementIndex().required).length>=90,"expanded replacement registry");return {assertions:n}}
console.log(JSON.stringify(compatibilityTests(engine)));

function expandedCompatibilityTests(engine){const e=engine(()=>.5),p=e.rulePolicy(),profile=p.defaultProfile();let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};ok(Object.keys(p.referenceIndex()).length===1059,"all non-summon reference rows");ok(p.replacement("monster:goblin").catalogueId==="monster:goblin-warrior","monster rename");ok(p.replacement("magic-item:arrow-of-slaying").catalogueId==="magic-item:ammunition-of-slaying","item rename");ok(p.replacement("monster:orc").substitute==="monster:tough","substitute separate");ok(p.compatibility(profile,"monster:orc","mpmm").eligibility==="substitute-review","substitute not forced");ok(p.compatibility(profile,"monster:goblin","mpmm").eligibility==="replacement-review","legacy revised review");ok(p.compatibility(profile,"spell:fireball","xge").eligibility==="replacement-review","spell review");ok(p.compatibility(profile,"feat:alert","tce").eligibility==="superseded","feat supersession");ok(p.compatibility(profile,"spell:fireball","srd").eligibility==="revised","SRD source");const r={classes:[{name:"fighter",level:5,subclass:"Champion"}],species:"Human",background:"Soldier",spells:["Fireball"],inventory:[]};ok(e.characterRuleReview(profile,r).needs.length===0,"indexed character options");r.species="Oozekin";ok(e.characterRuleReview(profile,r).needs.length===1,"unknown species flagged");r.ruleRefs=[{key:"species:oozekin",source:"hgtmh2",locator:"reviewed section",review:"reviewed"}];let rejected=false;try{e.characterRuleReview(profile,r)}catch{rejected=true}ok(rejected,"disabled source rejects");profile.enabled.push("hgtmh2");ok(e.characterRuleReview(profile,r).needs.length===0,"enabled reviewed third party");let state=e.demo();const go=(type,extra)=>{let v=e.resolve(state,{type,id:"compat-"+state.revision,expectedRevision:state.revision,...extra});state=v.state;return v};rejected=false;try{go("grantItem",{actor:"pc",item:"bag-of-holding",qty:1,dmApproved:true,reason:"test",ruleRef:{key:"item:bag-of-holding",source:"tcsr",locator:"test",review:"reviewed"}})}catch{rejected=true}ok(rejected,"disabled loot source");go("grantItem",{actor:"pc",item:"bag-of-holding",qty:1,dmApproved:true,reason:"test",ruleRef:{key:"item:bag-of-holding",source:"srd",locator:"magic-item:bag-of-holding",review:"revised-srd"}});ok(state.actors.pc.inventory.at(-1).ruleRef.source==="srd","loot provenance saved");return {assertions:n}}
console.log(JSON.stringify(expandedCompatibilityTests(engine)));

function provenancePersistenceTests(engine){const e=engine(()=>.5),p=e.rulePolicy();let s=e.demo(),n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},go=(type,extra)=>{const r=e.resolve(s,{type,id:"prov-"+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};ok(p.compatibility(s.rules,"magic-item:bag-of-holding","srd").catalogueId==="magic-item:bag-of-holding","normalized kind");const profile=p.defaultProfile();profile.enabled.push("hgtmh2");go("rulesProfile",{profile,playerApproved:true});const ref={key:"item:test-item",source:"hgtmh2",locator:"synthetic source location",review:"reviewed"};go("grantItem",{actor:"pc",item:"test-item",qty:1,dmApproved:true,reason:"synthetic test",ruleRef:ref});go("transferItem",{actor:"pc",target:"mira",item:"test-item",qty:1,playerApproved:true});ok(s.actors.mira.inventory.at(-1).ruleRef.source==="hgtmh2","transfer retains provenance");let denied=false;try{go("rulesProfile",{profile:p.defaultProfile(),playerApproved:true})}catch{denied=true}ok(denied,"cannot disable source of owned tagged item");return {assertions:n}}
console.log(JSON.stringify(provenancePersistenceTests(engine)));

function reviewedPotionTests(){
 let calls=0;const e=engine(()=>{calls++;return .5}), ref={key:"gear:potion-of-healing",source:"srd",locator:"gear:potion-of-healing",review:"revised-srd"};
 let s=e.demo();
 const go=(type,cmd={})=>{const r=e.resolve(s,{id:"medicine-"+s.revision,expectedRevision:s.revision,type,actor:"pc",...cmd});s=r.state;return r.details};
 const reject=(type,cmd={})=>{const before=JSON.stringify(s),n=calls;let err;try{go(type,cmd)}catch(e){err=e}if(!err||JSON.stringify(s)!==before||calls!==n)throw Error("illegal potion should be rejected before any effect or RNG");};
 go("grantItem",{item:"potion-of-healing",qty:2,dmApproved:true,reason:"test SRD loot",ruleRef:ref});
 go("start",{participants:["pc","mira","raider"]});
 while(s.combat.order[s.combat.index]!=="pc")go("endTurn",{actor:s.combat.order[s.combat.index]});
 s.actors.mira.hp=0;s.actors.mira.death={success:0,failure:1,dead:false,stable:false};
 reject("potion",{item:"potion-of-healing",target:"raider"});
 reject("potion",{item:"potion-of-superior-healing"});
 const d=go("potion",{item:"potion-of-healing",target:"mira"});
 if(d.target!=="mira"||d.remaining!==1||d.healing!==8||d.hp!==8||s.actors.mira.death.failure!==0||s.combat.economy.bonus||!s.combat.economy.action||s.actors.pc.inventory[0].qty!==2)throw Error("open SRD potion administration did not preserve stock, roll, revival and bonus economy");
 reject("potion",{item:"potion-of-healing",target:"mira"});
 s=JSON.parse(JSON.stringify(s));
 if(e.validate(s).actors.pc.inventory.find(i=>i.id==="potion-of-healing").ruleRef.source!=="srd")throw Error("save lost potion provenance");
 s=e.demo();
 go("grantItem",{item:"potion-of-healing",qty:1,dmApproved:true,reason:"untagged potion"});
 reject("potion",{item:"potion-of-healing"});
 s.actors.pc.hp=11;
 const legacy=go("potion");
 if(legacy.hp!==12||legacy.healing!==1||legacy.remaining!==1)throw Error("legacy potion or max HP cap regressed");
 return 8;
}
console.log(JSON.stringify({reviewedPotionAssertions:reviewedPotionTests()}));

function reviewedHealersKitTests(){
 let rolls=0;const e=engine(()=>{rolls++;return .5});let s=e.demo();
 const go=(type,cmd={})=>{let r=e.resolve(s,{id:"kit-"+s.revision,expectedRevision:s.revision,actor:"pc",type,...cmd});s=r.state;return r.details};
 const reject=(type,cmd={})=>{const before=JSON.stringify(s),n=rolls;let err;try{go(type,cmd)}catch(x){err=x}if(!err||JSON.stringify(s)!==before||rolls!==n)throw Error("rejected kit command mutated state or rolled dice")};
 const ok=(v,msg)=>{if(!v)throw Error(msg)};
 reject("grantHealersKit",{kits:1,reason:"no approval"});
 const g=go("grantHealersKit",{kits:1,dmApproved:true,reason:"supplies"});
 ok(g.usesAdded===10&&g.remainingUses===10,"one kit must contain ten uses");
 reject("healersKit",{target:"mira"});
 go("start",{participants:["pc","mira","raider"]});
 while(s.combat.order[s.combat.index]!=="pc")go("endTurn",{actor:s.combat.order[s.combat.index]});
 s.actors.raider.hp=0;s.actors.raider.death={success:0,failure:1,dead:false,stable:false};
 reject("healersKit",{target:"raider"});
 s.actors.mira.hp=0;s.actors.mira.death={success:1,failure:2,dead:false,stable:false};
 const n=rolls,d=go("healersKit",{target:"mira"});
 ok(rolls===n&&d.hp===0&&d.remainingUses===9&&d.stable,"stabilization is not healing or a check");
 ok(!s.combat.economy.action&&s.combat.economy.bonus,"Utilize spends only the Action");
 ok(s.actors.mira.death.success===0&&s.actors.mira.death.failure===0&&s.actors.mira.death.stable,"stabilization resets death saves");
 reject("healersKit",{target:"mira"});
 s=JSON.parse(JSON.stringify(s));const stock=e.validate(s).actors.pc.inventory.find(x=>x.id==="healers-kit-use");
 ok(stock.qty===9&&stock.ruleRef.locator==="gear:healers-kit","uses and provenance must survive a save");
 s=e.demo();s.actors.mira.hp=0;
 go("grantItem",{item:"healers-kit",qty:1,dmApproved:true,reason:"unreviewed ordinary inventory"});
 reject("healersKit",{target:"mira"});
 go("grantHealersKit",{kits:1,dmApproved:true,reason:"reviewed supplies"});
 s.actors.mira.death={success:0,failure:3,dead:true,stable:false};
 reject("healersKit",{target:"mira"});
 s.actors.mira.death={success:0,failure:0,dead:false,stable:false};
 const field=go("healersKit",{target:"mira"});
 ok(field.stable&&field.hp===0&&s.combat===null,"stabilization works outside combat");
 return 11;
}
console.log(JSON.stringify({reviewedHealersKitAssertions:reviewedHealersKitTests()}));

function medicineFirstAidTests(){
 let rolls=0,values=[],fallback=.5,count=0;
 const e=engine(()=>{rolls++;return values.length?values.shift():fallback});let s=e.demo();
 const ok=(v,msg)=>{if(!v)throw Error(msg);count++};
 const go=(type,cmd={})=>{const r=e.resolve(s,{id:"first-aid-"+s.revision,expectedRevision:s.revision,actor:"pc",type,...cmd});s=r.state;return r.details};
 const aid=(cmd={})=>go("helpStabilize",{target:"mira",...cmd});
 const reject=(cmd={})=>{const before=JSON.stringify(s),n=rolls;let err;try{aid(cmd)}catch(e){err=e}ok(err&&JSON.stringify(s)===before&&rolls===n,"invalid attempt must preserve state and RNG")};
 const down=(a=s.actors.mira)=>{a.hp=0;a.death={success:1,failure:2,dead:false,stable:false}};
 const combat=()=>{go("start",{participants:["pc","mira","raider"]});while(s.combat.order[s.combat.index]!=="pc")go("endTurn",{actor:s.combat.order[s.combat.index]})};
 reject();
 down(s.actors.raider);reject({target:"raider"});
 down();reject({mode:2});reject({actor:"mira",target:"raider"});
 s.actors.mira.death.dead=true;reject();down();
 // Combat spends the Action even on failure; no stock or arbitrary caller proficiency.
 s=e.demo();combat();down();
 const inventory=JSON.stringify(s.actors.pc.inventory),death=JSON.stringify(s.actors.mira.death),n=rolls;
 values=[.4];
 const fail=aid({proficiency:2}); // 9 before modifiers
 ok(!fail.success&&fail.total===9&&fail.dc===10&&!fail.proficient&&rolls===n+1,"untrained check fails at 9; caller cannot inject proficiency");
 ok(!s.combat.economy.action&&s.combat.economy.bonus&&JSON.stringify(s.actors.mira.death)===death,"failure spends only Action and preserves death state");
 ok(JSON.stringify(s.actors.pc.inventory)===inventory,"first aid never consumes inventory");
 reject();
 // Wrong turn has no roll despite being in reach.
 go("endTurn");reject();
 s=e.demo();combat();down();
 s.actors.pc.skills=["Medicine"];s.actors.pc.ability.wis=1;s.actors.pc.conditions.push("poisoned");
 values=[.3,.95]; // disadvantage keeps 7; 7 + 1 Wisdom + 2 proficiency = 10
 const hit=aid();
 ok(hit.proficient&&hit.modifier===3&&hit.dice.length===2&&hit.value===7&&hit.total===10&&hit.success,"uses sheet Wisdom and Medicine proficiency with Poisoned disadvantage");
 ok(hit.stable&&hit.hp===0&&s.actors.mira.death.success===0&&s.actors.mira.death.failure===0,"success stabilizes without healing and clears death saves");
 ok(!s.combat.economy.action&&s.combat.economy.bonus,"successful Help consumes only the Action");
 s=e.validate(JSON.parse(JSON.stringify(s)));
 ok(s.actors.mira.death.stable&&s.actors.mira.hp===0,"stable unconscious state survives save");
 reject();
 // Loss of stability and a skipped death roll on a stable turn are not hand-set.
 const old=rolls;go("endTurn");while(s.combat.order[s.combat.index]!=="mira")go("endTurn",{actor:s.combat.order[s.combat.index]});
 ok(rolls===old&&s.actors.mira.death.stable,"a stable turn skips death saves");
 s=e.demo();down();s.actors.pc.conditions.push("incapacitated");reject();
 s=e.demo();down();values=[.45];
 const field=aid();
 ok(field.success&&field.total===10&&s.combat===null,"Medicine first aid works outside combat without kit");
 return count;
}
console.log(JSON.stringify({medicineFirstAidAssertions:medicineFirstAidTests()}));
