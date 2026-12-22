'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('visual-style.js','utf8');
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
function harness({stored={},read,write,cachedMode,shared,settingsState}={}){
  const data=shared||{uiVisualStyle:'liquid-glass',uiTheme:'dark',aiProfiles:[{id:'dummy-profile'}],...stored},events={},listeners=[],cache=new Map(),status={textContent:''},root={dataset:{}};
  if(cachedMode)cache.set('spark.appearance-mode',cachedMode);
  if(settingsState)root.dataset.settingsState=settingsState;
  let reads=0;
  const radios=['liquid-glass','editorial-studio','signal-instrument','paper-atelier'].map(value=>({value,checked:false,addEventListener:(name,f)=>events[value]=f}));
  const ctx=vm.createContext({document:{documentElement:root,querySelectorAll:()=>radios,getElementById:()=>status,addEventListener:(name,f)=>events[name]=f},localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)},chrome:{storage:{local:{get:async keys=>{const n=reads++;if(read)return read(keys,n,data);return Object.fromEntries(keys.map(k=>[k,data[k]]));},set:async patch=>{if(write)await write(patch);Object.assign(data,patch);}},onChanged:{addListener:f=>listeners.push(f)}}},SparkI18n:{t:k=>k}});
  vm.runInContext(source,ctx);
  return {api:ctx.SparkVisualStyle,reset:()=>ctx.SparkVisualStyle.reset(patch=>ctx.chrome.storage.local.set(patch)),commit:patch=>ctx.chrome.storage.local.set(patch),data,events,cache,status,root,radios,emit:(value)=>listeners[0]({uiVisualStyle:{newValue:value}},'local'),emitTheme:value=>listeners[0]({uiTheme:{newValue:value}},'local')};
}
test('late initialization cannot replace a user style selection or its cache',async()=>{
  const initial=deferred();const s=harness({read:(keys,n,data)=>n===0?initial.promise:{uiVisualStyle:data.uiVisualStyle}});
  const saving=s.api.save('paper-atelier');
  initial.resolve({uiVisualStyle:'editorial-studio',uiTheme:'dark'});
  await s.api.ready;await saving;
  assert.equal(s.root.dataset.visualStyle,'paper-atelier');assert.equal(s.cache.get('spark.visual-style'),'paper-atelier');
});
test('style controls respond while initialization is still pending',async()=>{
  const initial=deferred();const s=harness({read:(keys,n,data)=>n===0?initial.promise:{uiVisualStyle:data.uiVisualStyle}});
  const loaded=s.events.DOMContentLoaded();
  assert.equal(typeof s.events['paper-atelier'],'function');
  s.radios[3].checked=true;s.events['paper-atelier']();
  initial.resolve({uiVisualStyle:'editorial-studio'});await loaded;await s.api.ready;
  assert.equal(s.root.dataset.visualStyle,'paper-atelier');
});
test('reset is protected from storage events while its write is pending',async()=>{
  const gate=deferred(),started=deferred();const s=harness({stored:{uiVisualStyle:'paper-atelier'},write:()=>{started.resolve();return gate.promise;}});await s.api.ready;
  const saving=s.reset();await started.promise;
  await s.emit('paper-atelier');assert.equal(s.root.dataset.visualStyle,'liquid-glass');
  gate.resolve();await saving;assert.equal(s.data.uiVisualStyle,'liquid-glass');
});
test('superseded writes cannot announce success before the final selection is stored',async()=>{
  const last=deferred(),started=deferred();const s=harness({write:p=>{if(p.uiVisualStyle==='paper-atelier'){started.resolve();return last.promise;}}});await s.api.ready;
  const first=s.api.save('editorial-studio'),second=s.api.save('paper-atelier');
  await first;await started.promise;assert.notEqual(s.status.textContent,'styleSaved');
  last.resolve();await second;assert.equal(s.status.textContent,'styleSaved');
});
test('failed final write restores the last persisted style in UI and cache',async()=>{
  const s=harness({write:p=>{if(p.uiVisualStyle==='paper-atelier')throw Error('synthetic failure');}});await s.api.ready;
  await s.api.save('editorial-studio');await s.api.save('paper-atelier');
  assert.equal(s.data.uiVisualStyle,'editorial-studio');assert.equal(s.root.dataset.visualStyle,'editorial-studio');assert.equal(s.cache.get('spark.visual-style'),'editorial-studio');assert.equal(s.status.textContent,'styleSaveFailed');
});
test('a delayed storage event reads the current persisted style rather than reverting to its stale value',async()=>{
  const s=harness();await s.api.ready;await s.api.save('paper-atelier');
  await s.emit('editorial-studio');assert.equal(s.root.dataset.visualStyle,'paper-atelier');
  s.data.uiVisualStyle='signal-instrument';await s.emit('signal-instrument');assert.equal(s.root.dataset.visualStyle,'signal-instrument');
});
test('a storage refresh finishing after a new selection cannot overwrite it',async()=>{
  const stale=deferred();const s=harness({read:(keys,n,data)=>n===1?stale.promise:{uiVisualStyle:data.uiVisualStyle}});await s.api.ready;
  const refresh=s.emit('editorial-studio');const saving=s.api.save('paper-atelier');
  stale.resolve({uiVisualStyle:'editorial-studio'});await refresh;await saving;assert.equal(s.root.dataset.visualStyle,'paper-atelier');
});
test('read failures do not poison later saves or overwrite unrelated settings',async()=>{
  const s=harness({read:(keys,n,data)=>{if(n===0)throw Error('synthetic read failure');return {uiVisualStyle:data.uiVisualStyle};}});await s.api.ready;await s.api.save('paper-atelier');
  assert.equal(s.root.dataset.visualStyle,'paper-atelier');assert.equal(s.data.aiProfiles[0].id,'dummy-profile');assert.equal(s.status.textContent,'styleSaved');
});

