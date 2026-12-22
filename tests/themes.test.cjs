'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('visual-style.js','utf8');
function setup(stored={},persist=async()=>{}){
 const events={},radios=['liquid-glass','editorial-studio','signal-instrument','paper-atelier'].map(value=>({value,checked:false,addEventListener:(name,f)=>events[value]=f}));
 const listeners=[],cache=new Map(),status={textContent:''},root={dataset:{}};
 const data={autoNext:false,aiMode:'compare',aiProfiles:[{name:'untouched'}],...stored};const patches=[];
 const ctx=vm.createContext({document:{documentElement:root,querySelectorAll:()=>radios,getElementById:()=>status,addEventListener:(name,f)=>events[name]=f},localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)},chrome:{storage:{local:{get:async keys=>Object.fromEntries(keys.map(k=>[k,data[k]])),set:async patch=>{patches.push(patch);await persist(patch);Object.assign(data,patch);}},onChanged:{addListener:f=>listeners.push(f)}}},SparkI18n:{t:k=>k}});
 vm.runInContext(source,ctx);return {api:ctx.SparkVisualStyle,reset:()=>ctx.SparkVisualStyle.reset(patch=>ctx.chrome.storage.local.set(patch)),commit:patch=>ctx.chrome.storage.local.set(patch),root,radios,data,events,patches,listeners,status,emit:async(changes,area)=>{if(area==='local')for(const [key,change] of Object.entries(changes))data[key]=change.newValue;await listeners[0](changes,area);}};
}
test('four stable style IDs normalize invalid and legacy values',async()=>{const s=setup({uiVisualStyle:'glass'});await s.api.ready;assert.equal(s.root.dataset.visualStyle,'liquid-glass');assert.equal(s.api.STYLES.length,4);for(const id of s.api.STYLES)assert.equal(s.api.normalize(id),id);});
test('stored style restores and synchronizes the static chooser',async()=>{const s=setup({uiVisualStyle:'paper-atelier'});await s.events.DOMContentLoaded();assert.equal(s.radios.find(r=>r.checked).value,'paper-atelier');});
test('rapid selections persist in order and preserve unrelated settings',async()=>{const s=setup();await s.api.ready;await Promise.all([s.api.save('editorial-studio'),s.api.save('signal-instrument'),s.api.save('paper-atelier')]);assert.equal(s.data.uiVisualStyle,'paper-atelier');assert.equal(s.data.aiMode,'compare');assert.equal(s.data.autoNext,false);assert.deepEqual(Object.keys(s.patches[0]),['uiVisualStyle']);});
test('reset only writes appearance keys',async()=>{const s=setup({uiVisualStyle:'signal-instrument',uiTheme:'dark'});await s.api.ready;await s.reset();assert.equal(s.data.uiTheme,'system');assert.equal(s.data.aiProfiles[0].name,'untouched');assert.equal(s.data.autoNext,false);assert.deepEqual(Object.keys(s.patches[0]).sort(),['uiBackdropColor','uiBackdropStrength','uiTheme','uiVisualStyle']);});
test('cross-window storage changes apply without touching Solve DOM',async()=>{const s=setup();await s.api.ready;await s.emit({uiVisualStyle:{newValue:'editorial-studio'}},'local');assert.equal(s.root.dataset.visualStyle,'editorial-studio');await s.emit({uiVisualStyle:{newValue:'invalid'}},'local');assert.equal(s.root.dataset.visualStyle,'liquid-glass');});
test('both entry points load presentation CSS and bootstrap without inline execution',()=>{for(const file of ['popup.html','options.html']){const html=fs.readFileSync(file,'utf8');assert.match(html,/href="themes.css"/);assert.match(html,/src="visual-style.js"/);assert.doesNotMatch(html,/<script(?![^>]*src=)[^>]*>\s*\S/);assert.doesNotMatch(html,/\son(?:click|change|input)=/);}});
test('styles include structural variants, accessibility fallbacks and fluid shell',()=>{const css=fs.readFileSync('themes.css','utf8');for(const id of setup().api.STYLES)assert.ok(css.includes(`data-visual-style="${id}"`));for(const rule of ['prefers-reduced-motion','prefers-reduced-transparency','forced-colors','prefers-color-scheme:dark',':focus-visible','max-width:100%'])assert.ok(css.includes(rule));assert.match(css,/html\.popup-document \{width:400px;min-width:0/);});
test('theme selection never observes or replaces the application subtree',()=>{assert.doesNotMatch(source,/MutationObserver|innerHTML|replaceChildren|tabs\.|scripting\.|sendMessage/);});
test('cached mode resolves against authoritative appearance storage',async()=>{const s=setup({uiTheme:'dark'});await s.api.ready;assert.equal(s.root.dataset.theme,'dark');});
test('language refresh cannot replace a live Solve status message',()=>{const popup=fs.readFileSync('popup.html','utf8');assert.match(popup,/class="status-message">/);assert.doesNotMatch(popup,/class="status-message" data-i18n=/);});
test('new style labels exist in every supported locale',()=>{const i18n=fs.readFileSync('i18n.js','utf8');const ctx=vm.createContext({document:{documentElement:{dataset:{}},querySelectorAll:()=>[]}});vm.runInContext(i18n,ctx);for(const locale of ctx.SparkI18n.languages){ctx.SparkI18n.setLanguage(locale);for(const key of ['visualStyle','styleHelp','styleGlassDescription','styleEditorialDescription','styleSignalDescription','stylePaperDescription','resetAppearance','styleSaveFailed'])assert.notEqual(ctx.SparkI18n.t(key),key);}});

test('failed appearance writes report failure and do not poison later selections',async()=>{
 let attempt=0;
 const s=setup({},async()=>{if(attempt++===0)throw Error('synthetic storage failure');});
 await s.api.ready;
 await s.api.save('editorial-studio');
 assert.equal(s.status.textContent,'styleSaveFailed');
 await s.api.save('signal-instrument');
 assert.equal(s.status.textContent,'styleSaved');
 assert.equal(s.data.uiVisualStyle,'signal-instrument');
 await s.emit({uiVisualStyle:{newValue:'paper-atelier'}},'local');
 assert.equal(s.root.dataset.visualStyle,'paper-atelier');
});
test('pending selections ignore stale storage events until the ordered queue finishes',async()=>{
 const releases=[];
 const s=setup({},()=>new Promise(resolve=>releases.push(resolve)));
 await s.api.ready;
 const first=s.api.save('editorial-studio'),last=s.api.save('paper-atelier');
 assert.equal(s.root.dataset.visualStyle,'paper-atelier');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(s.patches.length,1);
 await s.emit({uiVisualStyle:{newValue:'editorial-studio'}},'local');
 assert.equal(s.root.dataset.visualStyle,'paper-atelier');
 releases.shift()();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(s.patches.length,2);
 await s.emit({uiVisualStyle:{newValue:'signal-instrument'}},'local');
 assert.equal(s.root.dataset.visualStyle,'paper-atelier');
 releases.shift()();
 await Promise.all([first,last]);
 assert.equal(s.data.uiVisualStyle,'paper-atelier');
 await s.emit({uiVisualStyle:{newValue:'signal-instrument'}},'sync');
 assert.equal(s.root.dataset.visualStyle,'paper-atelier');
 await s.emit({uiVisualStyle:{newValue:'signal-instrument'}},'local');
 assert.equal(s.root.dataset.visualStyle,'signal-instrument');
});
test('reset shares the ordered write queue without touching non-appearance keys',async()=>{
 const s=setup({uiTheme:'dark'});
 await s.api.ready;
 await Promise.all([s.api.save('editorial-studio'),s.reset(),s.api.save('paper-atelier')]);
 assert.deepEqual(s.patches.map(p=>p.uiVisualStyle),['editorial-studio','liquid-glass','paper-atelier']);
 assert.equal(s.data.uiVisualStyle,'paper-atelier');
 assert.equal(s.data.uiTheme,'system');
 assert.equal(s.data.uiBackdropColor,'#90adce');
 assert.equal(s.data.uiBackdropStrength,65);
 assert.equal(s.data.aiProfiles[0].name,'untouched');
 assert.equal(s.data.autoNext,false);
});
