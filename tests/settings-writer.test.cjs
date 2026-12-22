'use strict';
const nodeTest=require('node:test');
const test=(name,run)=>nodeTest(name,{timeout:2000},run);
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const copy=value=>JSON.parse(JSON.stringify(value));
const sender={id:'test-extension',url:'chrome-extension://test-extension/options.html'};
const profile=(id='one',key='synthetic-key')=>({id,name:id,provider:'custom',endpoint:'https://provider.example/v1/chat/completions',model:'synthetic-model',apiKey:key,responseFormat:'prompt_only',enabled:true});
const initial=()=>({aiProfiles:[profile()],aiMode:'single',activeProfileId:'one',uiLanguage:'en',uiTheme:'system',uiBackdropColor:'#90adce',uiBackdropStrength:65,autoNext:true});
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
function setup(stored=initial(),options={}){
  const data=copy(stored),calls={get:0,set:[],remove:[],permission:[],access:0,locks:[]};
  let listener,tail=Promise.resolve();
  const context={URL,AbortController,setTimeout,clearTimeout,console};context.self=context;
  context.navigator=options.noLocks?{}:{locks:{request(name,action){calls.locks.push(name);const result=tail.then(action);tail=result.catch(()=>{});return result;}}};
  context.chrome={runtime:{id:sender.id,getURL:file=>'chrome-extension://test-extension/'+file,onMessage:{addListener(fn){listener=fn;}}},
    permissions:{async contains(request){calls.permission.push(copy(request));return options.permission!==false;}},
    storage:{local:{async setAccessLevel(){calls.access++;},async get(){calls.get++;if(options.get)await options.get();if(Object.hasOwn(options,'getResult'))return options.getResult;return copy(data);},
      async set(patch){calls.set.push(copy(patch));if(options.set)await options.set(copy(patch));Object.assign(data,copy(patch));},
      async remove(keys){calls.remove.push([...keys]);if(options.remove)await options.remove();for(const key of keys)delete data[key];}}}};
  context.fetch=()=>{throw new Error('Settings must not fetch');};
  const vmContext=vm.createContext(context);
  context.importScripts=(...files)=>{for(const file of files)vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),vmContext,{filename:file});};
  vm.runInContext(fs.readFileSync(path.join(root,'background.js'),'utf8'),vmContext,{filename:'background.js'});
  function send(request,from=sender){return new Promise(resolve=>{const handled=listener(copy(request),from,result=>resolve(copy(result)));if(!handled)resolve({ok:false,error:'unhandled'});});}
  return {data,calls,send};
}
const request=(groups,snapshot,expected=initial(),extra={})=>({type:'SPARK_SETTINGS_COMMIT',groups,snapshot:{...copy(expected),...copy(snapshot)},expected:copy(expected),expectedModern:true,migrateLegacy:false,cleanupLegacy:false,resetStyle:false,...extra});

