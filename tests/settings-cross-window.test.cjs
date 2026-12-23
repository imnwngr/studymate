'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {clone,profile,initialSettings,sharedSettings,backgroundWorker,settingsWindow}=require('./helpers/settings-context.cjs');

// No external API or exercise is contacted. Each Settings page and the background
// worker has a separate JS global. Reads/messages/events copy values at their API
// boundary, and explicit gates (not elapsed-time sleeps) select each interleaving.
async function fixture(initial=initialSettings(),options={}){
  const shared=sharedSettings(initial);
  backgroundWorker(shared,options);
  const a=settingsWindow(shared,'A',options),b=settingsWindow(shared,'B',options);
  await Promise.all([a.ready(),b.ready()]);
  return {shared,a,b};
}
async function addProfile(page){
  page.node('newProvider').value='openai';
  await page.click('addProfile');
  await page.change('profileName','Second ordinary profile');
  await page.change('model','dummy-model-2');
  await page.change('apiKey','dummy-key-2');
  return page.state().editingId;
}
async function save(page){await page.click('save');}

// These three assertions reproduce the original ordinary UI bugs at a06a3dea.
test('regression: a preference-only Save preserves a provider added in another Settings window',async()=>{
  const {shared,a,b}=await fixture();
  const id=await addProfile(a);await save(a);
  // Intentionally delay all onChanged deliveries until after the second Save.
  await b.change('uiTheme','light','change');await save(b);
  assert.equal(shared.data.aiProfiles.length,2);
  assert.ok(shared.data.aiProfiles.some(p=>p.id===id));
  assert.equal(shared.data.uiTheme,'light');
});
test('regression: a provider edit does not block synchronization of an unrelated saved theme',async()=>{
  const {shared,a,b}=await fixture();
  await a.change('model','unsaved-model');
  await b.change('uiTheme','light','change');await save(b);await shared.flushEvents();
  assert.equal(a.node('uiTheme').value,'light');
  assert.equal(a.node('model').value,'unsaved-model');
  await save(a);
  assert.equal(shared.data.uiTheme,'light');
  assert.equal(shared.data.aiProfiles[0].model,'unsaved-model');
});
test('regression: switching the edited profile discards a late Test Connection result',async()=>{
  const initial=initialSettings();initial.aiProfiles.push(profile('p2'));
  const {shared,a}=await fixture(initial);
  const result=shared.hold('message','A',m=>m.type==='SPARK_TEST_PROVIDER');
  const pending=a.click('testConnection');await result.entered;
  await a.selectProfile('p2');result.resolve();await pending;
  assert.equal(a.connection(),'');
  assert.equal(a.node('testConnection').disabled,false);
});

