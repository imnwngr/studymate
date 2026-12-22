'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const exporter=require('../inspector-export.js');
const data=()=>({tool:'Spark Exercise Inspector',version:'3.4.0',captures:[{frames:[]}],recordings:[]});
function directory(permission='granted') {
  const files=new Map();
  return {kind:'directory',name:'exports',files,
    async queryPermission(){return permission;},async requestPermission(){return permission;},
    async getFileHandle(name,opts={}) {
      if(files.has(name))return files.get(name);
      if(!opts.create)throw Object.assign(Error('not found'),{name:'NotFoundError'});
      const f={name,async createWritable(){return {async write(text){f.contents=text;},async close(){},async abort(){}};}};
      files.set(name,f);return f;
    }};
}
test('serialization preserves complete JSON structure',()=>{
  const blob=exporter.serialize(data());assert.deepEqual(JSON.parse(blob),data());assert.ok(blob.endsWith('\n'));
});
test('stable timestamped filenames and unique collision suffixes prevent overwrite',async()=>{
  assert.equal(exporter.filename(new Date('2026-10-16T10:20:30.000Z'),'uuid-1'),
    'spark-inspector-20261016T102030-000Z-uuid-1.json');
  const dir=directory();globalThis.showDirectoryPicker=()=>Promise.resolve(dir);
  try {
    await exporter.chooseDirectory();
    const one=await exporter.writeJSON(await exporter.prepareDestination(),data());
    const original=dir.files.get(one.name).contents;
    const two=await exporter.writeJSON(await exporter.prepareDestination(),data());
    assert.notEqual(one.name,two.name);assert.equal(dir.files.get(one.name).contents,original);
    assert.equal(JSON.parse(original).version,'3.4.0');
  } finally {delete globalThis.showDirectoryPicker;}
});
test('directory picker rejects selecting a wrong folder',async()=>{
  globalThis.showDirectoryPicker=()=>Promise.resolve({kind:'directory',name:'Downloads'});
  try {await assert.rejects(exporter.chooseDirectory(),/exports folder/);}
  finally {delete globalThis.showDirectoryPicker;}
});
test('permission failure does not switch to a browser download',async()=>{
  const denied=directory('denied');globalThis.showDirectoryPicker=()=>Promise.resolve(denied);
  try {await exporter.chooseDirectory();await assert.rejects(exporter.prepareDestination(),/permission/);assert.equal(denied.files.size,0);}
  finally {delete globalThis.showDirectoryPicker;}
});
test('Save As fallback is offered on fresh context without a selected directory',async()=>{
  // A fresh copy of the module keeps its own unselected folder state.
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  const script=fs.readFileSync(path.join(__dirname,'../inspector-export.js'),'utf8');
  let saved='';const handle={name:'chosen.json',async createWritable(){return {async write(text){saved=text;},async close(){},async abort(){}};}};
  const context={globalThis:null,showSaveFilePicker:()=>Promise.resolve(handle),indexedDB:null,Date,JSON,Promise,Error,URL,Blob,setTimeout};
  context.globalThis=context;
  vm.runInNewContext(script,context);
  const destination=await context.SparkInspectorExport.prepareDestination();
  assert.equal(destination.kind,'save-as');
  const result=await context.SparkInspectorExport.writeJSON(destination,data());
  assert.equal(result.name,'chosen.json');assert.equal(JSON.parse(saved).tool,'Spark Exercise Inspector');
});
test('permission checks retain click timing and recheck access before writing',async()=>{
  const dir=directory();const checks=[];
  dir.queryPermission=async({mode})=>{checks.push(`query:${mode}`);return 'granted';};
  dir.requestPermission=async()=>assert.fail('already granted permission must not prompt');
  globalThis.showDirectoryPicker=()=>Promise.resolve(dir);
  try {
    await exporter.chooseDirectory();
    const pending=exporter.prepareDestination();
    assert.deepEqual(checks,['query:readwrite']);
    const destination=await pending;
    assert.equal(destination.handle,dir);
    await exporter.writeJSON(destination,data());
    assert.deepEqual(checks,['query:readwrite','query:readwrite']);
    assert.equal(dir.files.size,1);
  } finally {delete globalThis.showDirectoryPicker;}
});
test('newly granted access must still be valid when the export is written',async()=>{
  const dir=directory();const checks=[];let permission='prompt';
  dir.queryPermission=async({mode})=>{checks.push(`query:${mode}`);return permission;};
  dir.requestPermission=async({mode})=>{
    checks.push(`request:${mode}`);
    if(permission==='prompt')permission='granted';
    return permission;
  };
  globalThis.showDirectoryPicker=()=>Promise.resolve(dir);
  try {
    await exporter.chooseDirectory();
    const destination=await exporter.prepareDestination();
    assert.deepEqual(checks,['query:readwrite','request:readwrite']);
    permission='denied';
    await assert.rejects(exporter.writeJSON(destination,data()),/permission was not granted/);
    assert.deepEqual(checks,['query:readwrite','request:readwrite','query:readwrite','request:readwrite']);
    assert.equal(dir.files.size,0);
  } finally {delete globalThis.showDirectoryPicker;}
});
test('prepared destination stays on the checked handle when another folder is selected',async()=>{
  const first=directory();const second=directory();let releasePermission;
  first.queryPermission=()=>new Promise(resolve=>{releasePermission=resolve;});
  globalThis.showDirectoryPicker=()=>Promise.resolve(first);
  try {
    await exporter.chooseDirectory();
    const pending=exporter.prepareDestination();
    globalThis.showDirectoryPicker=()=>Promise.resolve(second);
    await exporter.chooseDirectory();
    releasePermission('granted');
    assert.equal((await pending).handle,first);
    assert.equal((await exporter.prepareDestination()).handle,second);
  } finally {delete globalThis.showDirectoryPicker;}
});

