const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('web/dice-tray.html','utf8').match(/<script>([\s\S]+)<\/script>/)[1];
const saved=new Map();let seed=0;
function boot(){
 const nodes={};
 function element(){return {value:'',checked:false,hidden:false,disabled:false,attrs:{},children:[],textContent:'',append(...v){this.children.push(...v)},replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v},addEventListener(){},select(){}};}
 const get=id=>nodes[id]??(nodes[id]=element());
 Object.assign(get('mode'),{value:'normal'});get('modifier').value='6';get('guidance').checked=true;get('sides').value='4';get('count').value='1';get('customModifier').value='0';
 const context=vm.createContext({document:{getElementById:get,createElement:element,createElementNS:element},matchMedia:()=>({matches:true}),crypto:{getRandomValues(a){a[0]=++seed}},localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},navigator:{clipboard:{}},console});
 vm.runInContext(source,context);return get;
}
let $=boot();$('roll').onclick();const one=JSON.parse($('output').value);assert.deepEqual(one,{d20:[2],guidance:3,modifier:6,total:11});assert($('roll').disabled);$('roll').onclick();assert.equal(JSON.parse($('output').value).total,11);
$=boot();assert.equal(JSON.parse($('output').value).total,11);assert($('roll').disabled);
$('new').onclick();$('mode').value='advantage';$('guidance').checked=false;$('roll').onclick();const adv=JSON.parse($('output').value);assert.equal(adv.d20.length,2);assert.equal(adv.total,Math.max(...adv.d20)+6);
$('new').onclick();$('custom').onclick();$('sides').value='100';$('count').value='4';$('customModifier').value='3';$('roll').onclick();const custom=JSON.parse($('output').value);assert.equal(custom.dice.length,4);assert.equal(custom.total,custom.dice.reduce((a,b)=>a+b,3));assert.equal(custom.sides,100);
console.log('Dice tray logic: roll lock, reload, guidance, advantage and custom dice passed in DOM test harness.');