const preferences=[
  {group:'language',edit:p=>p.change('uiLanguage','vi','change'),expected:{uiLanguage:'vi'},node:'uiLanguage'},
  {group:'theme',edit:p=>p.change('uiTheme','light','change'),expected:{uiTheme:'light'},node:'uiTheme'},
  {group:'wallpaper',edit:p=>p.color('#abcdef',37),expected:{uiBackdropColor:'#abcdef',uiBackdropStrength:37}},
  {group:'automation',edit:p=>p.change('autoNext',true,'change'),expected:{autoNext:true},node:'autoNext'}
];
for(const preference of preferences){
  test(`an unsaved provider edit survives clean ${preference.group} synchronization and saves only providers`,async()=>{
    const {shared,a,b}=await fixture();await a.change('model','local-model');
    a.node('model').focus();a.node('model').selectionStart=3;
    const field=a.node('model');await preference.edit(b);await save(b);await shared.flushEvents();
    for(const [key,value]of Object.entries(preference.expected))assert.equal(a.state()[key],value);
    assert.equal(a.node('model'),field);assert.equal(a.context.document.activeElement,field);
    assert.equal(field.selectionStart,3);assert.equal(field.value,'local-model');assert.equal(a.dirty(),true);
    await save(a);const write=shared.writes().at(-1).payload;
    assert.deepEqual(Object.keys(write).sort(),['activeProfileId','aiMode','aiProfiles']);
    for(const [key,value]of Object.entries(preference.expected))assert.equal(shared.data[key],value);
  });
}
const providerChanges=[
  ['add',async p=>addProfile(p)],
  ['remove',async p=>{await p.selectProfile('p2');await p.click('removeProfile');}],
  ['key',p=>p.change('apiKey','dummy-new-key')],
  ['mode',p=>p.mode('compare')],
  ['active selection',p=>p.change('activeProfile','p2','change')]
];
for(const [name,edit]of providerChanges){
  test(`a delayed event cannot let an unrelated Save undo another window's provider ${name}`,async()=>{
    const initial=initialSettings();initial.aiProfiles.push(profile('p2'));
    const {shared,a,b}=await fixture(initial);await edit(a);await save(a);
    const expected=clone({aiProfiles:shared.data.aiProfiles,aiMode:shared.data.aiMode,activeProfileId:shared.data.activeProfileId});
    await b.change('autoNext',true,'change');await save(b);
    for(const [key,value]of Object.entries(expected))assert.deepEqual(shared.data[key],value);
    assert.equal(shared.data.autoNext,true);
    await shared.flushEvents({reverse:true});
    assert.deepEqual(b.state().profiles,expected.aiProfiles);
    assert.equal(b.state().aiMode,expected.aiMode);assert.equal(b.state().activeProfileId,expected.activeProfileId);
  });
}
test('two real Settings contexts do not share mutable provider arrays, messages or read snapshots',async()=>{
  const {shared,a,b}=await fixture();await a.change('apiKey','dummy-A-only');
  assert.equal(shared.data.aiProfiles[0].apiKey,'dummy-p1');assert.equal(b.state().profiles[0].apiKey,'dummy-p1');
  const read=shared.hold('get','worker',keys=>keys.includes('aiProfiles'));
  const pending=save(a);await read.entered;
  await a.change('model','later-unsaved');read.resolve();await pending;
  assert.equal(shared.data.aiProfiles[0].model,'dummy-model');
  assert.equal(a.node('model').value,'later-unsaved');assert.equal(a.dirty(),true);
});
test('same-group conflict blocks the whole Save and confirmed reload discards only conflicting edits',async()=>{
  const {shared,a,b}=await fixture();await a.change('model','saved-by-A');await b.change('model','draft-in-B');
  await b.change('uiTheme','light','change');await save(a);const before=shared.writes().length;
  await save(b);
  assert.equal(shared.writes().length,before);assert.equal(shared.data.uiTheme,'dark');
  assert.equal(b.node('model').value,'draft-in-B');assert.equal(b.dirty(),true);assert.equal(b.node('reloadSettings').hidden,false);
  await b.click('reloadSettings');
  assert.equal(b.node('model').value,'saved-by-A');assert.equal(b.node('uiTheme').value,'light');assert.equal(b.dirty(),true);
  await save(b);assert.equal(shared.data.uiTheme,'light');assert.equal(shared.data.aiProfiles[0].model,'saved-by-A');assert.equal(b.dirty(),false);
});
test('cancelling conflict reload preserves both provider draft and unrelated preference draft',async()=>{
  const {shared,a,b}=await fixture(initialSettings(),{confirm:()=>false});
  await a.change('model','saved-by-A');await b.change('model','draft-in-B');await b.change('autoNext',true,'change');
  await save(a);await save(b);await b.click('reloadSettings');
  assert.equal(b.node('model').value,'draft-in-B');assert.equal(b.node('autoNext').checked,true);assert.equal(b.dirty(),true);
  assert.equal(shared.data.autoNext,false);
});
test('editing a conflicting group while its reload read is pending cannot discard that newer draft',async()=>{
  const {shared,a,b}=await fixture();await a.change('model','saved-by-A');await b.change('model','draft-in-B');await save(a);await save(b);
  const read=shared.hold('get','B',keys=>keys.includes('aiProfiles'));
  const reload=b.click('reloadSettings');await read.entered;await b.change('model','newer-B-draft');read.resolve();await reload;
  assert.equal(b.node('model').value,'newer-B-draft');assert.equal(b.dirty(),true);assert.equal(b.node('reloadSettings').hidden,false);
});
test('simultaneous same-group Saves serialize read/compare/write and leave the loser dirty',async()=>{
  const {shared,a,b}=await fixture();await a.change('model','first-writer');await b.change('model','second-writer');
  const write=shared.hold('set','worker');const pendingA=save(a);const first=await write.entered;
  const pendingB=save(b);await shared.observed('lock-request','worker',(_p,o)=>o.id>first.id);
  assert.equal(shared.writes().length,1);write.resolve();await Promise.all([pendingA,pendingB]);
  assert.equal(shared.data.aiProfiles[0].model,'first-writer');assert.equal(shared.writes().length,1);
  assert.equal(a.dirty(),false);assert.equal(b.dirty(),true);assert.equal(b.node('reloadSettings').hidden,false);
});
test('simultaneous disjoint-group Saves preserve both changes',async()=>{
  const {shared,a,b}=await fixture();await a.change('model','new-model');await b.change('uiTheme','light','change');
  const write=shared.hold('set','worker');const pendingA=save(a);const first=await write.entered;
  const pendingB=save(b);await shared.observed('lock-request','worker',(_p,o)=>o.id>first.id);
  write.resolve();await Promise.all([pendingA,pendingB]);
  assert.equal(shared.data.aiProfiles[0].model,'new-model');assert.equal(shared.data.uiTheme,'light');
  assert.equal(shared.writes().length,2);assert.equal(a.dirty(),false);assert.equal(b.dirty(),false);
});
test('simultaneous provider creation never silently drops the second draft',async()=>{
  const {shared,a,b}=await fixture();const firstId=await addProfile(a),secondId=await addProfile(b);
  const write=shared.hold('set','worker');const pendingA=save(a);const first=await write.entered;
  const pendingB=save(b);await shared.observed('lock-request','worker',(_p,o)=>o.id>first.id);
  write.resolve();await Promise.all([pendingA,pendingB]);
  assert.deepEqual(shared.data.aiProfiles.map(p=>p.id),['p1',firstId]);
  assert.ok(b.state().profiles.some(p=>p.id===secondId));assert.equal(b.dirty(),true);
});
test('same preference group is conflicting even though provider values are unchanged',async()=>{
  const {shared,a,b}=await fixture();await a.change('uiTheme','light','change');await b.change('uiTheme','system','change');
  await save(a);await save(b);assert.equal(shared.data.uiTheme,'light');assert.equal(b.node('uiTheme').value,'system');assert.equal(b.dirty(),true);
});
test('an old saved value reverted during a pending two-group Save remains unsaved afterwards',async()=>{
  const {shared,a}=await fixture();await a.change('model','submitted-model');await a.change('uiTheme','light','change');
  const write=shared.hold('set','worker');const pending=save(a);await write.entered;
  await a.change('uiTheme','dark','change');write.resolve();await pending;
  assert.equal(shared.data.uiTheme,'light');assert.equal(shared.data.aiProfiles[0].model,'submitted-model');
  assert.equal(a.node('uiTheme').value,'dark');assert.equal(a.dirty(),true);
  await save(a);assert.equal(shared.data.uiTheme,'dark');assert.equal(a.dirty(),false);
});
test('new edits during permission approval do not mutate the accepted Save snapshot',async()=>{
  const {shared,a}=await fixture();await a.change('model','submitted-model');
  const permission=shared.hold('permission','A');const pending=save(a);await permission.entered;
  assert.equal(shared.lockLog.length,0);await a.change('model','later-model');await a.change('autoNext',true,'change');
  permission.resolve();await pending;
  assert.equal(shared.data.aiProfiles[0].model,'submitted-model');assert.equal(shared.data.autoNext,false);
  assert.equal(a.node('model').value,'later-model');assert.equal(a.node('autoNext').checked,true);assert.equal(a.dirty(),true);
});

