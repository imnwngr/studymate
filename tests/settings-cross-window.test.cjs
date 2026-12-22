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

