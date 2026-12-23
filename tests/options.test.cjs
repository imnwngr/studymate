'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function deferred(){let resolve,reject;const promise=new Promise((done,fail)=>{resolve=done;reject=fail;});return {promise,resolve,reject};}
function setup({request=async()=>true,persist=async()=>{},reset=async()=>({ok:true,kind:'reset'}),read,access=async()=>{},cleanup=async()=>{},initial,withLegacy=false,confirm=()=>true,locks=true,send=async()=>({ok:true})}={}){
  const nodes=new Map(),cache=new Map(),writes=[],removals=[],reads=[],permissionCalls=[],storageListeners=[],messages=[];
  function node(id=''){
    if(id&&nodes.has(id))return nodes.get(id);
    const classes=new Set(),e={value:'',checked:false,hidden:false,disabled:false,textContent:'',type:'password',dataset:{},children:[],listeners:{},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},addEventListener:(name,f)=>e.listeners[name]=f,setAttribute:(k,v)=>e[k]=v,append:(...children)=>e.children.push(...children),replaceChildren:()=>e.children=[],scrollIntoView:()=>{},focus:()=>{e.focused=true;}};
    if(id)nodes.set(id,e);return e;
  }
  const radios=['offline','single','compare'].map(value=>Object.assign(node(),{value,checked:value==='offline'}));
  const profile={id:'synthetic',name:'Synthetic',provider:'openai',endpoint:'https://api.openai.com/v1/chat/completions',model:'gpt-4o-mini',apiKey:'dummy-key',responseFormat:'json_schema',enabled:true};
  const stored={aiProfiles:[profile],aiMode:'single',activeProfileId:profile.id,uiLanguage:'en',uiTheme:'dark',uiBackdropColor:'#90adce',uiBackdropStrength:65,autoNext:false};if(initial){for(const key of Object.keys(stored))delete stored[key];Object.assign(stored,structuredClone(initial));}
  if(withLegacy)Object.assign(stored,{apiKey:'dummy-old-key',model:'dummy-old-model',useAI:true});
  let lockTail=Promise.resolve();
  const root={dataset:{},style:{setProperty(){}}};
  const context=vm.createContext({URL,navigator:{locks:locks?{request:(_name,run)=>{const result=lockTail.then(run);lockTail=result.catch(()=>{});return result;}}:undefined},crypto:require('node:crypto').webcrypto,Event:class{},confirm,document:{documentElement:root,getElementById:node,createElement:()=>node(),dispatchEvent(){},querySelectorAll:q=>q.includes('aiMode')?radios:[],querySelector:q=>q.includes(':checked')?radios.find(r=>r.checked):radios.find(r=>q.includes(`value="${r.value}"`))},localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)},window:{matchMedia:()=>({matches:true})},chrome:{storage:{local:{get:async keys=>{reads.push(keys);if(read)return read(keys,stored);return Object.fromEntries(keys.filter(k=>stored[k]!==undefined).map(k=>[k,stored[k]]));},set:async patch=>{writes.push(structuredClone(patch));await persist(patch);Object.assign(stored,structuredClone(patch));},remove:async keys=>{removals.push(keys);await cleanup(keys);keys.forEach(k=>delete stored[k]);},setAccessLevel:access},onChanged:{addListener:f=>storageListeners.push(f)}},permissions:{contains:async()=>true,request:opts=>{permissionCalls.push(opts);return request(opts);}},runtime:{getManifest:()=>({version:require('../manifest.json').version}),sendMessage:message=>{messages.push(structuredClone(message));return message.type==='SPARK_SETTINGS_COMMIT'?context.StudyMateSettingsWriter.commit(message):send(message);}}},SparkVisualStyle:{reset:async commit=>{try{const result=await reset();if(result?.ok)await commit();return result;}catch{return {ok:false,kind:'reset'};}},markThemePreview:()=>{},clearResetFailure:()=>{}},SparkColorStudio:{mount:notify=>({set:(color,strength,emit)=>{if(emit)notify({color,strength});}})}});
  for(const file of ['providers.js','i18n.js','appearance.js','settings-writer.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context);
  // Expose only the existing startup promise; execute all real event handlers unchanged.
  vm.runInContext(fs.readFileSync('options.js','utf8').replace('initialize().catch','globalThis.ready=initialize().catch'),context);
  async function ready(){await context.ready;const mode=vm.runInContext('state.aiMode',context);for(const radio of radios)radio.checked=radio.value===mode;}
  return {ready,nodes,stored,writes,removals,reads,permissionCalls,messages,context,emit:(changes,area='local')=>Promise.all(storageListeners.map(f=>f(changes,area))),mode:value=>{for(const r of radios)r.checked=r.value===value;return radios.find(r=>r.checked).listeners.change();},color:(color,strength)=>vm.runInContext(`colorStudio.set(${JSON.stringify(color)},${strength},true)`,context),change:async(id,value,event='input')=>{node(id).value=value;return node(id).listeners[event]();},click:id=>node(id).listeners.click()};
}
test('settings save retains the exact storage schema and requests only selected endpoint origins',async()=>{
  const s=setup();await s.ready();await s.change('profileName','Saved profile');await s.change('uiLanguage','vi','change');await s.change('uiTheme','light','change');s.color('#aabbcc',50);await s.change('autoNext','','change');await s.click('save');
  assert.equal(s.writes.length,1);assert.deepEqual(Object.keys(s.writes[0]).sort(),['activeProfileId','aiMode','aiProfiles','autoNext','uiBackdropColor','uiBackdropStrength','uiLanguage','uiTheme'].sort());
  assert.deepEqual(Array.from(s.permissionCalls[0].origins),['https://api.openai.com/*']);assert.equal(s.stored.aiProfiles[0].id,'synthetic');assert.equal(s.stored.autoNext,false);assert.equal(s.nodes.get('save').disabled,false);
});
test('permission rejection leaves settings unchanged and recovers the Save button',async()=>{
  const s=setup({request:async()=>false});await s.ready();await s.change('profileName','Saved profile');await s.click('save');assert.equal(s.writes.length,0);assert.equal(s.nodes.get('save').disabled,false);assert.match(s.nodes.get('message').textContent,/permission/i);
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
  const permission=deferred();const other=setup({request:()=>permission.promise});await other.ready();await other.change('profileName','Saved profile');const saving=other.click('save');assert.equal(other.nodes.get('resetAppearance').disabled,true);permission.resolve(true);await saving;assert.equal(other.nodes.get('resetAppearance').disabled,false);
});

for(const pending of ['access','storage'])test(`initialization blocks Save, Reset and form edits while ${pending} is pending`,async()=>{
  const gate=deferred();const initial={aiProfiles:[{id:'a',name:'A',provider:'openai',endpoint:'https://api.openai.com/v1/chat/completions',model:'dummy-model',apiKey:'dummy-a',enabled:true},{id:'b',name:'B',provider:'openai',endpoint:'https://api.openai.com/v1/chat/completions',model:'dummy-model',apiKey:'dummy-b',enabled:true}],aiMode:'compare',activeProfileId:'b',uiLanguage:'vi',uiTheme:'dark',uiBackdropColor:'#aabbcc',uiBackdropStrength:35,autoNext:false};
  let resets=0;const s=setup({initial,...(pending==='access'?{access:()=>gate.promise}:{read:async(keys,stored)=>{await gate.promise;return Object.fromEntries(keys.filter(k=>stored[k]!==undefined).map(k=>[k,stored[k]]));}}),reset:async()=>{resets++;return {ok:true};}});
  await s.click('save');await s.click('resetAppearance');await s.click('addProfile');await s.change('uiTheme','light','change');
  assert.equal(s.nodes.get('save').disabled,true);assert.equal(s.nodes.get('resetAppearance').disabled,true);assert.equal(s.writes.length,0);assert.equal(s.removals.length,0);assert.equal(resets,0);assert.deepEqual(s.stored,initial);
  gate.resolve();await s.ready();assert.equal(s.nodes.get('save').disabled,false);assert.equal(s.nodes.get('resetAppearance').disabled,false);assert.equal(vm.runInContext('state.profiles.length',s.context),2);assert.equal(s.nodes.get('uiTheme').value,'dark');assert.equal(s.nodes.get('apiKey').value,'dummy-b');assert.equal(s.writes.length,0);
});
test('empty initialized settings are distinct from failed reads',async()=>{
  const s=setup({initial:{aiProfiles:[],aiMode:'offline'}});await s.ready();await s.change('uiTheme','light','change');await s.click('save');assert.equal(s.writes.length,1);assert.equal(s.stored.aiProfiles.length,0);assert.equal(s.nodes.get('save').disabled,false);
});
for(const stage of ['access','storage'])test(`failed ${stage} initialization preserves data and Retry recovers without duplicate controls`,async()=>{
  let failures=2;const fail=async()=>{if(failures-->0)throw Error('sensitive dummy configuration must not appear');};
  const s=setup(stage==='access'?{access:fail}:{read:async(keys,stored)=>{await fail();return Object.fromEntries(keys.filter(k=>stored[k]!==undefined).map(k=>[k,stored[k]]));}});const before=structuredClone(s.stored);
  await s.ready();assert.equal(s.nodes.get('save').disabled,true);assert.equal(s.nodes.get('retrySettings').hidden,false);assert.equal(s.nodes.get('save').hidden,true);assert.equal(s.nodes.get('retrySettings').focused,true);assert.doesNotMatch(s.nodes.get('message').textContent,/sensitive dummy/);
  const count=s.nodes.get('provider').children.length;await s.click('save');await s.click('resetAppearance');assert.deepEqual(s.stored,before);assert.equal(s.writes.length,0);assert.equal(s.removals.length,0);
  await s.click('retrySettings');assert.equal(s.nodes.get('save').disabled,true);await s.click('retrySettings');assert.equal(s.nodes.get('save').disabled,false);assert.equal(s.nodes.get('retrySettings').hidden,true);assert.equal(s.nodes.get('provider').children.length,count);assert.deepEqual(s.stored,before);
});
test('repeated Retry clicks do not overlap initialization or install extra listeners',async()=>{
  const gate=deferred(),reading=deferred();let reads=0;const s=setup({read:async(keys,stored)=>{if(++reads===1)throw Error('read failed');reading.resolve();await gate.promise;return Object.fromEntries(keys.filter(k=>stored[k]!==undefined).map(k=>[k,stored[k]]));}});await s.ready();const retry=s.click('retrySettings');await reading.promise;await s.click('retrySettings');assert.equal(reads,2);assert.equal(s.nodes.get('save').disabled,true);gate.resolve();await retry;assert.equal(s.nodes.get('save').disabled,false);assert.equal(s.nodes.get('provider').children.length,vm.runInContext('Object.keys(P.PRESETS).length',s.context));
});
test('Save and Reset are disabled in initial HTML before scripts run',()=>{
  const html=fs.readFileSync('options.html','utf8');for(const id of ['save','resetAppearance'])assert.match(html,new RegExp(`<button[^>]*id="${id}"[^>]*disabled|<button[^>]*disabled[^>]*id="${id}"`));assert.match(html,/<div[^>]*id="settingsContent"[^>]*inert/);
});
for(const [field,value,event] of [['uiTheme','system','change'],['uiLanguage','vi','change'],['apiKey','new-dummy-key','input']])test(`edits to ${field} while saving remain unsaved and keep the original write snapshot`,async()=>{
  const gate=deferred(),writing=deferred();const s=setup({persist:()=>{writing.resolve();return gate.promise;}});await s.ready();await s.change('uiTheme','light','change');const saving=s.click('save');await writing.promise;
  await s.change(field,value,event);gate.resolve();await saving;
  assert.equal(s.stored.uiTheme,'light');assert.equal(s.stored.uiLanguage,'en');assert.equal(s.stored.aiProfiles[0].apiKey,'dummy-key');assert.equal(vm.runInContext('state.dirty',s.context),true);assert.equal(s.nodes.get('saveDot').classList.contains('is-dirty'),true);assert.doesNotMatch(s.nodes.get('message').textContent,/^Saved \d|^Đã lưu \d/);assert.equal(s.nodes.get('save').disabled,false);
});
test('provider edits during permission request cannot change the validated Save snapshot',async()=>{
  const permission=deferred();const s=setup({request:()=>permission.promise});await s.ready();await s.change('profileName','Saved profile');const saving=s.click('save');assert.equal(s.permissionCalls.length,1);
  await s.change('provider','groq','change');await s.change('model','new-model');await s.change('apiKey','new-dummy-key');s.mode('offline');permission.resolve(true);await saving;
  assert.equal(s.stored.aiProfiles[0].provider,'openai');assert.equal(s.stored.aiProfiles[0].endpoint,'https://api.openai.com/v1/chat/completions');assert.equal(s.stored.aiProfiles[0].name,'Saved profile');assert.equal(s.stored.aiMode,'single');assert.equal(vm.runInContext('state.profiles[0].provider',s.context),'groq');assert.equal(vm.runInContext('state.dirty',s.context),true);assert.deepEqual(Array.from(s.permissionCalls[0].origins),['https://api.openai.com/*']);
});
test('failed writes keep edits dirty and never remove legacy data; a later Save recovers',async()=>{
  let fail=true;const s=setup({persist:async()=>{if(fail)throw Error('write failed');}});await s.ready();await s.change('uiTheme','light','change');await s.click('save');assert.equal(s.removals.length,0);assert.equal(vm.runInContext('state.dirty',s.context),true);assert.equal(s.nodes.get('save').disabled,false);fail=false;await s.click('save');assert.equal(vm.runInContext('state.dirty',s.context),false);assert.equal(s.stored.uiTheme,'light');
});
test('double Save clicks use one write and no intervening Reset',async()=>{
  const gate=deferred(),writing=deferred();let resets=0;const s=setup({persist:()=>{writing.resolve();return gate.promise;},reset:async()=>{resets++;return {ok:true};}});await s.ready();await s.change('uiTheme','light','change');const saving=s.click('save');await writing.promise;await s.click('save');await s.click('resetAppearance');assert.equal(s.writes.length,1);assert.equal(resets,0);gate.resolve();await saving;assert.equal(vm.runInContext('state.dirty',s.context),false);
});
test('normalization keeps the nullish wallpaper fallback and does not write during loading',async()=>{
  const s=setup({initial:{aiProfiles:[],aiMode:'offline',uiBackdropStrength:null}});await s.ready();assert.equal(vm.runInContext('state.uiBackdropStrength',s.context),65);assert.equal(s.writes.length,0);
});
test('legacy cleanup failure reports partial success rather than failure to persist',async()=>{
  const s=setup({withLegacy:true,cleanup:async()=>{throw Error('cleanup failed');}});await s.ready();await s.change('uiTheme','light','change');await s.click('save');assert.equal(s.stored.uiTheme,'light');assert.equal(vm.runInContext('state.dirty',s.context),false);assert.match(s.nodes.get('message').textContent,/saved.*cleanup/i);assert.doesNotMatch(s.nodes.get('message').textContent,/cleanup failed/);assert.equal(s.nodes.get('save').disabled,false);
});
test('edits during legacy cleanup remain dirty even when cleanup succeeds',async()=>{
  const gate=deferred(),cleaning=deferred();const s=setup({withLegacy:true,cleanup:()=>{cleaning.resolve();return gate.promise;}});await s.ready();await s.change('uiTheme','light','change');const saving=s.click('save');await cleaning.promise;await s.change('uiLanguage','vi','change');gate.resolve();await saving;assert.equal(vm.runInContext('state.dirty',s.context),true);assert.equal(s.stored.uiLanguage,'en');assert.match(s.nodes.get('message').textContent,/chưa được lưu/);
});
test('cleanup warning and newer unsaved edits are both retained',async()=>{
  const gate=deferred(),cleaning=deferred();const s=setup({withLegacy:true,cleanup:()=>{cleaning.resolve();return gate.promise;}});await s.ready();const saving=s.click('save');await cleaning.promise;await s.change('uiTheme','light','change');gate.reject(Error('cleanup failed'));await saving;assert.equal(vm.runInContext('state.dirty',s.context),true);assert.match(s.nodes.get('message').textContent,/cleanup/i);assert.match(s.nodes.get('message').textContent,/unsaved/i);
});

test('failed Reset remains an unsaved appearance preview and preserves unrelated edits',async()=>{
  const s=setup({reset:async()=>({ok:false,kind:'reset'})});await s.ready();await s.change('profileName','Still editing');await s.click('resetAppearance');assert.equal(s.stored.uiTheme,'dark');assert.equal(vm.runInContext('state.uiTheme',s.context),'system');assert.equal(vm.runInContext('state.profiles[0].name',s.context),'Still editing');assert.equal(vm.runInContext('state.dirty',s.context),true);assert.match(s.nodes.get('message').textContent,/reset.*failed/i);assert.equal(s.nodes.get('save').disabled,false);
});
for(const ok of [true,false])test(`Reset ${ok?'success':'failure'} preserves theme and wallpaper edits made while pending`,async()=>{
  const gate=deferred();const s=setup({reset:()=>gate.promise});await s.ready();const resetting=s.click('resetAppearance');await s.change('uiTheme','light','change');s.color('#abcdef',30);gate.resolve({ok,kind:'reset'});await resetting;assert.equal(vm.runInContext('state.uiTheme',s.context),'light');assert.equal(vm.runInContext('state.uiBackdropColor',s.context),'#abcdef');assert.equal(vm.runInContext('state.dirty',s.context),true);assert.match(s.nodes.get('message').textContent,/unsaved/i);
});
test('successful Reset alone does not leave a false unsaved state',async()=>{
  const s=setup();await s.ready();await s.click('resetAppearance');assert.equal(vm.runInContext('state.dirty',s.context),false);assert.match(s.nodes.get('message').textContent,/reset.*saved/i);
});
test('clean Settings follows saved appearance updates but retains newer local edits',async()=>{
  const s=setup();await s.ready();s.stored.uiTheme='light';s.stored.uiLanguage='vi';s.stored.uiBackdropColor='#aabbcc';await s.emit({uiTheme:{newValue:'light'}});assert.equal(s.nodes.get('uiTheme').value,'light');assert.equal(s.nodes.get('uiLanguage').value,'vi');assert.equal(vm.runInContext('state.uiBackdropColor',s.context),'#aabbcc');await s.change('uiTheme','system','change');s.stored.uiTheme='dark';await s.emit({uiTheme:{newValue:'dark'}});assert.equal(s.nodes.get('uiTheme').value,'system');assert.equal(vm.runInContext('state.dirty',s.context),true);
});
test('a late appearance refresh cannot replace a new form edit',async()=>{
  const gate=deferred(),reading=deferred();let reads=0;const s=setup({read:async(keys,stored)=>{const result=Object.fromEntries(keys.filter(k=>stored[k]!==undefined).map(k=>[k,stored[k]]));if(++reads>1){reading.resolve();await gate.promise;}return result;}});await s.ready();s.stored.uiTheme='light';const updating=s.emit({uiTheme:{newValue:'light'}});await reading.promise;await s.change('uiTheme','system','change');gate.resolve();await updating;assert.equal(s.nodes.get('uiTheme').value,'system');
});
test('out-of-order external appearance reads retain the latest accepted snapshot',async()=>{
  const gates=[deferred(),deferred()];let reads=0;const s=setup({read:async(keys,stored)=>{const values=Object.fromEntries(keys.filter(k=>stored[k]!==undefined).map(k=>[k,stored[k]]));if(reads++)await gates[reads-2].promise;return values;}});await s.ready();s.stored.uiTheme='light';const earlier=s.emit({uiTheme:{newValue:'light'}});s.stored.uiTheme='system';const later=s.emit({uiTheme:{newValue:'system'}});gates[1].resolve();await later;gates[0].resolve();await earlier;assert.equal(s.nodes.get('uiTheme').value,'system');assert.equal(s.writes.length,0);
});
test('failed external refresh leaves the form intact and does not write defaults',async()=>{
  let reads=0;const s=setup({read:async(keys,stored)=>{if(reads++)throw Error('refresh failed');return Object.fromEntries(keys.filter(k=>stored[k]!==undefined).map(k=>[k,stored[k]]));}});await s.ready();await s.emit({uiTheme:{newValue:'light'}});assert.equal(s.nodes.get('uiTheme').value,'dark');assert.equal(s.writes.length,0);assert.equal(s.removals.length,0);
});
test('configuration events during initialization force a fresh snapshot before Save is enabled',async()=>{
  const first=deferred(),reading=deferred();let reads=0;const s=setup({read:async(keys,stored)=>{const snapshot=structuredClone(Object.fromEntries(keys.filter(k=>stored[k]!==undefined).map(k=>[k,stored[k]])));if(++reads===1){reading.resolve();await first.promise;}return snapshot;}});await reading.promise;
  s.stored.aiProfiles[0].name='Latest saved profile';s.stored.uiTheme='light';await s.emit({aiProfiles:{},uiTheme:{newValue:'light'}});assert.equal(s.nodes.get('save').disabled,true);first.resolve();await s.ready();assert.equal(reads,2);assert.equal(s.nodes.get('profileName').value,'Latest saved profile');assert.equal(s.nodes.get('uiTheme').value,'light');assert.equal(s.writes.length,0);
});
test('a saved appearance event during a clean Save is reconciled when the write finishes',async()=>{
  const cleanup=deferred(),cleaning=deferred(),refreshed=deferred();let reads=0;const s=setup({withLegacy:true,cleanup:()=>{cleaning.resolve();return cleanup.promise;},read:async(keys,stored)=>{const result=Object.fromEntries(keys.filter(k=>stored[k]!==undefined).map(k=>[k,stored[k]]));if(++reads>1)refreshed.resolve();return result;}});await s.ready();const saving=s.click('save');await cleaning.promise;s.stored.uiTheme='light';await s.emit({uiTheme:{newValue:'light'}});cleanup.resolve();await saving;await refreshed.promise;assert.equal(s.nodes.get('uiTheme').value,'light');
});
for(const field of ['autoNext','enabled','activeProfile','profileName','endpoint','model','addProfile','removeProfile','wallpaper'])test(`changing ${field} during a write participates in the edit revision`,async()=>{
  const gate=deferred(),writing=deferred();const s=setup({persist:()=>{writing.resolve();return gate.promise;}});await s.ready();await s.change('uiTheme','light','change');const saving=s.click('save');await writing.promise;
  if(field==='wallpaper')s.color('#abcdef',40);
  else if(field==='addProfile'){s.nodes.get('newProvider').value='openai';await s.click(field);}
  else if(field==='removeProfile')await s.click(field);
  else if(field==='autoNext'||field==='enabled'){s.nodes.get(field).checked=!s.nodes.get(field).checked;await s.change(field,'','change');}
  else await s.change(field,field==='endpoint'?'https://api.openai.com/v2/chat/completions':field==='activeProfile'?'synthetic':'Changed value',field==='activeProfile'?'change':'input');
  gate.resolve();await saving;assert.equal(vm.runInContext('state.dirty',s.context),true);assert.equal(s.stored.aiProfiles.length,1);assert.equal(s.stored.aiProfiles[0].name,'Synthetic');
});
test('storage write errors do not render underlying configuration details',async()=>{
  const s=setup({persist:async()=>{throw Error('dummy-sensitive-value');}});await s.ready();await s.change('uiTheme','light','change');await s.click('save');assert.doesNotMatch(s.nodes.get('message').textContent,/dummy-sensitive-value/);assert.equal(vm.runInContext('state.dirty',s.context),true);
});
test('legacy-only configuration survives failed saving and cleanup, then migrates safely on retry',async()=>{
  const initial={apiKey:'dummy-legacy-key',model:'dummy-legacy-model',useAI:true,uiTheme:'dark'};let failWrite=true,failCleanup=true;
  const s=setup({initial,persist:async()=>{if(failWrite)throw Error('write failed');},cleanup:async()=>{if(failCleanup)throw Error('cleanup failed');}});await s.ready();assert.equal(s.nodes.get('apiKey').value,'dummy-legacy-key');assert.equal(s.nodes.get('model').value,'dummy-legacy-model');assert.equal(s.writes.length,0);
  await s.change('uiTheme','light','change');await s.click('save');assert.deepEqual(s.stored,initial);assert.equal(s.removals.length,0);
  failWrite=false;await s.click('save');assert.equal(s.stored.aiProfiles[0].id,'legacy-openai');assert.equal(s.stored.aiProfiles[0].apiKey,'dummy-legacy-key');assert.equal(s.stored.aiProfiles[0].model,'dummy-legacy-model');assert.equal(s.stored.apiKey,'dummy-legacy-key');assert.match(s.nodes.get('message').textContent,/cleanup/i);
  failCleanup=false;await s.click('save');assert.equal('apiKey' in s.stored,false);assert.equal('model' in s.stored,false);assert.equal('useAI' in s.stored,false);assert.equal(s.stored.aiProfiles[0].apiKey,'dummy-legacy-key');assert.equal(s.nodes.get('save').disabled,false);
});

for(const field of ['provider','model','apiKey','endpoint','responseFormat'])test(`connection responses are discarded after changing ${field}`,async()=>{
  const response=deferred(),started=deferred();const s=setup({send:()=>{started.resolve();return response.promise;}});await s.ready();const testing=s.click('testConnection');await started.promise;
  await s.change(field,field==='provider'?'groq':field==='endpoint'?'https://api.openai.com/v2/chat/completions':field==='responseFormat'?'prompt':'Changed dummy value',field==='provider'?'change':'input');response.resolve({ok:true});await testing;assert.equal(s.nodes.get('connectionStatus').textContent,'');assert.equal(s.nodes.get('testConnection').disabled,false);
});
test('obsolete connection permission never sends a provider request',async()=>{
  const permission=deferred();let sent=0;const s=setup({request:()=>permission.promise,send:async()=>{sent++;return {ok:true};}});await s.ready();const testing=s.click('testConnection');await s.change('apiKey','new-dummy-key');permission.resolve(true);await testing;assert.equal(sent,0);assert.equal(s.nodes.get('connectionStatus').textContent,'');
});
test('an old connection response cannot overwrite a newer result or button state',async()=>{
  const first=deferred(),started=deferred();let calls=0;const s=setup({send:()=>{if(++calls===1){started.resolve();return first.promise;}return Promise.resolve({ok:true});}});await s.ready();const older=s.click('testConnection');await started.promise;await s.change('model','new-model');await s.click('testConnection');first.resolve({ok:false,error:'dummy-sensitive'});await older;assert.equal(s.nodes.get('connectionStatus').textContent,'Connected');assert.equal(s.nodes.get('testConnection').disabled,false);
});
test('connection testing ignores repeated clicks and retains a valid result through cosmetic edits',async()=>{
  const response=deferred(),started=deferred();let calls=0;const s=setup({send:()=>{calls++;started.resolve();return response.promise;}});await s.ready();const testing=s.click('testConnection');await started.promise;const repeated=s.click('testConnection');await s.change('uiTheme','light','change');await s.change('profileName','Cosmetic name');response.resolve({ok:true});await testing;await repeated;assert.equal(calls,1);assert.equal(s.nodes.get('connectionStatus').textContent,'Connected');
});
for(const mode of ['denied','reject','failed'])test(`connection ${mode} recovers without exposing backend details`,async()=>{
 const s=setup({request:async()=>mode!=='denied',send:async()=>{if(mode==='reject')throw Error('dummy-sensitive');return {ok:false,error:'dummy-sensitive'};}});await s.ready();await s.click('testConnection');assert.equal(s.nodes.get('testConnection').disabled,false);assert.doesNotMatch(s.nodes.get('connectionStatus').textContent,/dummy-sensitive/);assert.notEqual(s.nodes.get('connectionStatus').textContent,'Connected');
});

test('Save with no pending groups is a no-op without endpoint permission',async()=>{
  const s=setup();await s.ready();await s.click('save');assert.equal(s.writes.length,0);assert.equal(s.removals.length,0);assert.equal(s.permissionCalls.length,0);assert.equal(vm.runInContext('state.dirty',s.context),false);
});
test('a preference-only Save writes only its dirty group and never reauthorizes providers',async()=>{
  const s=setup();await s.ready();await s.change('uiTheme','light','change');await s.click('save');assert.deepEqual(s.writes,[{uiTheme:'light'}]);assert.equal(s.permissionCalls.length,0);assert.equal(s.removals.length,0);
});
test('a clean provider group follows external data without losing a dirty wallpaper draft',async()=>{
  const s=setup();await s.ready();s.color('#abcdef',30);s.stored.aiProfiles[0].apiKey='dummy-new-key';await s.emit({aiProfiles:{}});assert.equal(s.nodes.get('apiKey').value,'dummy-new-key');assert.equal(vm.runInContext('state.uiBackdropColor',s.context),'#abcdef');await s.click('save');assert.deepEqual(s.writes,[{uiBackdropColor:'#abcdef',uiBackdropStrength:30}]);assert.equal(s.stored.aiProfiles[0].apiKey,'dummy-new-key');
});
test('same-group conflict blocks all writes; confirmed reload discards only the conflict',async()=>{
  const s=setup();await s.ready();await s.change('profileName','Local draft');await s.change('uiTheme','light','change');s.stored.aiProfiles[0].name='Another window';await s.click('save');assert.equal(s.writes.length,0);assert.equal(s.nodes.get('profileName').value,'Local draft');assert.equal(s.nodes.get('reloadSettings').hidden,false);assert.match(s.nodes.get('message').textContent,/another window/);await s.click('reloadSettings');assert.equal(s.nodes.get('profileName').value,'Another window');assert.equal(s.nodes.get('uiTheme').value,'light');assert.equal(vm.runInContext('state.dirty',s.context),true);await s.click('save');assert.deepEqual(s.writes,[{uiTheme:'light'}]);assert.equal(s.stored.aiProfiles[0].name,'Another window');
});
test('cancelled conflict reload preserves the complete draft without another read',async()=>{
  let confirmations=0;const s=setup({confirm:()=>{confirmations++;return false;}});await s.ready();await s.change('uiTheme','light','change');s.stored.uiTheme='system';await s.click('save');const reads=s.reads.length;await s.click('reloadSettings');assert.equal(confirmations,1);assert.equal(s.reads.length,reads);assert.equal(s.nodes.get('uiTheme').value,'light');assert.equal(s.nodes.get('reloadSettings').hidden,false);
});
test('a newer edit during conflict reload is not discarded by the confirmed older read',async()=>{
  const gate=deferred(),reading=deferred();let pause=false;const s=setup({read:async(keys,stored)=>{const snapshot=structuredClone(Object.fromEntries(keys.filter(key=>stored[key]!==undefined).map(key=>[key,stored[key]])));if(pause){reading.resolve();await gate.promise;}return snapshot;}});await s.ready();await s.change('uiTheme','light','change');s.stored.uiTheme='system';await s.click('save');pause=true;const reload=s.click('reloadSettings');await reading.promise;await s.change('uiTheme','dark','change');gate.resolve();await reload;assert.equal(s.nodes.get('uiTheme').value,'dark');assert.equal(s.nodes.get('reloadSettings').hidden,false);assert.equal(vm.runInContext('state.dirty',s.context),true);assert.equal(s.nodes.get('save').disabled,false);
});
test('failed conflict reload keeps both the draft and its original conflict baseline',async()=>{
  let fail=false;const s=setup({read:async(keys,stored)=>{if(fail)throw Error('dummy-sensitive');return Object.fromEntries(keys.filter(key=>stored[key]!==undefined).map(key=>[key,stored[key]]));}});await s.ready();await s.change('uiTheme','light','change');s.stored.uiTheme='system';await s.click('save');fail=true;await s.click('reloadSettings');assert.equal(s.nodes.get('uiTheme').value,'light');assert.equal(s.nodes.get('reloadSettings').hidden,false);assert.doesNotMatch(s.nodes.get('message').textContent,/dummy-sensitive/);assert.equal(s.nodes.get('save').disabled,false);fail=false;await s.click('save');assert.equal(s.writes.length,0);
});
test('missing coordinator locks fail closed while keeping Save and Reset usable',async()=>{
  const s=setup({locks:false});await s.ready();await s.change('uiTheme','light','change');await s.click('save');assert.equal(s.writes.length,0);assert.match(s.nodes.get('message').textContent,/unavailable/);await s.click('resetAppearance');assert.equal(s.writes.length,0);assert.equal(s.nodes.get('save').disabled,false);assert.equal(s.nodes.get('resetAppearance').disabled,false);assert.equal(vm.runInContext('state.dirty',s.context),true);
});
test('own successful snapshot becomes the baseline even when a newer same-group edit stays dirty',async()=>{
  const gate=deferred(),writing=deferred();let writes=0;const s=setup({persist:async()=>{if(++writes===1){writing.resolve();await gate.promise;}}});await s.ready();await s.change('uiTheme','light','change');const saving=s.click('save');await writing.promise;await s.change('uiTheme','dark','change');gate.resolve();await saving;assert.equal(s.stored.uiTheme,'light');assert.equal(vm.runInContext('state.dirty',s.context),true);await s.click('save');assert.equal(s.stored.uiTheme,'dark');assert.equal(vm.runInContext('state.dirty',s.context),false);
});
test('Reset does not mark an unrelated pending legacy cleanup complete',async()=>{
  let fail=true;const s=setup({withLegacy:true,cleanup:async()=>{if(fail)throw Error('cleanup failed');}});await s.ready();await s.click('save');assert.equal(s.removals.length,1);await s.click('resetAppearance');assert.equal(s.removals.length,1);fail=false;await s.click('save');assert.equal(s.removals.length,2);assert.equal('apiKey' in s.stored,false);
});
test('an old external read cannot roll back the baseline after an own successful provider Save',async()=>{
  const gate=deferred(),reading=deferred();let pauseNext=false;const s=setup({read:async(keys,stored)=>{const snapshot=structuredClone(Object.fromEntries(keys.filter(key=>stored[key]!==undefined).map(key=>[key,stored[key]])));if(pauseNext){pauseNext=false;reading.resolve();await gate.promise;}return snapshot;}});await s.ready();await s.change('profileName','Saved new profile');s.stored.uiTheme='light';pauseNext=true;const refreshing=s.emit({uiTheme:{}});await reading.promise;await s.click('save');gate.resolve();await refreshing;assert.equal(s.nodes.get('profileName').value,'Saved new profile');assert.equal(s.stored.aiProfiles[0].name,'Saved new profile');await s.change('profileName','Newest profile');await s.click('save');assert.equal(s.stored.aiProfiles[0].name,'Newest profile');assert.equal(vm.runInContext('state.dirty',s.context),false);
});

test('conflict messages and discard confirmation name only static group labels in every locale',async()=>{
  for(const locale of ['en','vi','zh-CN','zh-TW']){
    let prompt='';const s=setup({confirm:text=>{prompt=text;return false;}});await s.ready();await s.change('uiLanguage',locale,'change');await s.change('profileName','Private draft name');await s.change('uiTheme','light','change');s.stored.aiProfiles[0].name='Private other name';await s.click('save');const group=vm.runInContext("t('providers')",s.context);assert.ok(s.nodes.get('message').textContent.includes(group));await s.click('reloadSettings');assert.ok(prompt.includes(group));assert.doesNotMatch(prompt,/Private|dummy-key/);assert.equal(s.nodes.get('profileName').value,'Private draft name');assert.equal(s.nodes.get('uiTheme').value,'light');
  }
});

test('preference Save and Reset dispatch only their participating groups without API profiles',async()=>{
  const s=setup();await s.ready();await s.change('uiTheme','light','change');await s.click('save');assert.deepEqual(s.messages[0].expected,{uiTheme:'dark'});assert.deepEqual(s.messages[0].snapshot,{uiTheme:'light'});await s.click('resetAppearance');const reset=s.messages[1];assert.deepEqual(Object.keys(reset.expected).sort(),['uiBackdropColor','uiBackdropStrength','uiTheme']);assert.deepEqual(Object.keys(reset.snapshot).sort(),['uiBackdropColor','uiBackdropStrength','uiTheme']);assert.doesNotMatch(JSON.stringify(s.messages),/dummy-key|aiProfiles/);assert.equal(s.stored.aiProfiles[0].apiKey,'dummy-key');
});

test('model buttons follow provider, allow manual overrides and invalidate old test results',async()=>{
  const s=setup();await s.ready();
  const choices=s.nodes.get('modelChoices');
  assert.deepEqual(choices.children.map(b=>b.value),['gpt-5.4-mini','gpt-5.4']);
  await s.click('testConnection');
  choices.children[1].listeners.click();
  assert.equal(s.nodes.get('model').value,'gpt-5.4');
  assert.equal(s.nodes.get('connectionStatus').textContent,'');
  await s.change('model','manual-model');
  assert.ok(choices.children.every(b=>b['aria-pressed']==='false'));
  await s.change('provider','deepseek','change');
  assert.deepEqual(choices.children.map(b=>b.value),['deepseek-flash','deepseek-v4-pro']);
  await s.change('provider','custom','change');
  assert.equal(choices.children.length,0);
});
test('a rate limit uses a translated message without showing provider output',async()=>{
  const s=setup({send:async()=>({ok:false,code:'limited',error:'dummy-sensitive'})});
  await s.ready();await s.change('uiLanguage','vi','change');await s.click('testConnection');
  assert.match(s.nodes.get('connectionStatus').textContent,/hạn mức/);
  assert.doesNotMatch(s.nodes.get('connectionStatus').textContent,/dummy-sensitive/);
});

test('first run offers Gemini Helium, opens the official portal and saves only after user input',async()=>{
  const s=setup({initial:{}});await s.ready();
  assert.equal(s.nodes.get('model').value,'gemini-helium');
  assert.equal(s.nodes.get('keyPortal').href,'https://aistudio.google.com/apikey');
  assert.equal(s.nodes.get('apiKey').value,'');
  assert.equal(s.writes.length,0);
  await s.change('apiKey','dummy-key');
  await s.click('save');
  assert.equal(s.stored.aiMode,'single');
  assert.equal(s.stored.aiProfiles[0].model,'gemini-helium');
  assert.equal(s.stored.aiProfiles[0].apiKey,'dummy-key');
  const reopened=setup({initial:s.stored});await reopened.ready();
  assert.equal(reopened.nodes.get('model').value,'gemini-helium');
});
test('links only point to official providers and custom endpoints do not inherit pricing',async()=>{
  const s=setup();await s.ready();
  for(const provider of ['groq','nvidia','mistral','gemini','deepseek','cerebras','openrouter','openai']){
    await s.change('provider',provider,'change');
    assert.equal(s.nodes.get('keyPortal').hidden,false);
    assert.match(s.nodes.get('keyPortal').href,/^https:\/\//);
  }
  await s.change('endpoint','https://synthetic.invalid/v1/chat/completions');
  assert.equal(s.nodes.get('keyPortal').hidden,true);
  assert.equal(s.nodes.get('accessTier').textContent,'Check pricing');
  await s.change('provider','ollama','change');
  assert.equal(s.nodes.get('keyPortal').hidden,true);
});
test('an existing paid OpenRouter model keeps its ID without a free badge',async()=>{
  const s=setup();await s.ready();
  await s.change('provider','openrouter','change');
  await s.change('model','openai/gpt-5.4-mini');
  assert.equal(s.nodes.get('accessTier').textContent,'Check pricing');
  await s.change('apiKey','dummy');
  await s.click('save');
  const reopened=setup({initial:s.stored});await reopened.ready();
  assert.equal(reopened.nodes.get('model').value,'openai/gpt-5.4-mini');
  assert.equal(reopened.nodes.get('accessTier').textContent,'Check pricing');
});

test('provider gallery switches a blank starter without multiplying drafts and keeps edits',async()=>{
  const s=setup({initial:{}});await s.ready();
  const cards=()=>s.nodes.get('providerCatalog').children;
  const pick=id=>cards().find(b=>b.dataset.service===id).listeners.click();
  assert.equal(cards()[0].dataset.service,'gemini');
  assert.equal(cards().length,5);
  await s.click('allProviders');assert.equal(cards().length,10);
  pick('openrouter');pick('groq');
  assert.equal(s.nodes.get('profileCount').textContent,'1 / 8');
  await s.change('apiKey','dummy-draft');
  pick('gemini');pick('groq');
  assert.equal(s.nodes.get('apiKey').value,'dummy-draft');
  assert.equal(s.nodes.get('profileCount').textContent,'2 / 8');
  assert.equal(s.writes.length,0);
});
test('Hydrogen has a free tier while Neon and Carbon explicitly show paid access',async()=>{
  const s=setup({initial:{}});await s.ready();
  for(const model of ['gemini-4-neon','gemini-4-carbon','gemini-4-hydrogen']){
    await s.change('model',model);
    assert.equal(s.nodes.get('accessTier').textContent,model.endsWith('hydrogen')?'Free tier':'Paid API');
  }
  await s.change('apiKey','dummy');await s.click('save');
  assert.equal(s.stored.aiMode,'single');
  assert.equal(s.stored.aiProfiles[0].model,'gemini-4-hydrogen');
});
test('Gemini discovery is explicit, filters non-chat IDs and never auto-selects a model',async()=>{
  const s=setup({initial:{}});await s.ready();
  let calls=0;
  s.context.AbortSignal={timeout:()=>null};
  s.context.fetch=async(url,init)=>{
    calls++;assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/openai/models');
    assert.equal(init.redirect,'error');assert.equal(init.headers.Authorization,'Bearer dummy');
    return {ok:true,json:async()=>({data:[{id:'models/gemini-future'},{id:'gemini-future'},{id:'gemini-image'},{id:'other'}]})};
  };
  await s.click('loadModels');assert.equal(calls,0);
  await s.change('apiKey','dummy');assert.equal(calls,0);
  await s.click('loadModels');
  assert.equal(calls,1);assert.equal(s.nodes.get('remoteModels').children.length,2);
  assert.equal(s.nodes.get('model').value,'gemini-helium');
  await s.change('remoteModels','gemini-future','change');
  assert.equal(s.nodes.get('accessTier').textContent,'Check pricing');
  await s.change('endpoint','https://synthetic.invalid/v1/chat/completions');
  await s.click('loadModels');assert.equal(calls,1);
});
test('changing the key drops a late Gemini model response',async()=>{
  const s=setup({initial:{}});await s.ready();const gate=deferred(),started=deferred();
  s.context.AbortSignal={timeout:()=>null};s.context.fetch=()=>{started.resolve();return gate.promise;};
  await s.change('apiKey','dummy');const load=s.click('loadModels');await started.promise;
  await s.change('apiKey','next-dummy');
  gate.resolve({ok:true,json:async()=>({data:[{id:'gemini-late'}]})});await load;
  assert.equal(s.nodes.get('remoteModels').hidden,true);
  assert.equal(s.nodes.get('loadModels').disabled,false);
});