for(const [name,edit]of [
  ['API key',p=>p.change('apiKey','dummy-revised')],
  ['model',p=>p.change('model','dummy-revised')],
  ['response format',p=>p.change('responseFormat','prompt_only')],
  ['endpoint',p=>p.change('endpoint','https://api.openai.com/v2/chat/completions')],
  ['provider',p=>p.change('provider','ollama','change')],
  ['deletion',p=>p.click('removeProfile')]
]){
  test(`Test Connection invalidates a completed result after ${name} changes`,async()=>{
    const {a}=await fixture();await a.click('testConnection');
    assert.equal(a.connection(),a.translate('connectionConnected'));
    await edit(a);assert.equal(a.connection(),'');assert.equal(a.node('testConnection').disabled,false);
  });
  test(`Test Connection ignores a late response after ${name} changes`,async()=>{
    const {shared,a}=await fixture();const gate=shared.hold('message','A',m=>m.type==='SPARK_TEST_PROVIDER');
    const pending=a.click('testConnection');await gate.entered;await edit(a);gate.resolve();await pending;
    assert.equal(a.connection(),'');assert.equal(a.node('testConnection').disabled,false);
  });
}
test('Test Connection sends nothing after its ordinary endpoint edit during permission approval',async()=>{
  const {shared,a}=await fixture();const gate=shared.hold('permission','A');
  const pending=a.click('testConnection');await gate.entered;
  await a.change('endpoint','https://api.openai.com/v2/chat/completions');gate.resolve();await pending;
  assert.equal(shared.operations.filter(o=>o.type==='message'&&o.payload.type==='SPARK_TEST_PROVIDER').length,0);
  assert.equal(a.connection(),'');assert.equal(a.node('testConnection').disabled,false);
});
test('the old connection finally handler cannot enable a newer connection test button',async()=>{
  const {shared,a}=await fixture();const old=shared.hold('message','A',m=>m.type==='SPARK_TEST_PROVIDER');
  const first=a.click('testConnection');await old.entered;await a.change('model','second-test-model');
  const current=shared.hold('message','A',m=>m.type==='SPARK_TEST_PROVIDER');
  const second=a.click('testConnection');await current.entered;old.resolve();await first;
  assert.equal(a.node('testConnection').disabled,true);assert.equal(a.connection(),a.translate('connectionTesting'));
  current.resolve();await second;assert.equal(a.node('testConnection').disabled,false);assert.equal(a.connection(),a.translate('connectionConnected'));
});
test('a stale connection failure cannot overwrite a newer successful result',async()=>{
  const {shared,a}=await fixture();const old=shared.hold('message','A',m=>m.type==='SPARK_TEST_PROVIDER');
  const first=a.click('testConnection');await old.entered;await a.change('model','second-test-model');
  await a.click('testConnection');assert.equal(a.connection(),a.translate('connectionConnected'));
  old.reject(Error('ordinary simulated transport failure'));await first;
  assert.equal(a.connection(),a.translate('connectionConnected'));assert.equal(a.node('testConnection').disabled,false);
});
test('unrelated appearance edits do not invalidate an unchanged pending connection test',async()=>{
  const {shared,a}=await fixture();const gate=shared.hold('message','A',m=>m.type==='SPARK_TEST_PROVIDER');
  const pending=a.click('testConnection');await gate.entered;await a.change('uiTheme','light','change');
  a.color('#aabbcc',30);await a.change('autoNext',true,'change');gate.resolve();await pending;
  assert.equal(a.connection(),a.translate('connectionConnected'));assert.equal(a.node('testConnection').disabled,false);
});
for(const language of ['en','vi','zh-CN','zh-TW']){
  test(`connection success and generic failure are localized in ${language} without raw error text`,async()=>{
    const initial=initialSettings();initial.uiLanguage=language;
    const {a}=await fixture(initial);await a.click('testConnection');assert.equal(a.connection(),a.translate('connectionConnected'));
    a.messageResult({ok:false,error:'ordinary fake provider failure dummy-p1'});await a.click('testConnection');
    assert.equal(a.connection(),a.translate('connectionFailed'));assert.equal(a.connection().includes('dummy-p1'),false);
    a.permissionResult(false);await a.click('testConnection');assert.notEqual(a.connection(),a.translate('connectionConnected'));
    assert.equal(a.node('testConnection').disabled,false);
  });
}
test('external replacement of a clean edited provider invalidates its old connection result',async()=>{
  const {shared,a,b}=await fixture();await b.click('testConnection');
  await a.change('model','remote-model');await save(a);await shared.flushEvents();
  assert.equal(b.node('model').value,'remote-model');assert.equal(b.connection(),'');
});