test('an early style choice does not suppress independent stored theme restoration',async()=>{
  const initial=deferred();const s=harness({cachedMode:'light',read:(keys,n,data)=>n===0?initial.promise:{uiVisualStyle:data.uiVisualStyle}});
  const saving=s.api.save('paper-atelier');initial.resolve({uiVisualStyle:'editorial-studio',uiTheme:'dark'});await s.api.ready;await saving;
  assert.equal(s.root.dataset.theme,'dark');assert.equal(s.cache.get('spark.appearance-mode'),'dark');assert.equal(s.root.dataset.visualStyle,'paper-atelier');
});
test('an explicit theme reset or change wins over a delayed bootstrap theme',async()=>{
  for(const reset of [true,false]){
    const initial=deferred();const s=harness({cachedMode:'system',read:(keys,n,data)=>n===0?initial.promise:{uiVisualStyle:data.uiVisualStyle}});
    const saving=reset?s.reset():Promise.resolve();s.root.dataset.theme=reset?'system':'light';
    initial.resolve({uiVisualStyle:'editorial-studio',uiTheme:'dark'});await s.api.ready;await saving;
    assert.equal(s.root.dataset.theme,reset?'system':'light');assert.notEqual(s.cache.get('spark.appearance-mode'),'dark');
  }
});

