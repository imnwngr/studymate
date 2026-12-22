'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function deferred(){let resolve;const promise=new Promise(done=>resolve=done);return {promise,resolve};}
function setup({request=async()=>true,persist=async()=>{},reset=async()=>{}}={}){
  const nodes=new Map(),cache=new Map(),writes=[],permissionCalls=[];
  function node(id=''){
    if(id&&nodes.has(id))return nodes.get(id);
    const classes=new Set(),e={value:'',checked:false,hidden:false,disabled:false,textContent:'',type:'password',dataset:{},children:[],listeners:{},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},addEventListener:(name,f)=>e.listeners[name]=f,setAttribute:(k,v)=>e[k]=v,append:(...children)=>e.children.push(...children),replaceChildren:()=>e.children=[],scrollIntoView:()=>{}};
    if(id)nodes.set(id,e);return e;
  }
  const radios=['offline','single','compare'].map(value=>Object.assign(node(),{value,checked:value==='offline'}));
  const profile={id:'synthetic',name:'Synthetic',provider:'openai',endpoint:'https://api.openai.com/v1/chat/completions',model:'gpt-4o-mini',apiKey:'dummy-key',responseFormat:'json_schema',enabled:true};
  const stored={aiProfiles:[profile],aiMode:'single',activeProfileId:profile.id,uiLanguage:'en',uiTheme:'dark',uiBackdropColor:'#90adce',uiBackdropStrength:65,autoNext:false};
  const root={dataset:{},style:{setProperty(){}}};
  const context=vm.createContext({URL,crypto:require('node:crypto').webcrypto,Event:class{},confirm:()=>true,document:{documentElement:root,getElementById:node,createElement:()=>node(),dispatchEvent(){},querySelectorAll:q=>q.includes('aiMode')?radios:[],querySelector:q=>q.includes(':checked')?radios.find(r=>r.checked):radios.find(r=>q.includes(`value="${r.value}"`))},localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)},window:{matchMedia:()=>({matches:true})},chrome:{storage:{local:{get:async keys=>Object.fromEntries(keys.map(k=>[k,stored[k]])),set:async patch=>{writes.push(patch);await persist(patch);Object.assign(stored,patch);},remove:async keys=>keys.forEach(k=>delete stored[k]),setAccessLevel:async()=>{}}},permissions:{request:opts=>{permissionCalls.push(opts);return request(opts);}},runtime:{getManifest:()=>({version:'1.0'}),sendMessage:async()=>({ok:true})}},SparkVisualStyle:{reset},SparkColorStudio:{mount:notify=>({set:(color,strength,emit)=>{if(emit)notify({color,strength});}})}});
  for(const file of ['providers.js','i18n.js','appearance.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context);
  // Expose only the existing startup promise; execute all real event handlers unchanged.
  vm.runInContext(fs.readFileSync('options.js','utf8').replace('initialize().catch','globalThis.ready=initialize().catch'),context);
  async function ready(){await context.ready;for(const radio of radios)radio.checked=radio.value==='single';}
  return {ready,nodes,stored,writes,permissionCalls,context,change:async(id,value,event='input')=>{node(id).value=value;return node(id).listeners[event]();},click:id=>node(id).listeners.click()};
}
test('settings save retains the exact storage schema and requests only selected endpoint origins',async()=>{
  const s=setup();await s.ready();await s.click('save');
  assert.equal(s.writes.length,1);assert.deepEqual(Object.keys(s.writes[0]).sort(),['activeProfileId','aiMode','aiProfiles','autoNext','uiBackdropColor','uiBackdropStrength','uiLanguage','uiTheme'].sort());
  assert.deepEqual(Array.from(s.permissionCalls[0].origins),['https://api.openai.com/*']);assert.equal(s.stored.aiProfiles[0].id,'synthetic');assert.equal(s.stored.autoNext,false);assert.equal(s.nodes.get('save').disabled,false);
});
test('permission rejection leaves settings unchanged and recovers the Save button',async()=>{
  const s=setup({request:async()=>false});await s.ready();await s.click('save');assert.equal(s.writes.length,0);assert.equal(s.nodes.get('save').disabled,false);assert.match(s.nodes.get('message').textContent,/permission/i);
});
test('provider and endpoint changes continue clearing keys and preserving profile ID',async()=>{
  const s=setup();await s.ready();await s.change('endpoint','https://synthetic.invalid/v1/chat/completions');assert.equal(s.nodes.get('apiKey').value,'');
  await s.change('provider','groq','change');assert.equal(s.nodes.get('apiKey').value,'');assert.equal(vm.runInContext('state.profiles[0].id',s.context),'synthetic');
});
test('key visibility updates translated button text and accessibility label together',async()=>{
  const s=setup();await s.ready();await s.click('toggleKey');assert.equal(s.nodes.get('apiKey').type,'text');assert.equal(s.nodes.get('toggleKey').textContent,'Hide');assert.equal(s.nodes.get('toggleKey')['aria-label'],'Hide API key');await s.click('toggleKey');assert.equal(s.nodes.get('apiKey').type,'password');
});
test('appearance reset and settings save cannot run conflicting writes concurrently',async()=>{
  const reset=deferred();const s=setup({reset:()=>reset.promise});await s.ready();const resetting=s.click('resetAppearance');
  assert.equal(s.nodes.get('save').disabled,true);assert.equal(s.nodes.get('resetAppearance').disabled,true);reset.resolve();await resetting;assert.equal(s.nodes.get('save').disabled,false);
  const permission=deferred();const other=setup({request:()=>permission.promise});await other.ready();const saving=other.click('save');assert.equal(other.nodes.get('resetAppearance').disabled,true);permission.resolve(true);await saving;assert.equal(other.nodes.get('resetAppearance').disabled,false);
});