for(const operation of ['get','set']){
  test(`a worker ${operation} failure leaves the draft dirty, storage unchanged and controls retryable`,async()=>{
    const {shared,a}=await fixture();const before=clone(shared.data);await a.change('model','new-model');
    const failure=shared.hold(operation,'worker');const pending=save(a);await failure.entered;
    failure.reject(Error('synthetic storage failure dummy-p1'));await pending;
    assert.deepEqual(shared.data,before);assert.equal(a.dirty(),true);assert.equal(a.node('save').disabled,false);
    assert.equal(a.status().includes('dummy-p1'),false);
    await save(a);assert.equal(shared.data.aiProfiles[0].model,'new-model');assert.equal(a.dirty(),false);
  });
}
test('denied permission dispatches no provider commit and preserves the local draft',async()=>{
  const {shared,a}=await fixture();a.permissionResult(false);await a.change('model','new-model');await save(a);
  assert.equal(shared.writes().length,0);assert.equal(shared.lockLog.length,0);assert.equal(a.dirty(),true);
  assert.equal(a.node('save').disabled,false);assert.equal(a.node('model').value,'new-model');
});
test('worker rechecks revoked permission rather than trusting an earlier successful UI request',async()=>{
  const {shared,a}=await fixture();await a.change('model','new-model');
  const gate=shared.hold('message','A',m=>m.type==='SPARK_SETTINGS_COMMIT');const pending=save(a);await gate.entered;
  shared.grantedOrigins.clear();gate.resolve();await pending;
  assert.equal(shared.writes().length,0);assert.equal(a.dirty(),true);
});
test('without worker Web Locks, Save and Reset fail closed without storage writes',async()=>{
  const {shared,a}=await fixture(initialSettings(),{locks:false});const before=clone(shared.data);
  await a.change('model','new-model');await save(a);assert.equal(a.dirty(),true);assert.equal(a.node('save').disabled,false);
  await a.click('resetAppearance');assert.deepEqual(shared.data,before);assert.equal(shared.writes().length,0);
  assert.equal(a.node('resetAppearance').disabled,false);
});
test('successful Reset persists only appearance while preserving an unsaved provider edit',async()=>{
  const initial=initialSettings();initial.uiBackdropColor='#abcdef';initial.uiBackdropStrength=27;initial.uiVisualStyle='paper-atelier';
  const {shared,a}=await fixture(initial);await a.change('model','provider-draft');await a.click('resetAppearance');
  assert.equal(shared.data.uiTheme,'system');assert.equal(shared.data.uiBackdropColor,'#90adce');assert.equal(shared.data.uiBackdropStrength,65);
  assert.equal(shared.data.uiVisualStyle,'liquid-glass');assert.equal(shared.data.aiProfiles[0].model,'dummy-model');
  assert.equal(a.node('model').value,'provider-draft');assert.equal(a.dirty(),true);
  await save(a);assert.equal(shared.data.aiProfiles[0].model,'provider-draft');assert.equal(a.dirty(),false);
});
test('a failed Reset marker survives conflict reload and a later provider-only Save',async()=>{
  const {shared,a,b}=await fixture();await a.change('model','provider-draft');
  await b.change('uiTheme','light','change');b.color('#abcdef',27);await save(b);
  await a.click('resetAppearance');
  assert.equal(a.node('styleSaveStatus').textContent.includes(a.translate('appearanceResetFailed')),true);
  // A conflict reload is the explicit UI operation that discards only the failed
  // appearance drafts; the provider draft is still ours and remains dirty.
  await a.click('reloadSettings');assert.equal(a.node('model').value,'provider-draft');
  await save(a);
  assert.deepEqual(Object.keys(shared.writes().at(-1).payload).sort(),['activeProfileId','aiMode','aiProfiles']);
  assert.equal(shared.data.aiProfiles[0].model,'provider-draft');
  assert.equal(a.node('styleSaveStatus').textContent.includes(a.translate('appearanceResetFailed')),true);
});
test('Reset conflicts with another window Save of the same theme instead of overwriting it',async()=>{
  const {shared,a,b}=await fixture();await a.change('uiTheme','light','change');
  const gate=shared.hold('set','worker');const pendingSave=save(a);const first=await gate.entered;
  const pendingReset=b.click('resetAppearance');await shared.observed('lock-request','worker',(_p,o)=>o.id>first.id);
  gate.resolve();await Promise.all([pendingSave,pendingReset]);
  assert.equal(shared.data.uiTheme,'light');assert.equal(shared.writes().length,1);
  assert.equal(b.node('reloadSettings').hidden,false);assert.equal(b.dirty(),true);
});
test('Reset and an independent provider Save serialize without losing either change',async()=>{
  const {shared,a,b}=await fixture();await a.change('model','provider-draft');
  const gate=shared.hold('set','worker');const pendingSave=save(a);const first=await gate.entered;
  const pendingReset=b.click('resetAppearance');await shared.observed('lock-request','worker',(_p,o)=>o.id>first.id);
  gate.resolve();await Promise.all([pendingSave,pendingReset]);
  assert.equal(shared.data.aiProfiles[0].model,'provider-draft');assert.equal(shared.data.uiTheme,'system');assert.equal(shared.writes().length,2);
});
test('closing during permission before background acceptance cannot dispatch a later commit',async()=>{
  const {shared,a}=await fixture();await a.change('model','unaccepted-draft');
  const gate=shared.hold('permission','A');const pending=save(a);await gate.entered;
  a.close();gate.resolve();await pending;
  assert.equal(shared.operations.filter(o=>o.type==='message'&&o.payload.type==='SPARK_SETTINGS_COMMIT').length,0);
  assert.equal(shared.writes().length,0);assert.equal(shared.data.aiProfiles[0].model,'dummy-model');
});
test('an accepted commit queued on the worker lock can finish after its Settings window closes',async()=>{
  const {shared,a,b}=await fixture();const held=await shared.holdLock();await a.change('model','accepted-draft');
  const pending=save(a);await shared.observed('lock-request','worker');a.close();
  assert.equal(shared.writes().length,0);held.release();await Promise.all([held.complete,pending]);
  assert.equal(shared.data.aiProfiles[0].model,'accepted-draft');await shared.flushEvents();assert.equal(b.node('model').value,'accepted-draft');
});
test('closing after worker write dispatch cannot release its lock and let another writer use stale state',async()=>{
  const {shared,a,b}=await fixture();await a.change('model','accepted-draft');await b.change('model','later-draft');
  const gate=shared.hold('set','worker');const pendingA=save(a);const first=await gate.entered;a.close();
  const pendingB=save(b);await shared.observed('lock-request','worker',(_p,o)=>o.id>first.id);
  assert.equal(shared.writes().length,1);gate.resolve();await Promise.all([pendingA,pendingB]);
  assert.equal(shared.data.aiProfiles[0].model,'accepted-draft');assert.equal(shared.writes().length,1);assert.equal(b.dirty(),true);
});
test('the first intentional legacy partial Save preserves credentials through a durable modern migration',async()=>{
  const initial={apiKey:'dummy-legacy',model:'legacy-model',useAI:true,uiLanguage:'en',uiTheme:'dark',autoNext:false};
  const {shared,a}=await fixture(initial);assert.equal(shared.writes().length,0);assert.equal(shared.data.apiKey,'dummy-legacy');
  await a.change('autoNext',true,'change');await save(a);
  assert.equal(shared.data.autoNext,true);assert.ok(shared.data.aiProfiles.some(p=>p.apiKey==='dummy-legacy'));
  assert.equal(Object.hasOwn(shared.data,'apiKey'),false);
  const write=shared.operations.find(o=>o.type==='set'&&o.payload.aiProfiles);
  const cleanup=shared.operations.find(o=>o.type==='remove');assert.ok(write&&cleanup);assert.ok(cleanup.id>write.id);
});
test('legacy cleanup failure can retry without overwriting newer provider settings',async()=>{
  const initial=initialSettings();Object.assign(initial,{apiKey:'dummy-legacy',model:'legacy-model',useAI:true});
  const {shared,a,b}=await fixture(initial);await a.change('model','first-model');
  const cleanup=shared.hold('remove','worker');const pending=save(a);await cleanup.entered;
  cleanup.reject(Error('synthetic cleanup failure'));await pending;
  assert.equal(shared.data.apiKey,'dummy-legacy');assert.equal(shared.data.aiProfiles[0].model,'first-model');
  await shared.flushEvents();await b.change('model','second-model');await save(b);await save(a);
  assert.equal(shared.data.aiProfiles[0].model,'second-model');assert.equal(Object.hasOwn(shared.data,'apiKey'),false);
});
test('no-dirty Save on modern settings does not manufacture a storage write',async()=>{
  const {shared,a}=await fixture();await save(a);assert.equal(shared.writes().length,0);assert.equal(shared.lockLog.length,0);
});
test('eight profiles survive unrelated Save and Add cannot create a ninth profile',async()=>{
  const initial=initialSettings();initial.aiProfiles=Array.from({length:8},(_,i)=>profile(`p${i+1}`));
  const {shared,a,b}=await fixture(initial);assert.equal(a.node('addProfile').disabled,true);await a.click('addProfile');
  assert.equal(a.state().profiles.length,8);await b.change('autoNext',true,'change');await save(b);
  assert.deepEqual(shared.data.aiProfiles,initial.aiProfiles);
});

