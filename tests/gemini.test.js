'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../providers.js');const P=globalThis.SparkProviders;
test('Gemini default, custom model and local configuration round-trip',()=>{let p=P.newProfile('gemini','g');p.apiKey='secret';assert.equal(p.model,'gemini-helium');p.model='gemini-3.8-flash';let saved=JSON.parse(JSON.stringify({aiProfiles:[p],aiMode:'single',activeProfileId:'g'}));assert.deepEqual(P.normalizeSettings(saved).profiles[0],p)});
async function run(status,body,throws){let listener,request;const context={importScripts:()=>{},SparkProviders:P,SparkSolver:{},AbortController,setTimeout,clearTimeout,URL,TypeError,fetch:async(url,opts)=>{request={url,opts};if(throws)throw throws;return {ok:status===200,status,json:async()=>body}},chrome:{permissions:{contains:async()=>true},runtime:{id:'id',getURL:x=>'chrome-extension://id/'+x,onMessage:{addListener:f=>listener=f}}}};vm.runInNewContext(fs.readFileSync(require.resolve('../background.js'),'utf8').replace("importScripts('solver.js', 'providers.js');",''),context);let profile=P.newProfile('gemini','g');profile.apiKey='secret';let result=await new Promise(resolve=>listener({type:'SPARK_TEST_PROVIDER',profile},{id:'id',url:'chrome-extension://id/options.html'},resolve));return {result,request};}
test('mock Gemini connection sends expected endpoint and bearer key',async()=>{let {result,request}=await run(200,{choices:[{message:{content:'{"answers":[{"id":"test","answer":"hello"}]}'}}]});assert.equal(result.ok,true);assert.match(request.url,/generativelanguage.googleapis.com/);assert.equal(request.opts.headers.Authorization,'Bearer secret');assert.equal(JSON.parse(request.opts.body).model,'gemini-helium')});
for(const status of [400,401,403,404,429])test('safe error '+status,async()=>{let {result}=await run(status,{error:{message:'secret',code:'secret'}});assert.equal(result.ok,false);assert.match(result.error,new RegExp(String(status)));assert.doesNotMatch(result.error,/secret/)});
test('empty reply fails',async()=>{let {result}=await run(200,{choices:[]});assert.equal(result.ok,false)});
test('timeout fails clearly',async()=>{let error=new Error('secret');error.name='AbortError';let {result}=await run(0,{},error);assert.match(result.error,/thời gian/);assert.doesNotMatch(result.error,/secret/)});

test('Helium is accepted for an explicitly configured Gemini video profile',()=>{
  const p=P.newProfile('gemini','video');p.apiKey='dummy';
  assert.equal(P.resolveWritingProfile({aiProfiles:[p],activeProfileId:p.id},{video:true}).model,'gemini-helium');
  assert.throws(()=>P.resolveWritingProfile({aiProfiles:[{...p,model:'gemini-helium-unknown'}]},{video:true}));
});
