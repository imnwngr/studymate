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