test('a delayed older refresh cannot roll back a newer authoritative clean-group refresh',async()=>{
  const {shared,a,b}=await fixture();await a.change('uiLanguage','vi','change');await save(a);
  const read=shared.hold('get','B',keys=>keys.includes('uiLanguage'));const oldEvents=shared.flushEvents();await read.entered;
  await a.change('uiLanguage','zh-TW','change');await save(a);await shared.flushEvents();
  assert.equal(b.node('uiLanguage').value,'zh-TW');read.resolve();await oldEvents;
  assert.equal(b.node('uiLanguage').value,'zh-TW');assert.equal(b.dirty(),false);
});
test('external provider synchronization does not replace an unrelated focused language control',async()=>{
  const {shared,a,b}=await fixture();const control=b.node('uiLanguage');control.focus();control.selectionStart=1;
  await a.change('model','new-model');await save(a);await shared.flushEvents();
  assert.equal(b.node('model').value,'new-model');assert.equal(b.node('uiLanguage'),control);
  assert.equal(b.context.document.activeElement,control);assert.equal(control.selectionStart,1);
});
test('a pre-read external update is detected even when its onChanged event is still delayed',async()=>{
  const {shared,a,b}=await fixture();await a.change('model','saved-model');await b.change('model','stale-draft');
  const permission=shared.hold('permission','B');const pendingB=save(b);await permission.entered;
  await save(a);permission.resolve();await pendingB;
  assert.equal(shared.data.aiProfiles[0].model,'saved-model');assert.equal(b.dirty(),true);assert.equal(shared.writes().length,1);
});