test('a new selection clears the previous save announcement while its write is pending',async()=>{
  const gate=deferred(),started=deferred();const s=harness({write:patch=>{if(patch.uiVisualStyle==='paper-atelier'){started.resolve();return gate.promise;}}});await s.api.ready;
  await s.api.save('editorial-studio');assert.equal(s.status.textContent,'styleSaved');
  const saving=s.api.save('paper-atelier');await started.promise;assert.equal(s.status.textContent,'');gate.resolve();await saving;assert.equal(s.status.textContent,'styleSaved');
});
test('two Settings windows converge to storage even when earlier change events arrive late',async()=>{
  const shared={uiVisualStyle:'liquid-glass',uiTheme:'dark'},gate=deferred(),started=deferred();
  const first=harness({shared,write:()=>{started.resolve();return gate.promise;}}),second=harness({shared});await Promise.all([first.api.ready,second.api.ready]);
  const saving=first.api.save('editorial-studio');await started.promise;await second.api.save('paper-atelier');await first.emit('paper-atelier');
  assert.equal(first.root.dataset.visualStyle,'editorial-studio');gate.resolve();await saving;
  await Promise.all([first.emit('paper-atelier'),second.emit('paper-atelier')]);
  assert.equal(shared.uiVisualStyle,'editorial-studio');assert.equal(first.root.dataset.visualStyle,shared.uiVisualStyle);assert.equal(second.root.dataset.visualStyle,shared.uiVisualStyle);
});


test('reset failure remains distinct from a later successful style-only operation',async()=>{
  const s=harness({write:patch=>{if(Object.hasOwn(patch,'uiTheme'))throw Error('synthetic reset failure');}});await s.api.ready;
  const reset=await s.reset();const style=await s.api.save('paper-atelier');
  assert.equal(reset.ok,false);assert.equal(reset.kind,'reset');assert.equal(style.ok,true);assert.equal(style.kind,'style');
  assert.equal(s.data.uiTheme,'dark');assert.equal(s.data.uiVisualStyle,'paper-atelier');assert.equal(s.status.textContent,'appearanceResetFailed');
  s.api.clearResetFailure();assert.equal(s.status.textContent,'');
});
test('superseded reset still returns its own failure and later reset clears it',async()=>{
  let fail=true;const gate=deferred(),started=deferred();
  const s=harness({write:async patch=>{if(Object.hasOwn(patch,'uiTheme')&&fail){started.resolve();await gate.promise;throw Error('synthetic reset failure');}}});await s.api.ready;
  const reset=s.reset();await started.promise;const styles=[s.api.save('editorial-studio'),s.api.save('signal-instrument'),s.api.save('paper-atelier')];gate.resolve();
  assert.equal((await reset).ok,false);await Promise.all(styles);assert.equal(s.status.textContent,'appearanceResetFailed');
  fail=false;const retry=await s.reset();assert.equal(retry.ok,true);assert.equal(s.status.textContent,'appearanceResetSaved');assert.equal(s.data.uiTheme,'system');
});
test('successful reset is not misreported when the following style write fails',async()=>{
  const s=harness({write:patch=>{if(patch.uiVisualStyle==='paper-atelier')throw Error('synthetic style failure');}});await s.api.ready;
  assert.equal((await s.reset()).ok,true);assert.equal((await s.api.save('paper-atelier')).ok,false);
  assert.equal(s.data.uiTheme,'system');assert.equal(s.root.dataset.visualStyle,'liquid-glass');assert.equal(s.status.textContent,'styleSaveFailed');
});