function controlledStorage() {
  const transactions = [];
  const waiting = [];
  const indexedDB = {open() {
    const open = {};
    queueMicrotask(() => {
      const database = {closed:false, close(){this.closed=true;}, transaction(_store, mode) {
        const request = {};
        const transaction = {objectStore:()=>({get:()=>request,put:value=>{entry.value=value;return request;}})};
        const entry = {mode, database, transaction, request,
          succeed(value){request.result=value;request.onsuccess?.();},
          complete(value){this.succeed(value);transaction.oncomplete?.();},
          fail(message){request.error=Error(message);request.onerror?.();},
          abort(message){transaction.error=message?Error(message):null;transaction.onabort?.();}};
        const waiter = waiting.shift();
        if (waiter) waiter(entry); else transactions.push(entry);
        return transaction;
      }};
      open.result=database;open.onsuccess();
    });
    return open;
  }};
  return {indexedDB,nextTransaction(){return transactions.length?Promise.resolve(transactions.shift()):new Promise(resolve=>waiting.push(resolve));}};
}
function freshExporter(extra = {}) {
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  const context=vm.createContext({Date,JSON,Promise,Error,URL,Blob,setTimeout,console,...extra});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../inspector-export.js'),'utf8'),context);
  return {api:context.SparkInspectorExport,context};
}

for (const settle of ['complete', 'fail']) {
  test(`late initialization ${settle} cannot replace an explicit directory or its persistence warning`,async()=>{
    const storage=controlledStorage();
    const old=directory(),chosen=directory();
    const {api}=freshExporter({indexedDB:storage.indexedDB,showDirectoryPicker:()=>Promise.resolve(chosen)});
    const read=await storage.nextTransaction();
    const selection=api.chooseDirectory();
    const write=await storage.nextTransaction();
    write.fail('write failed');
    const result=await selection;
    assert.match(result.storageWarning,/write failed/);
    if(settle==='complete')read.complete(old);else read.fail('read failed');
    await api.initialized;
    assert.equal((await api.prepareDestination()).handle,chosen);
    assert.equal(api.getStorageWarning(),result.storageWarning);
  });
}

test('directory selection invokes its picker directly and survives initialization while persistence is pending',async()=>{
  const storage=controlledStorage();const chosen=directory();let pickerCalled=false;
  const {api}=freshExporter({indexedDB:storage.indexedDB,showDirectoryPicker:()=>{pickerCalled=true;return Promise.resolve(chosen);}});
  const read=await storage.nextTransaction();
  const selection=api.chooseDirectory();
  assert.equal(pickerCalled,true);
  const write=await storage.nextTransaction();
  read.complete(directory());await api.initialized;
  assert.equal((await api.prepareDestination()).handle,chosen);
  write.complete();await selection;
});

test('failed initialization is recoverable by a later successful selection',async()=>{
  const storage=controlledStorage();const chosen=directory();
  const {api}=freshExporter({indexedDB:storage.indexedDB,showDirectoryPicker:()=>Promise.resolve(chosen)});
  const read=await storage.nextTransaction();read.fail('read unavailable');await api.initialized;
  assert.equal(api.currentDirectory(),null);assert.equal(api.getStorageWarning(),'read unavailable');
  const selection=api.chooseDirectory();(await storage.nextTransaction()).complete();
  assert.equal((await selection).storageWarning,null);assert.equal(api.getStorageWarning(),null);
  assert.equal((await api.prepareDestination()).handle,chosen);
});