test('a refresh begun before an own Save cannot roll back the just-saved provider form',async()=>{
  const {shared,a,b}=await fixture();await a.change('model','just-saved-model');
  await b.change('uiTheme','light','change');await save(b);
  const read=shared.hold('get','A',keys=>keys.includes('aiProfiles'));
  const oldEvents=shared.flushEvents();await read.entered;
  await save(a);assert.equal(shared.data.aiProfiles[0].model,'just-saved-model');
  // Deliberately retain the own-commit notification in the undelivered event queue.
  read.resolve();await oldEvents;
  assert.equal(a.node('model').value,'just-saved-model');assert.equal(a.dirty(),false);
});
test('ordinary appearance Save cannot clear the failure of a full appearance Reset',async()=>{
  const initial=initialSettings();initial.uiVisualStyle='paper-atelier';
  const {shared,a}=await fixture(initial);const gate=shared.hold('set','worker');
  const pending=a.click('resetAppearance');await gate.entered;gate.reject(Error('synthetic reset failure'));await pending;
  assert.equal(a.node('styleSaveStatus').textContent.includes(a.translate('appearanceResetFailed')),true);
  await save(a);assert.equal(shared.data.uiTheme,'system');assert.equal(shared.data.uiVisualStyle,'paper-atelier');
  assert.equal(a.node('styleSaveStatus').textContent.includes(a.translate('appearanceResetFailed')),true);
  await a.click('resetAppearance');assert.equal(shared.data.uiVisualStyle,'liquid-glass');
  assert.equal(a.node('styleSaveStatus').textContent,a.translate('appearanceResetSaved'));
});