test('Settings initialization blocks style writes and reset even through direct API calls',async()=>{
  const writes=[];const s=harness({settingsState:'initializing',write:p=>writes.push(p)});await s.api.ready;
  assert.equal((await s.api.save('paper-atelier')).ok,false);assert.equal((await s.reset()).ok,false);assert.equal(writes.length,0);assert.equal(s.root.dataset.visualStyle,'liquid-glass');
  s.root.dataset.settingsState='failed';assert.equal((await s.api.save('paper-atelier')).ok,false);assert.equal(writes.length,0);
  s.root.dataset.settingsState='ready';assert.equal((await s.api.save('paper-atelier')).ok,true);assert.equal(writes.length,1);
});
test('failed style write and failed recovery read restore the last known saved style and cache',async()=>{
  let failed=false;const s=harness({stored:{uiVisualStyle:'editorial-studio'},read:(keys,n,data)=>{if(failed)throw Error('synthetic read failure');return Object.fromEntries(keys.map(k=>[k,data[k]]));},write:()=>{failed=true;throw Error('synthetic write failure');}});await s.api.ready;
  assert.equal((await s.api.save('paper-atelier')).ok,false);assert.equal(s.data.uiVisualStyle,'editorial-studio');assert.equal(s.root.dataset.visualStyle,'editorial-studio');assert.equal(s.cache.get('spark.visual-style'),'editorial-studio');assert.equal(s.radios.find(r=>r.checked).value,'editorial-studio');assert.equal(s.status.textContent,'styleSaveFailed');
});
test('a delayed theme event refreshes saved cache without replacing a manual preview',async()=>{
  const s=harness();await s.api.ready;s.api.markThemePreview();s.root.dataset.theme='light';s.data.uiTheme='system';await s.emitTheme('dark');
  assert.equal(s.cache.get('spark.appearance-mode'),'system');assert.equal(s.root.dataset.theme,'light');
});
test('a theme event before bootstrap wins over the stale initial theme read',async()=>{
  const initial=deferred();const s=harness({cachedMode:'light',read:(keys,n,data)=>n===0?initial.promise:Object.fromEntries(keys.map(k=>[k,data[k]]))});
  s.data.uiTheme='system';await s.emitTheme('system');initial.resolve({uiVisualStyle:'liquid-glass',uiTheme:'dark'});await s.api.ready;
  assert.equal(s.cache.get('spark.appearance-mode'),'system');assert.equal(s.root.dataset.theme,'system');
});
test('older theme refresh cannot replace cache after a newer response',async()=>{
  const older=deferred();const s=harness({read:(keys,n,data)=>n===1?older.promise:Object.fromEntries(keys.map(k=>[k,data[k]]))});await s.api.ready;
  const first=s.emitTheme('light');s.data.uiTheme='system';await s.emitTheme('system');older.resolve({uiTheme:'light'});await first;
  assert.equal(s.cache.get('spark.appearance-mode'),'system');assert.equal(s.root.dataset.theme,'system');
});


test('an authoritative owner snapshot updates saved theme cache and rejects older bootstrap',async()=>{
  const initial=deferred();const s=harness({cachedMode:'light',read:(keys,n,data)=>n===0?initial.promise:Object.fromEntries(keys.map(k=>[k,data[k]]))});
  s.root.dataset.theme='system';s.api.markThemePreview('system');s.root.dataset.theme='light';s.api.markThemePreview();
  initial.resolve({uiVisualStyle:'liquid-glass',uiTheme:'dark'});await s.api.ready;
  assert.equal(s.cache.get('spark.appearance-mode'),'system');assert.equal(s.root.dataset.theme,'light');
});
test('a failed style write cannot conceal its failure behind an earlier failed reset',async()=>{
  const s=harness({write:()=>{throw Error('synthetic write failure');}});await s.api.ready;
  await s.reset();await s.api.save('paper-atelier');
  assert.match(s.status.textContent,/appearanceResetFailed/);assert.match(s.status.textContent,/styleSaveFailed/);
});


test('saving manual preferences clears reset failure without discarding an independent style failure',async()=>{
  let fail=true;const s=harness({write:()=>{if(fail)throw Error('synthetic write failure');}});await s.api.ready;
  await s.reset();await s.api.save('paper-atelier');s.api.clearResetFailure();assert.equal(s.status.textContent,'styleSaveFailed');
  fail=false;await s.api.save('paper-atelier');assert.equal(s.status.textContent,'styleSaved');
});