test('Settings writer accepts only the exact trusted options sender',async()=>{
  const env=setup();const message=request(['theme'],{uiTheme:'dark'});
  for(const from of [{},{id:'other',url:sender.url},{id:sender.id,url:'https://example.com/options.html'},{id:sender.id,url:sender.url+'#fake'},{id:sender.id,url:sender.url+'?fake'},{id:sender.id,url:'chrome-extension://test-extension/popup.html'}])assert.equal((await env.send(message,from)).error,'unhandled');
  assert.equal(env.calls.get,0);assert.equal(env.calls.set.length,0);
  assert.equal((await env.send(message)).ok,true);assert.equal(env.data.uiTheme,'dark');
});
test('preference commits persist only their group and never echo provider values',async()=>{
  const env=setup();const res=await env.send(request(['theme'],{uiTheme:'dark',aiProfiles:[profile('one','do-not-write')]}));
  assert.deepEqual(env.calls.set,[{uiTheme:'dark'}]);assert.deepEqual(env.data.aiProfiles,initial().aiProfiles);
  assert.deepEqual(res,{ok:true,writtenGroups:['theme'],cleanupFailed:false,migrated:false});
  assert.ok(!JSON.stringify(res).includes('synthetic-key'));assert.equal(env.calls.permission.length,0);
});
test('worker lock serializes read/check/write so competing provider saves cannot overwrite',async()=>{
  const entered=deferred(),release=deferred();const env=setup(initial(),{set:async()=>{entered.resolve();await release.promise;}});
  const one=env.send(request(['providers'],{aiProfiles:[profile('one','first')]}));await entered.promise;
  const two=env.send(request(['providers'],{aiProfiles:[profile('one','second')]}));await Promise.resolve();
  assert.equal(env.calls.get,1);release.resolve();assert.equal((await one).ok,true);
  assert.deepEqual(await two,{ok:false,error:'conflict',groups:['providers']});assert.equal(env.calls.set.length,1);assert.equal(env.data.aiProfiles[0].apiKey,'first');
  assert.deepEqual(env.calls.locks,['studymate-settings-write','studymate-settings-write']);
});
test('independent groups can commit sequentially from the same initial baseline',async()=>{
  const env=setup();const result=await Promise.all([env.send(request(['theme'],{uiTheme:'dark'})),env.send(request(['language'],{uiLanguage:'vi'}))]);
  assert.ok(result.every(item=>item.ok));assert.equal(env.data.uiTheme,'dark');assert.equal(env.data.uiLanguage,'vi');
});
test('failed reads and writes never clean legacy keys or leak raw errors',async()=>{
  for(const step of ['get','set']){
    const env=setup({...initial(),apiKey:'legacy-secret'},{[step]:async()=>{throw new Error('raw synthetic-key legacy-secret');}});
    assert.deepEqual(await env.send(request(['providers'],{aiProfiles:[profile('one','new')]})),{ok:false,error:'storage',groups:[]});
    assert.equal(env.calls.remove.length,0);assert.equal(env.data.apiKey,'legacy-secret');assert.equal(env.data.aiProfiles[0].apiKey,'synthetic-key');
  }
});
test('a failed commit releases the worker queue for a retry',async()=>{
  let reject=true;const env=setup(initial(),{set:async()=>{if(reject){reject=false;throw new Error('synthetic rejection');}}});
  const req=request(['theme'],{uiTheme:'dark'});assert.equal((await env.send(req)).ok,false);assert.equal((await env.send(req)).ok,true);assert.equal(env.data.uiTheme,'dark');
});
test('legacy preference save migrates once and removes legacy only after primary persistence',async()=>{
  const legacy={apiKey:'legacy-dummy',model:'legacy-model',useAI:true};
  const baseline={...initial(),aiProfiles:[{...profile('legacy-openai','legacy-dummy'),name:'OpenAI',provider:'openai',endpoint:'https://api.openai.com/v1/chat/completions',model:'legacy-model',responseFormat:'json_schema'}],activeProfileId:'legacy-openai'};
  const entered=deferred(),release=deferred();const env=setup(legacy,{set:async()=>{entered.resolve();await release.promise;}});
  const pending=env.send(request(['theme'],{uiTheme:'dark'},baseline,{migrateLegacy:true,expectedModern:false}));await entered.promise;assert.equal(env.calls.remove.length,0);release.resolve();
  const result=await pending;assert.equal(result.ok,true);assert.equal(result.migrated,true);assert.deepEqual(result.writtenGroups,['theme','providers']);assert.equal(env.data.apiKey,undefined);assert.equal(env.data.aiProfiles[0].apiKey,'legacy-dummy');
});
test('preference-only migration never restores stale profiles after another window migrated',async()=>{
  const baseline={...initial(),aiProfiles:[profile('legacy-openai','stale-key')],activeProfileId:'legacy-openai'};
  const current={...initial(),aiProfiles:[],aiMode:'offline',activeProfileId:''};const env=setup(current);
  const result=await env.send(request(['theme'],{uiTheme:'dark'},baseline,{migrateLegacy:true,expectedModern:false}));
  assert.equal(result.ok,true);assert.equal(result.migrated,false);assert.deepEqual(env.data.aiProfiles,[]);assert.deepEqual(env.calls.set,[{uiTheme:'dark'}]);
});
test('legacy baseline conflict blocks migration and the preference write',async()=>{
  const env=setup({apiKey:'new-legacy-key',model:'new-model',useAI:true});
  const result=await env.send(request(['theme'],{uiTheme:'dark'},initial(),{migrateLegacy:true,expectedModern:false}));
  assert.deepEqual(result,{ok:false,error:'conflict',groups:['providers']});assert.equal(env.calls.set.length,0);assert.equal(env.calls.remove.length,0);
});
test('cleanup failure reports committed primary state without rolling it back',async()=>{
  const env=setup({...initial(),apiKey:'obsolete'},{remove:async()=>{throw new Error('obsolete secret');}});
  const res=await env.send(request(['providers'],{aiProfiles:[profile('one','updated')]}));
  assert.deepEqual(res,{ok:true,writtenGroups:['providers'],cleanupFailed:true,migrated:false});assert.equal(env.data.aiProfiles[0].apiKey,'updated');assert.equal(env.data.apiKey,'obsolete');
});
test('missing Web Locks fails closed without storage reads or writes',async()=>{
  const env=setup(initial(),{noLocks:true});assert.deepEqual(await env.send(request(['theme'],{uiTheme:'dark'})),{ok:false,error:'unavailable',groups:[]});assert.equal(env.calls.get,0);assert.equal(env.calls.set.length,0);
});
test('unknown groups, keys, malformed profile schemas and reset values are rejected',async()=>{
  const env=setup();const base=request(['theme'],{uiTheme:'dark'});
  const bad=[{...base,groups:['unknown']},{...base,groups:[['theme']]},{...base,groups:['theme','theme']},{...base,snapshot:{...base.snapshot,apiKey:'forbidden'}},{...base,expected:{...base.expected,autoNext:'false'}},{...base,unexpected:true},{...base,resetStyle:true},request(['providers'],{aiProfiles:[{...profile(),extra:'forbidden'}]}),request(['providers'],{aiProfiles:[profile(),profile()]}),request(['providers'],{aiMode:'single',activeProfileId:'missing'})];
  for(const message of bad)assert.deepEqual(await env.send(message),{ok:false,error:'invalid',groups:[]});assert.equal(env.calls.get,0);assert.equal(env.calls.set.length,0);
});
test('provider permission is rechecked on exactly the persisted snapshot',async()=>{
  const env=setup(initial(),{permission:false});const res=await env.send(request(['providers'],{aiProfiles:[profile('one','new-key')]}));
  assert.deepEqual(res,{ok:false,error:'invalid',groups:['providers']});assert.deepEqual(env.calls.permission,[{origins:['https://provider.example/*']}]);assert.equal(env.calls.set.length,0);
});
test('Reset writes only default appearance through the same worker lock',async()=>{
  const before={...initial(),uiTheme:'dark',uiBackdropColor:'#abcdef',uiBackdropStrength:20,uiVisualStyle:'classic'};const env=setup(before);
  const expected={...before};delete expected.uiVisualStyle;
  const result=await env.send(request(['theme','wallpaper'],{uiTheme:'system',uiBackdropColor:'#90adce',uiBackdropStrength:65},expected,{resetStyle:true}));
  assert.equal(result.ok,true);assert.deepEqual(env.calls.set,[{uiTheme:'system',uiBackdropColor:'#90adce',uiBackdropStrength:65,uiVisualStyle:'liquid-glass'}]);assert.deepEqual(env.data.aiProfiles,before.aiProfiles);
});