// Visual-style autosave intentionally remains last-completed-write-wins across
// windows. It is not part of the guarded manual Settings groups. These assertions
// state that boundary rather than claiming the mock proves global style ordering.
for(const later of ['style','reset']){
  test(`cross-window style/Reset overlap uses the later ${later} completion without losing manual groups`,async()=>{
    const {shared,a,b}=await fixture();
    if(later==='style'){
      const gate=shared.hold('set','B',patch=>Object.hasOwn(patch,'uiVisualStyle'));
      const pending=b.context.SparkVisualStyle.save('signal-instrument');await gate.entered;
      await a.click('resetAppearance');gate.resolve();await pending;
      assert.equal(shared.data.uiVisualStyle,'signal-instrument');
    }else{
      const gate=shared.hold('set','worker');const pending=a.click('resetAppearance');await gate.entered;
      await b.context.SparkVisualStyle.save('signal-instrument');gate.resolve();await pending;
      assert.equal(shared.data.uiVisualStyle,'liquid-glass');
    }
    assert.equal(shared.data.uiTheme,'system');assert.equal(shared.data.uiBackdropColor,'#90adce');
    assert.equal(shared.data.uiBackdropStrength,65);assert.equal(shared.data.aiProfiles[0].model,'dummy-model');
    await shared.flushEvents();assert.equal(b.root.dataset.visualStyle,shared.data.uiVisualStyle);
  });
}
test('closing with Reset queued behind same-page style autosave cannot dispatch the unaccepted Reset',async()=>{
  const {shared,a}=await fixture();const gate=shared.hold('set','A',patch=>Object.hasOwn(patch,'uiVisualStyle'));
  const style=a.context.SparkVisualStyle.save('signal-instrument');await gate.entered;
  const reset=a.click('resetAppearance');a.close();gate.resolve();await Promise.all([style,reset]);
  assert.equal(shared.operations.filter(o=>o.type==='message'&&o.payload.type==='SPARK_SETTINGS_COMMIT').length,0);
  assert.equal(shared.data.uiTheme,'dark');assert.equal(shared.data.uiVisualStyle,'signal-instrument');
});

test('clearing the endpoint before replacing it also clears the previous credential',async()=>{
  const {a,shared}=await fixture();
  await a.change('endpoint','');
  await a.change('endpoint','https://synthetic.invalid/v1/chat/completions');
  assert.equal(a.node('apiKey').value,'');
  assert.equal(a.state().profiles[0].apiKey,'');
  await a.click('testConnection');
  assert.equal(shared.operations.some(op=>op.type==='message'),false);
});
test('an accepted provider save renders the canonical name',async()=>{
  const {a,shared}=await fixture();
  await a.change('profileName','');
  await a.click('save');
  assert.equal(a.node('profileName').value,shared.data.aiProfiles[0].name);
  assert.equal(a.dirty(),false);
});
