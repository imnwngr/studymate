'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function element(){
  const attributes=new Map(),classes=new Set(),listeners=new Map();
  return {
    attributes,classes,listeners,style:{setProperty(key,value){this[key]=value;}},dataset:{},children:[],value:'',textContent:'',clientWidth:160,
    classList:{toggle(name,active){if(active)classes.add(name);else classes.delete(name);}},
    setAttribute:(key,value)=>attributes.set(key,value),getAttribute:key=>attributes.get(key),removeAttribute:key=>attributes.delete(key),
    append(child){this.children.push(child);},addEventListener:(event,callback)=>listeners.set(event,callback),
    dispatch(event,details={}){listeners.get(event)?.(details);},
    getBoundingClientRect:()=>({left:0,top:0,width:160,height:160}),
    setPointerCapture(id){this.pointerId=id;}
  };
}
function setup(){
  const ids=['colorPresets','colorHex','nativeColor','colorWheel','wheelKnob','wallStrength','colorSample','selectedColorName','wheelCenter','strengthValue','resetColor'];
  const controls=Object.fromEntries(ids.map(id=>[id,element()])),events=new Map(),changes=[];
  const document={documentElement:element(),getElementById:id=>controls[id],createElement:element,addEventListener:(event,callback)=>events.set(event,callback)};
  const i18n={language:'en',t(key){return `${key}:${this.language}`;}};
  const ctx=vm.createContext({document,SparkI18n:i18n});
  for(const file of ['appearance.js','color-studio.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx);
  const studio=ctx.SparkColorStudio.mount(({color,strength})=>changes.push({color,strength}));
  return {controls,events,changes,i18n,studio,A:ctx.SparkAppearance,document};
}
function state(studio){const {color,strength}=studio.get();return {color,strength};}
function key(wheel,key,shiftKey=false){
  let prevented=false;
  wheel.dispatch('keydown',{key,shiftKey,preventDefault(){prevented=true;}});
  return prevented;
}

test('studio mounts the palette and renders programmatic state without reporting edits',()=>{
  const {controls:c,changes,studio,A,document}=setup();
  assert.equal(c.colorPresets.children.length,A.PRESETS.length);
  assert.equal(c.colorPresets.children[0].getAttribute('aria-pressed'),'true');
  assert.equal(c.selectedColorName.textContent,'Glacier');
  assert.equal(c.colorHex.value,A.DEFAULT_COLOR);
  assert.equal(c.nativeColor.value,A.DEFAULT_COLOR);
  assert.equal(c.strengthValue.textContent,'65%');
  studio.set(' #BEA6CF ',101);
  assert.deepEqual(state(studio),{color:'#bea6cf',strength:100});
  assert.equal(c.selectedColorName.textContent,'Lilac');
  assert.equal(c.colorSample.style.backgroundColor,'#bea6cf');
  assert.equal(document.documentElement.dataset.wallpaper,'orchid');
  assert.equal(c.colorPresets.children.filter(el=>el.getAttribute('aria-pressed')==='true').length,1);
  assert.deepEqual(changes,[]);
});

test('hex input shares validation, preserves valid color during incomplete edits, and restores on blur',()=>{
  const {controls:c,changes,studio}=setup();
  c.colorHex.value=' #FfA550 ';
  c.colorHex.dispatch('input');
  assert.equal(c.colorHex.value,'#ffa550');
  assert.deepEqual(changes,[{color:'#ffa550',strength:65}]);
  for(const invalid of ['#fff','red','url(https://example.test)','']){
    c.colorHex.value=invalid;
    c.colorHex.dispatch('input');
    assert.equal(c.colorHex.getAttribute('aria-invalid'),'true');
    assert.equal(studio.get().color,'#ffa550');
    c.colorHex.dispatch('blur');
    assert.equal(c.colorHex.value,'#ffa550');
    assert.equal(c.colorHex.getAttribute('aria-invalid'),undefined);
  }
  assert.equal(changes.length,1);
});

test('preset, native picker, strength and reset each report normalized appearance state',()=>{
  const {controls:c,changes,A}=setup();
  c.colorPresets.children[2].dispatch('click');
  c.nativeColor.value='#ABCDEF';c.nativeColor.dispatch('input');
  c.wallStrength.value='0';c.wallStrength.dispatch('input');
  c.resetColor.dispatch('click');
  assert.deepEqual(changes,[
    {color:'#bea6cf',strength:65},
    {color:'#abcdef',strength:65},
    {color:'#abcdef',strength:0},
    {color:A.DEFAULT_COLOR,strength:A.DEFAULT_STRENGTH}
  ]);
});

test('wheel keyboard behavior retains one and ten degree steps, endpoints and unrelated keys',()=>{
  const {controls:c,studio,A,changes}=setup();
  for(const [pressed,step,shift] of [['ArrowRight',1,false],['ArrowUp',10,true],['ArrowLeft',-1,false],['ArrowDown',-10,true]]){
    const hue=A.hueFromHex(studio.get().color);
    assert.equal(key(c.colorWheel,pressed,shift),true);
    assert.equal(studio.get().color,A.hslToHex((hue+step+360)%360,.48,.72));
  }
  assert.equal(key(c.colorWheel,'Home'),true);
  assert.equal(studio.get().color,A.hslToHex(0,.48,.72));
  assert.equal(key(c.colorWheel,'End'),true);
  assert.equal(studio.get().color,A.hslToHex(359,.48,.72));
  assert.equal(key(c.colorWheel,'Tab'),false);
  assert.equal(changes.length,6);
  const hue=Math.round(A.hueFromHex(studio.get().color));
  assert.equal(c.colorWheel.getAttribute('aria-valuenow'),String(hue));
  assert.equal(c.colorWheel.getAttribute('aria-valuetext'),`${hue}°`);
});

test('wheel ignores its center and non-drag movement while applying captured outer pointer input',()=>{
  const {controls:c,changes,studio,A}=setup();
  c.colorWheel.dispatch('pointerdown',{clientX:80,clientY:80,pointerId:1});
  c.colorWheel.dispatch('pointermove',{clientX:160,clientY:80,buttons:0});
  assert.equal(changes.length,0);
  c.colorWheel.dispatch('pointerdown',{clientX:160,clientY:80,pointerId:2});
  assert.equal(c.colorWheel.pointerId,2);
  assert.equal(studio.get().color,A.hslToHex(90,.48,.72));
  c.colorWheel.dispatch('pointermove',{clientX:80,clientY:160,buttons:1});
  assert.equal(studio.get().color,A.hslToHex(180,.48,.72));
  assert.equal(changes.length,2);
});

test('language relabels the studio without changing or saving the chosen color',()=>{
  const {controls:c,events,i18n,studio,changes}=setup();
  studio.set('#bea6cf',42);
  for(const [language,name] of [['vi','Tử đinh hương'],['zh-CN','丁香紫'],['zh-TW','丁香紫'],['en','Lilac']]){
    i18n.language=language;events.get('spark-language-changed')();
    assert.equal(c.selectedColorName.textContent,name);
    assert.equal(c.colorPresets.children[2].getAttribute('aria-label'),name);
    assert.equal(c.colorPresets.children[2].title,name);
    assert.equal(c.colorWheel.getAttribute('aria-label'),`colorWheel:${language}`);
    assert.deepEqual(state(studio),{color:'#bea6cf',strength:42});
  }
  studio.set('#123456',42);
  assert.equal(c.selectedColorName.textContent,'colorCustom:en');
  i18n.language='vi';events.get('spark-language-changed')();
  assert.equal(c.selectedColorName.textContent,'colorCustom:vi');
  assert.deepEqual(changes,[]);
});

test('language changes preserve a focused, incomplete hex edit and leave input values untouched',()=>{
  const {controls:c,events,i18n,studio,changes,document}=setup();
  studio.set('#bea6cf',42);
  document.activeElement=c.colorHex;
  c.colorHex.value='#BE';
  c.colorHex.selectionStart=c.colorHex.selectionEnd=2;
  c.colorHex.dispatch('input');
  assert.equal(c.colorHex.getAttribute('aria-invalid'),'true');

  const writes=[];
  for(const id of ['colorHex','nativeColor','wallStrength']){
    let value=c[id].value;
    Object.defineProperty(c[id],'value',{get:()=>value,set(next){writes.push(id);value=next;}});
  }
  i18n.language='vi';events.get('spark-language-changed')();

  assert.equal(c.selectedColorName.textContent,'Tử đinh hương');
  assert.equal(c.colorHex.value,'#BE');
  assert.equal(c.colorHex.getAttribute('aria-invalid'),'true');
  assert.equal(document.activeElement,c.colorHex);
  assert.equal(c.colorHex.selectionStart,2);
  assert.equal(c.colorHex.selectionEnd,2);
  assert.equal(c.nativeColor.value,'#bea6cf');
  assert.equal(c.wallStrength.value,'42');
  assert.deepEqual(writes,[]);
  assert.deepEqual(state(studio),{color:'#bea6cf',strength:42});
  assert.deepEqual(changes,[]);
});

test('wheel rounds accessible hue within its declared range without moving the visual position',()=>{
  const {controls:c,studio,A,changes}=setup();
  for(const [color,expected] of [
    ['#ff0001',0],['#ff0000',0],['#ff0002',0],['#ff0003',359],
    ['#ff0100',0],['#ff0300',1],[A.hslToHex(359,1,.5),359]
  ]){
    studio.set(color,42);
    assert.equal(c.colorWheel.getAttribute('aria-valuenow'),String(expected),color);
    assert.equal(c.colorWheel.getAttribute('aria-valuetext'),`${expected}°`,color);
    assert.equal(c.wheelKnob.style.transform,`rotate(${A.hueFromHex(color)}deg) translateY(-73px)`,color);
    assert.deepEqual(state(studio),{color,strength:42});
  }
  assert.deepEqual(changes,[]);
});

test('wheel keyboard wraps around zero while preserving step sizes and endpoints',()=>{
  const {controls:c,studio,A,changes}=setup();
  for(const [start,pressed,shift,angle] of [
    ['#ff0000','ArrowLeft',false,359],
    ['#ff0000','ArrowDown',true,350],
    ['#ff0000','ArrowUp',true,10],
    ['#ff0001','ArrowRight',false,(A.hueFromHex('#ff0001')+1)%360],
    ['#ff0001','ArrowRight',true,(A.hueFromHex('#ff0001')+10)%360],
    ['#ff0001','Home',false,0],
    ['#ff0001','End',false,359]
  ]){
    studio.set(start,42);
    assert.equal(key(c.colorWheel,pressed,shift),true);
    const expected=A.hslToHex(angle,.48,.72),roundedHue=Math.round(A.hueFromHex(expected))%360;
    assert.deepEqual(state(studio),{color:expected,strength:42});
    assert.deepEqual(changes.at(-1),{color:expected,strength:42});
    assert.equal(c.colorWheel.getAttribute('aria-valuenow'),String(roundedHue));
    assert.equal(c.colorWheel.getAttribute('aria-valuetext'),`${roundedHue}°`);
  }
  assert.equal(changes.length,7);
});