test('sequential selections keep the latest handle and reset an earlier persistence warning',async()=>{
  const storage=controlledStorage();const first=directory(),second=directory();let next=first;
  const {api}=freshExporter({indexedDB:storage.indexedDB,showDirectoryPicker:()=>Promise.resolve(next)});
  (await storage.nextTransaction()).complete();await api.initialized;
  const one=api.chooseDirectory();(await storage.nextTransaction()).fail('quota');await one;
  next=second;
  const two=api.chooseDirectory();const write=await storage.nextTransaction();
  assert.equal(write.value,second);write.complete();
  assert.equal((await two).storageWarning,null);
  assert.equal((await api.prepareDestination()).handle,second);
});

test('cancelled directory selection leaves restored directory unchanged',async()=>{
  const storage=controlledStorage();const restored=directory();
  const cancelled=Object.assign(Error('cancelled'),{name:'AbortError'});
  const {api}=freshExporter({indexedDB:storage.indexedDB,showDirectoryPicker:()=>Promise.reject(cancelled)});
  await assert.rejects(api.chooseDirectory(),{name:'AbortError'});
  (await storage.nextTransaction()).complete(restored);await api.initialized;
  assert.equal((await api.prepareDestination()).handle,restored);
});

test('Save As opens synchronously even while directory restoration is pending, and cancellation is preserved',async()=>{
  const storage=controlledStorage();let called=false;
  const cancelled=Object.assign(Error('cancelled'),{name:'AbortError'});
  const {api}=freshExporter({indexedDB:storage.indexedDB,showSaveFilePicker:()=>{called=true;return Promise.reject(cancelled);}});
  const destination=api.prepareDestination();assert.equal(called,true);
  await assert.rejects(destination,{name:'AbortError'});
  (await storage.nextTransaction()).complete();await api.initialized;
});

test('late initialization does not replace the folder status from the user selection',async()=>{
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  const storage=controlledStorage(),nodes=new Map(),handlers=new Map();
  const node=id=>{
    if(!nodes.has(id))nodes.set(id,{textContent:'',disabled:false,addEventListener(type,fn){handlers.set(id+':'+type,fn);}});
    return nodes.get(id);
  };
  const {api,context}=freshExporter({indexedDB:storage.indexedDB,showDirectoryPicker:()=>Promise.resolve(directory()),
    location:{search:'?tabId=42'},URLSearchParams,document:{getElementById:node},
    chrome:{tabs:{get:async()=>({id:42,url:'https://example.test/fixture'})},webNavigation:{}}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../inspector.js'),'utf8'),context);
  await vm.runInContext('connected',context);
  const read=await storage.nextTransaction();
  const selection=handlers.get('selectExports:click')();
  (await storage.nextTransaction()).complete();await selection;
  const selectedStatus=node('folderStatus').textContent;
  assert.match(selectedStatus,/Selected folder: exports/);
  read.complete(directory());await api.initialized;
  assert.equal(node('folderStatus').textContent,selectedStatus);
});

test('directory selection waits for transaction completion before reporting persistence success',async()=>{
  const storage=controlledStorage();const {api}=freshExporter({indexedDB:storage.indexedDB,showDirectoryPicker:()=>Promise.resolve(directory())});
  (await storage.nextTransaction()).complete();await api.initialized;
  let settled=false;
  const selection=api.chooseDirectory().then(result=>{settled=true;return result;});
  const write=await storage.nextTransaction();
  write.succeed();
  // Drain settled promises while the controlled transaction remains incomplete.
  await new Promise(setImmediate);
  assert.equal(settled,false);
  assert.equal(write.database.closed,false);
  write.transaction.oncomplete();
  assert.equal((await selection).storageWarning,null);
  assert.equal(write.database.closed,true);
});

for (const message of ['commit aborted', null]) {
  test(`transaction abort after request success is reported (${message||'no transaction error'})`,async()=>{
    const storage=controlledStorage();const chosen=directory();
    const {api}=freshExporter({indexedDB:storage.indexedDB,showDirectoryPicker:()=>Promise.resolve(chosen)});
    (await storage.nextTransaction()).complete();await api.initialized;
    const selection=api.chooseDirectory();
    const write=await storage.nextTransaction();
    write.succeed();write.abort(message);
    const result=await selection;
    assert.match(result.storageWarning,/Folder selected for this tab, but could not persist it:/);
    assert.match(result.storageWarning,message?/commit aborted/:/transaction aborted/);
    assert.equal(api.getStorageWarning(),result.storageWarning);
    assert.equal((await api.prepareDestination()).handle,chosen);
    assert.equal(write.database.closed,true);
  });
}