// Full resets delegate to the cross-window settings writer; style-only writes remain disjoint.
test('reset without a coordinated writer fails closed and does not write defaults',async()=>{
  const patches=[];const s=harness({stored:{uiVisualStyle:'paper-atelier'},write:patch=>patches.push(patch)});await s.api.ready;
  const result=await s.api.reset();
  assert.equal(result.ok,false);assert.equal(result.kind,'reset');assert.equal(patches.length,0);
  assert.equal(s.data.uiTheme,'dark');assert.equal(s.data.uiVisualStyle,'paper-atelier');
  assert.equal(s.root.dataset.visualStyle,'paper-atelier');assert.equal(s.status.textContent,'appearanceResetFailed');
});
test('reset delegates one immutable appearance patch to its coordinated writer',async()=>{
  const patches=[];const s=harness({write:patch=>patches.push(patch)});await s.api.ready;let calls=0;
  const result=await s.api.reset(async patch=>{
    calls++;assert.equal(Object.isFrozen(patch),true);
    assert.deepEqual(JSON.parse(JSON.stringify(patch)),{uiVisualStyle:'liquid-glass',uiTheme:'system',uiBackdropColor:'#90adce',uiBackdropStrength:65});
    await s.commit(patch);
  });
  assert.equal(calls,1);assert.equal(result.ok,true);assert.equal(patches.length,1);
  assert.equal(s.data.aiProfiles[0].id,'dummy-profile');assert.equal(s.cache.get('spark.appearance-mode'),'system');
});
test('a rejected coordinated writer leaves reset failure visible after a style-only success',async()=>{
  const patches=[];const s=harness({write:patch=>patches.push(patch)});await s.api.ready;
  const result=await s.api.reset(async()=>{throw Error('synthetic conflict');});
  assert.equal(result.ok,false);assert.equal(patches.length,0);assert.equal(s.data.uiTheme,'dark');
  assert.equal((await s.api.save('paper-atelier')).ok,true);assert.equal(patches.length,1);
  assert.deepEqual(Object.keys(patches[0]),['uiVisualStyle']);assert.equal(s.status.textContent,'appearanceResetFailed');
});
test('the reset writer stays in the local style queue until its commit settles',async()=>{
  const gate=deferred(),entered=deferred(),patches=[];
  const s=harness({write:patch=>patches.push(patch.uiVisualStyle)});await s.api.ready;
  const first=s.api.save('editorial-studio');
  const reset=s.api.reset(async patch=>{entered.resolve();await gate.promise;await s.commit(patch);});
  const last=s.api.save('paper-atelier');
  await first;await entered.promise;assert.deepEqual(patches,['editorial-studio']);
  assert.equal(s.root.dataset.visualStyle,'paper-atelier');assert.notEqual(s.status.textContent,'appearanceResetSaved');
  gate.resolve();const result=await reset;await last;
  assert.equal(result.ok,true);assert.deepEqual(patches,['editorial-studio','liquid-glass','paper-atelier']);
  assert.equal(s.data.uiTheme,'system');assert.equal(s.data.uiVisualStyle,'paper-atelier');
});

test('a late reset receipt refreshes the latest saved theme without replacing a new preview',async()=>{
  for(const delivery of ['seen','pending','read failed']){
    const written=deferred(),receipt=deferred();
    let failThemeRead=false;
    const s=harness({read:(keys,_n,data)=>{
      if(failThemeRead&&keys.length===1&&keys[0]==='uiTheme')throw Error('synthetic theme read failure');
      return Object.fromEntries(keys.map(key=>[key,data[key]]));
    }});
    await s.api.ready;s.api.markThemePreview();s.root.dataset.theme='system';
    const reset=s.api.reset(async patch=>{await s.commit(patch);written.resolve();await receipt.promise;});
    await written.promise;assert.equal(s.data.uiTheme,'system');
    s.api.markThemePreview();s.root.dataset.theme='dark';
    // A second Settings window saves a new theme before this callback returns.
    s.data.uiTheme='light';
    if(delivery!=='pending')await s.emitTheme('light');
    failThemeRead=delivery==='read failed';
    receipt.resolve();
    assert.equal((await reset).ok,true,delivery);
    assert.equal(s.cache.get('spark.appearance-mode'),'light',delivery);
    assert.equal(s.root.dataset.theme,'dark',delivery);
    assert.equal(s.status.textContent,'appearanceResetSaved',delivery);
  }
});
