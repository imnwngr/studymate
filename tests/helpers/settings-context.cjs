'use strict';
// Model only the Settings lifecycle used by this suite: independent VM globals,
// cloned API values, FIFO origin-scoped locks and explicit operation gates. This
// is not a native Web Locks/service-worker lifetime or full DOM implementation.
// ColorStudio is a callback adapter here; its actual input/caret behavior belongs
// to its own DOM tests. No network call is allowed from the real worker.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const clone=value=>structuredClone(value);
function deferred(){let resolve,reject;const promise=new Promise((done,fail)=>{resolve=done;reject=fail;});return {promise,resolve,reject};}
function profile(id='p1',overrides={}){return {id,name:`Profile ${id}`,provider:'openai',endpoint:'https://api.openai.com/v1/chat/completions',model:'dummy-model',apiKey:`dummy-${id}`,responseFormat:'json_schema',enabled:true,...overrides};}
function initialSettings(){return {aiProfiles:[profile()],aiMode:'single',activeProfileId:'p1',uiLanguage:'en',uiTheme:'dark',uiBackdropColor:'#90adce',uiBackdropStrength:65,autoNext:false,uiVisualStyle:'liquid-glass'};}
function sharedSettings(initial=initialSettings()){
  const data=clone(initial),contexts=[],operations=[],events=[],gates=[],queues=new Map(),lockLog=[];
  let operationId=0;
  const observers=[],grantedOrigins=new Set();
  function observed(type,who,predicate=()=>true){
    const previous=operations.find(o=>o.type===type&&o.owner===who&&predicate(o.payload,o));
    if(previous)return Promise.resolve(clone(previous));
    const next=deferred();observers.push({type,who,predicate,next});return next.promise;
  }
  function record(type,owner,payload){
    const operation={id:++operationId,type,owner:owner.name,payload:clone(payload)};operations.push(operation);
    for(let i=observers.length-1;i>=0;i--){const o=observers[i];if(o.type===type&&o.who===owner.name&&o.predicate(payload,operation)){observers.splice(i,1);o.next.resolve(clone(operation));}}
    return operation;
  }
  function hold(type,who,predicate=()=>true){const entered=deferred(),release=deferred();const gate={type,who,predicate,entered,release};gates.push(gate);return {entered:entered.promise,resolve:release.resolve,reject:release.reject};}
  async function waitAt(type,owner,payload){
    const operation=record(type,owner,payload);
    const index=gates.findIndex(g=>g.type===type&&g.who===owner.name&&g.predicate(payload));
    if(index>=0){const gate=gates.splice(index,1)[0];gate.entered.resolve(clone(operation));await gate.release.promise;}
  }
  function notify(changes){if(!Object.keys(changes).length)return;for(const owner of contexts)events.push({owner,changes:clone(changes)});}
  function changesFor(patch){const changes={};for(const [key,value]of Object.entries(patch)){if(JSON.stringify(data[key])!==JSON.stringify(value))changes[key]={oldValue:clone(data[key]),newValue:clone(value)};}return changes;}
  const storage=owner=>({
    async get(keys){const result=Object.fromEntries(keys.filter(key=>Object.hasOwn(data,key)).map(key=>[key,clone(data[key])]));await waitAt('get',owner,keys);return result;},
    async set(patch){const captured=clone(patch);await waitAt('set',owner,captured);const changes=changesFor(captured);Object.assign(data,captured);notify(changes);},
    async remove(keys){const captured=Array.from(keys);await waitAt('remove',owner,captured);const changes={};for(const key of captured){if(Object.hasOwn(data,key)){changes[key]={oldValue:clone(data[key])};delete data[key];}}notify(changes);},
    async setAccessLevel(options){await waitAt('access',owner,options);}
  });
  function drain(name){
    const queue=queues.get(name);if(!queue||queue.running)return;
    while(queue.items.length&&queue.items[0].owner.closed){const item=queue.items.shift();item.reject(Error('Synthetic window closed'));}
    const item=queue.items.shift();if(!item)return;
    queue.running=item;lockLog.push({action:'acquired',owner:item.owner.name,name});
    Promise.resolve().then(()=>item.callback({name,mode:'exclusive'})).then(item.resolve,item.reject).finally(()=>{queue.running=null;lockLog.push({action:'released',owner:item.owner.name,name});drain(name);});
  }
  function requestLock(owner,name,options,callback){
    if(typeof options==='function')callback=options;
    if(owner.closed)return Promise.reject(Error('Synthetic window closed'));
    if(!queues.has(name))queues.set(name,{running:null,items:[]});
    return new Promise((resolve,reject)=>{queues.get(name).items.push({owner,callback,resolve,reject});record('lock-request',owner,{name});lockLog.push({action:'requested',owner:owner.name,name});drain(name);});
  }
  async function flushEvents({reverse=false}={}){
    // Only the test flush awaits listeners; storage.set never waits for them.
    const pending=events.splice(0);if(reverse)pending.reverse();
    for(const event of pending)if(!event.owner.closed)await Promise.all(event.owner.listeners.map(listener=>listener(clone(event.changes),'local')));
  }
  function close(owner){owner.closed=true;for(const name of queues.keys())drain(name);}
  // Writes records API dispatch attempts, including operations later rejected.
  function writes(name){return operations.filter(o=>o.type==='set'&&(!name||o.owner===name));}
  async function holdLock(name='studymate-settings-write'){
    const owner={name:'external-lock',closed:false},entered=deferred(),released=deferred();
    const complete=requestLock(owner,name,()=>{entered.resolve();return released.promise;});await entered.promise;
    return {release:released.resolve,complete};
  }
  return {data,operations,events,lockLog,contexts,grantedOrigins,hold,observed,flushEvents,writes,storage,requestLock,close,holdLock,notify,operationsPoint:waitAt};
}
// The worker is a third, independent VM. Its real background message route and
// importScripts dependencies run unchanged; network calls are forbidden. The
// Settings caller may close without cancelling already accepted worker storage.
function backgroundWorker(server,{locks=true,sourceRoot=process.env.STUDYMATE_WORKER_ROOT||process.env.STUDYMATE_TEST_ROOT||path.resolve(__dirname,'../..')}={}){
  const owner={name:'worker',closed:false,listeners:[]},listeners=[];server.contexts.push(owner);
  const id='synthetic-studymate',getURL=file=>`chrome-extension://${id}/${file}`;
  const chrome={storage:{local:server.storage(owner),onChanged:{addListener:fn=>owner.listeners.push(fn)}},
    permissions:{contains:async options=>{await server.operationsPoint('permission-check',owner,options);return options.origins.every(origin=>server.grantedOrigins.has(origin));}},runtime:{id,getURL,onMessage:{addListener:fn=>listeners.push(fn)}}};
  const context=vm.createContext({URL,AbortController,DOMException,crypto:webcrypto,chrome,
    setTimeout,clearTimeout,navigator:locks?{locks:{request:(...args)=>server.requestLock(owner,...args)}}:{},
    fetch(){throw Error('Real requests are forbidden in Settings regression tests.');}});
  context.self=context;
  context.importScripts=(...files)=>{for(const file of files)vm.runInContext(fs.readFileSync(path.join(sourceRoot,file),'utf8'),context,{filename:file});};
  vm.runInContext(fs.readFileSync(path.join(sourceRoot,'background.js'),'utf8'),context,{filename:'background.js'});
  server.commit=message=>new Promise((resolve,reject)=>{
    let handled=false;
    try{for(const listener of listeners){const result=listener(clone(message),{id,url:getURL('options.html')},value=>resolve(clone(value)));if(result===true)handled=true;}
      if(!handled)reject(Error('Background did not accept Settings commit.'));
    }catch(error){reject(error);}
  });
  return {context,owner};
}
function settingsWindow(server,name,{locks=true,confirm=()=>true,sourceRoot=process.env.STUDYMATE_TEST_ROOT||path.resolve(__dirname,'../..'),visualStyle=true}={}){
  const nodes=new Map(),cache=new Map(),documentEvents=new Map(),windowEvents=new Map(),owner={name,closed:false,listeners:[]};server.contexts.push(owner);
  const radiosByName={};let colorNotify;
  // Stable synthetic IDs without altering the actual provider creation code.
  const clockValue=1700000000000+server.contexts.indexOf(owner);
  let randomSeed=server.contexts.indexOf(owner)+1;
  const stableMath=Object.create(Math);stableMath.random=()=>((randomSeed=randomSeed*16807%2147483647)/2147483647);
  class StableDate extends Date{static now(){return clockValue;}}
  function node(id=''){
    if(id&&nodes.has(id))return nodes.get(id);
    const classes=new Set();let checked=false;
    const e={id,value:'',hidden:false,disabled:false,textContent:'',type:'password',dataset:{},children:[],listeners:new Map(),name:'',inert:false,
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},
      addEventListener:(event,listener)=>{const list=e.listeners.get(event)||[];list.push(listener);e.listeners.set(event,list);},
      setAttribute:(key,value)=>{e[key]=value;},getAttribute:key=>e[key],append:(...children)=>e.children.push(...children),replaceChildren:(...children)=>{e.children=children;},
      scrollIntoView(){},focus(){document.activeElement=e;},
      get checked(){return checked;},set checked(value){checked=!!value;if(checked&&e.name)for(const other of radiosByName[e.name]||[])if(other!==e)other.checked=false;}
    };
    if(id)nodes.set(id,e);return e;
  }
  for(const [group,values]of Object.entries({aiMode:['offline','single','compare'],uiVisualStyle:['liquid-glass','editorial-studio','signal-instrument','paper-atelier']})){
    radiosByName[group]=values.map(value=>{const e=node();e.value=value;e.name=group;return e;});radiosByName[group][0].checked=true;
  }
  const root={dataset:{settingsState:'initializing'},style:{values:{},setProperty(key,value){this.values[key]=value;}},setAttribute(){}};
  const document={documentElement:root,activeElement:null,getElementById:node,createElement:()=>node(),
    addEventListener:(name,fn)=>{const list=documentEvents.get(name)||[];list.push(fn);documentEvents.set(name,list);},dispatchEvent:()=>{},
    querySelectorAll(query){for(const [name,radios]of Object.entries(radiosByName))if(query.includes(name))return radios;return [];},
    querySelector(query){for(const [name,radios]of Object.entries(radiosByName))if(query.includes(name))return query.includes(':checked')?radios.find(r=>r.checked):radios.find(r=>query.includes(`value="${r.value}"`));return null;}
  };
  const chrome={storage:{local:server.storage(owner),onChanged:{addListener:fn=>owner.listeners.push(fn)}},permissions:{request:async options=>{await server.operationsPoint('permission',owner,options);if(permissionResult)for(const origin of options.origins)server.grantedOrigins.add(origin);return permissionResult;}},runtime:{getManifest:()=>({version:require('../../manifest.json').version}),sendMessage:async msg=>{const captured=clone(msg);await server.operationsPoint('message',owner,captured);return captured.type==='SPARK_SETTINGS_COMMIT'?server.commit(captured):clone(messageResult);}}};
  let permissionResult=true,messageResult={ok:true};
  const context=vm.createContext({Date:StableDate,Math:stableMath,URL,Event:class{constructor(type){this.type=type;}},crypto:webcrypto,confirm:()=>confirm(),document,window:{matchMedia:()=>({matches:true}),addEventListener:(event,listener)=>{const list=windowEvents.get(event)||[];list.push(listener);windowEvents.set(event,list);}},
    localStorage:{getItem:key=>cache.get(key),setItem:(key,value)=>cache.set(key,value)},chrome,navigator:locks?{locks:{request:(...args)=>server.requestLock(owner,...args)}}:{},
    SparkColorStudio:{mount:notify=>{colorNotify=notify;return {set(color,strength,emit){context.SparkAppearance.apply(color,strength);if(emit)notify({color,strength});}};}}
  });
  if(visualStyle)vm.runInContext(fs.readFileSync(path.join(process.env.STUDYMATE_STYLE_ROOT||sourceRoot,'visual-style.js'),'utf8'),context);
  else context.SparkVisualStyle={markThemePreview(){},clearResetFailure(){},reset:async()=>({ok:true,kind:'reset'})};
  for(const file of ['providers.js','i18n.js','appearance.js'])vm.runInContext(fs.readFileSync(path.join(sourceRoot,file),'utf8'),context);
  const optionsSource=fs.readFileSync(path.join(sourceRoot,'options.js'),'utf8');
  vm.runInContext(optionsSource.replace('initialize().catch','globalThis.ready=initialize().catch'),context);
  for(const fn of documentEvents.get('DOMContentLoaded')||[])fn();
  function dispatch(e,event){return Promise.all((e.listeners.get(event)||[]).map(fn=>fn({target:e})));}
  return {name,nodes,context,root,cache,owner,
    ready:()=>Promise.all([context.ready,context.SparkVisualStyle.ready]),
    state:()=>JSON.parse(vm.runInContext('JSON.stringify(state)',context)),
    node,
    change(id,value,event='input'){const e=node(id);if(typeof value==='boolean')e.checked=value;else e.value=value;return dispatch(e,event);},
    click:id=>dispatch(node(id),'click'),
    mode(value){const e=radiosByName.aiMode.find(r=>r.value===value);e.checked=true;return dispatch(e,'change');},
    style(value){const e=radiosByName.uiVisualStyle.find(r=>r.value===value);e.checked=true;return dispatch(e,'change');},
    color:(color,strength)=>{context.SparkAppearance.apply(color,strength);return colorNotify({color,strength});},
    selectProfile(id){const profiles=JSON.parse(vm.runInContext('JSON.stringify(state.profiles)',context)),index=profiles.findIndex(p=>p.id===id);if(index<0)throw Error('Missing profile');return dispatch(node('profilesList').children[index],'click');},
    // Keep late API completions deliverable so real pagehide guards, not the
    // mock cancelling promises, prevent late dispatch. A closed caller response
    // is a harness observation only, not a native browser delivery guarantee.
    close:()=>{for(const listener of windowEvents.get('pagehide')||[])listener({type:'pagehide'});server.close(owner);},
    permissionResult:value=>{permissionResult=value;},messageResult:value=>{messageResult=value;},
    dirty:()=>vm.runInContext('state.dirty',context),
    translate:(key,args)=>context.SparkI18n.t(key,args),
    status:()=>node('message').textContent,
    connection:()=>node('connectionStatus').textContent
  };
}
module.exports={clone,deferred,profile,initialSettings,sharedSettings,backgroundWorker,settingsWindow};
