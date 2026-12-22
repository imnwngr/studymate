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

