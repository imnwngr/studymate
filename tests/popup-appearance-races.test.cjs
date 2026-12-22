'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
const drain=()=>new Promise(resolve=>setImmediate(resolve));
function setup({visualStyle=false}={}){
  const nodes=new Map(),pending=[],reads=[],writes=[],handlers=[];
  const startup=deferred(),styleBootstrap=deferred();let styleRead=false;const cache=new Map([['spark.appearance-mode','dark']]);
  const state={uiLanguage:'en',uiTheme:'light',uiBackdropColor:'#90adce',uiBackdropStrength:65,autoNext:false};
  function node(id){
    if(nodes.has(id))return nodes.get(id);
    const classes=new Set();
    const value={dataset:{},textContent:'',children:[],listeners:{},
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)},
      addEventListener:(event,fn)=>{value.listeners[event]=fn;},setAttribute(){},removeAttribute(){},
      append(...children){this.children.push(...children);},replaceChildren(){this.children=[];}};
    if(id==='scan')Object.defineProperty(value,'disabled',{set(disabled){if(!disabled)startup.resolve();}});
    nodes.set(id,value);return value;
  }
  const vars=new Map();
  const docRoot={dataset:{},style:{setProperty:(name,value)=>vars.set(name,value)}};
  node('status').querySelector=()=>node('status-message');
  const context=vm.createContext({URL,document:{documentElement:docRoot,body:node('body'),getElementById:node,querySelectorAll:()=>[],createElement:node,addEventListener(){}},localStorage:{getItem:key=>cache.get(key),setItem:(key,value)=>cache.set(key,value)},
    chrome:{runtime:{getManifest:()=>require('../manifest.json')},tabs:{query:async()=>[]},
      storage:{onChanged:{addListener:fn=>handlers.push(fn)},local:{
        get:async keys=>{reads.push([...keys]);if(visualStyle&&keys.includes('uiVisualStyle')&&!styleRead){styleRead=true;return styleBootstrap.promise;}if(keys.includes('uiLanguage')){const gate=deferred();pending.push(gate);return gate.promise;}return Object.fromEntries(keys.map(k=>[k,state[k]]));},
        set:async patch=>writes.push(patch),remove:async keys=>writes.push(keys)
      }}},console:{info(){}}
  });
  for(const file of [...(visualStyle?['visual-style.js']:[]),'i18n.js','appearance.js','core/site-registry.js','popup.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});
  const snapshot=()=>({language:context.SparkI18n.language,theme:docRoot.dataset.theme,color:vars.get('--wall-color'),strength:vars.get('--wall-strength')});
  const event=(patch,area='local')=>{Object.assign(state,patch);for(const listener of handlers)listener(Object.fromEntries(Object.entries(patch).map(([key,newValue])=>[key,{newValue}])),area);};
  return {context,pending,reads,writes,state,event,snapshot,startup:startup.promise,nodes,cache,styleBootstrap};
}
const light={uiLanguage:'en',uiTheme:'light',uiBackdropColor:'#00ff00',uiBackdropStrength:20};
const dark={uiLanguage:'vi',uiTheme:'dark',uiBackdropColor:'#ff0000',uiBackdropStrength:88};
const expectedDark={language:'vi',theme:'dark',color:'#ff0000',strength:'0.88'};

test('popup startup cannot overwrite a newer appearance update from Settings',async()=>{
  const h=setup();h.event(dark);assert.equal(h.pending.length,2);
  h.pending[1].resolve(dark);await drain();assert.deepEqual(h.snapshot(),expectedDark);
  h.pending[0].resolve(light);await h.startup;assert.deepEqual(h.snapshot(),expectedDark);
  assert.equal(vm.runInContext('state.autoNext',h.context),false);
  assert.equal(h.nodes.get('runtimeVersion').textContent,require('../manifest.json').version);
  assert.deepEqual(h.writes,[]);
});

test('popup commits only the newest coherent preference snapshot after rapid changes',async()=>{
  const h=setup();h.pending[0].resolve(light);await h.startup;
  h.event(light);h.event(dark);assert.equal(h.pending.length,3);
  h.pending[2].resolve(dark);await drain();assert.deepEqual(h.snapshot(),expectedDark);
  h.pending[1].resolve(light);await drain();assert.deepEqual(h.snapshot(),expectedDark);
  assert.deepEqual(h.reads.filter(keys=>keys.includes('uiLanguage')),Array(3).fill(['uiLanguage','uiTheme','uiBackdropColor','uiBackdropStrength']));
});

test('failed popup preference refresh preserves the last applied complete appearance',async()=>{
  const h=setup();Object.assign(h.state,dark);h.pending[0].resolve(dark);await h.startup;
  h.event(light);h.pending[1].reject(Error('Synthetic storage unavailable'));await drain();
  assert.deepEqual(h.snapshot(),expectedDark);assert.deepEqual(h.writes,[]);
});

test('popup ignores unrelated storage events and preserves supported defaults',async()=>{
  const h=setup();h.pending[0].resolve({});await h.startup;
  assert.deepEqual(h.snapshot(),{language:'en',theme:'system',color:'#90adce',strength:'0.65'});
  h.event({uiTheme:'dark'},'sync');h.event({unrelated:true});await drain();
  assert.equal(h.pending.length,1);assert.deepEqual(h.writes,[]);
});

test('a newer failed refresh does not let an older pending refresh replace current preferences',async()=>{
  const h=setup();Object.assign(h.state,dark);h.pending[0].resolve(dark);await h.startup;
  h.event(light);h.event(dark);
  h.pending[2].reject(Error('Synthetic storage unavailable'));await drain();
  h.pending[1].resolve(light);await drain();assert.deepEqual(h.snapshot(),expectedDark);
});

test('popup keeps a saved zero wallpaper strength while normalizing unsupported preferences',async()=>{
  const h=setup();const saved={uiLanguage:'unknown',uiTheme:'unknown',uiBackdropColor:'invalid',uiBackdropStrength:0};Object.assign(h.state,saved);h.pending[0].resolve(saved);await h.startup;
  assert.deepEqual(h.snapshot(),{language:'en',theme:'system',color:'#90adce',strength:'0'});
});


test('accepted Popup preferences own the theme before an older visual-style bootstrap finishes',async()=>{
  const h=setup({visualStyle:true});Object.assign(h.state,dark);h.pending[0].resolve(dark);await h.startup;
  assert.deepEqual(h.snapshot(),expectedDark);assert.equal(h.cache.get('spark.appearance-mode'),'dark');
  h.styleBootstrap.resolve({uiTheme:'light',uiVisualStyle:'liquid-glass'});await h.context.SparkVisualStyle.ready;
  assert.deepEqual(h.snapshot(),expectedDark);assert.equal(h.cache.get('spark.appearance-mode'),'dark');
  h.event(light);h.event(dark);h.pending[2].resolve(dark);await drain();h.pending[1].resolve(light);await drain();
  assert.deepEqual(h.snapshot(),expectedDark);assert.equal(h.cache.get('spark.appearance-mode'),'dark');
});