test('Settings and connection messages accept only the actual navigation fragments',async()=>{
  const env=setup(initial(),{permission:false});
  for(const hash of ['', '#appearance', '#wallpaperStudio', '#general', '#providers', '#privacy']){
    const from={...sender,url:sender.url+hash};
    assert.equal((await env.send(request([],{}),from)).ok,true);
    assert.notEqual((await env.send({type:'SPARK_TEST_PROVIDER',profile:profile()},from)).error,'unhandled');
  }
  for(const suffix of ['#unknown','?tab=providers','#providers?other','/providers']){
    const from={...sender,url:sender.url+suffix};
    assert.equal((await env.send(request([],{}),from)).error,'unhandled');
    assert.equal((await env.send({type:'SPARK_TEST_PROVIDER',profile:profile()},from)).error,'unhandled');
  }
});
test('modern versus legacy provider baseline sources cannot be interchanged',async()=>{
  const before=initial(),env=setup(before);
  const result=await env.send(request(['providers'],{},before,{expectedModern:false}));
  assert.deepEqual(result,{ok:false,error:'conflict',groups:['providers']});assert.equal(env.calls.set.length,0);
});
test('cleanup-only retries preserve legacy keys when modern provider state has changed',async()=>{
  const env=setup({...initial(),aiProfiles:[profile('one','newer')],apiKey:'obsolete'});
  const result=await env.send(request(['theme'],{uiTheme:'dark'},initial(),{cleanupLegacy:true}));
  assert.equal(result.ok,true);assert.equal(result.cleanupFailed,true);assert.equal(env.calls.remove.length,0);assert.equal(env.data.uiTheme,'dark');assert.equal(env.data.apiKey,'obsolete');
});

test('malformed storage reads fail closed instead of becoming a writable default snapshot',async()=>{
  for(const getResult of [null,undefined,[],{aiProfiles:null},{aiProfiles:'malformed'}]){
    const env=setup(initial(),{getResult});
    assert.deepEqual(await env.send(request(['theme'],{uiTheme:'dark'})),{ok:false,error:'storage',groups:[]});
    assert.equal(env.calls.set.length,0);assert.equal(env.calls.remove.length,0);
  }
});

test('Reset cannot include unrelated writes or legacy maintenance',async()=>{
  const env=setup();
  for(const extra of [{cleanupLegacy:true},{migrateLegacy:true,expectedModern:false},{groups:['theme','wallpaper','language']}]){
    const base=request(['theme','wallpaper'],{},initial(),{resetStyle:true});
    assert.deepEqual(await env.send({...base,...extra}),{ok:false,error:'invalid',groups:[]});
  }
  assert.equal(env.calls.get,0);assert.equal(env.calls.set.length,0);
});
test('provider writes skip unnecessary legacy removal when no legacy data exists',async()=>{
  const env=setup();assert.equal((await env.send(request(['providers'],{aiProfiles:[profile('one','updated')]}))).ok,true);assert.equal(env.calls.remove.length,0);
});
