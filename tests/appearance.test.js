'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
function moduleContext(saved={}){
  const vars=new Map();
  const style={setProperty:(key,val)=>vars.set(key,val)};
  const doc={documentElement:{style,dataset:{}}};
  const reads=[];
  const chrome={storage:{local:{async get(keys){reads.push([...keys]);return {...saved};}}}};
  const ctx=vm.createContext({document:doc,chrome});ctx.globalThis=ctx;
  vm.runInContext(read('appearance.js'),ctx);
  return {A:ctx.SparkAppearance,vars,doc,reads};
}
test('appearance validates colors without evaluating arbitrary CSS',()=>{
  const {A}=moduleContext();
  assert.equal(A.normalizeColor('#FfA550'),'#ffa550');
  for(const bad of ['red','transparent','#fff','var(--test)','rgb(0,0,0)','url(https://evil.test)',''])assert.equal(A.normalizeColor(bad),A.DEFAULT_COLOR);
});
test('wallpaper strength clamps and rejects invalid values',()=>{
  const {A}=moduleContext();
  for(const [value,expected] of [[-5,0],[103,100],[60.4,60],[null,0],['nope',65]])assert.equal(A.normalizeStrength(value),expected);
});
test('hue conversion is stable and yields canonical hex',()=>{
  const {A}=moduleContext();
  assert.equal(A.hslToHex(0,1,.5),'#ff0000');
  assert.equal(A.hslToHex(120,1,.5),'#00ff00');
  assert.equal(A.hslToHex(240,1,.5),'#0000ff');
  assert.equal(Math.round(A.hueFromHex('#0000ff')),240);
});
test('applying wallpaper updates only CSS variables and data attribute',()=>{
  const {A,vars,doc}=moduleContext();
  const state=A.apply('#aabbcc',85);
  assert.equal(state.uiBackdropColor,'#aabbcc');
  assert.equal(state.uiBackdropStrength,85);
  assert.equal(vars.get('--wall-rgb'),'170, 187, 204');
  assert.equal(vars.get('--wall-strength'),'0.85');
  assert.equal(doc.documentElement.dataset.wallpaper,'custom');
});
test('presets are distinct and valid hex colors',()=>{
  const {A}=moduleContext();
  assert.equal(A.PRESETS.length,9);
  assert.equal(new Set(A.PRESETS.map(p=>p.color)).size,9);
  assert.ok(A.PRESETS.every(p=>/^#[0-9a-f]{6}$/.test(p.color)));
});
test('both interfaces load shared appearance runtime',()=>{
  assert.match(read('options.html'),/src="appearance.js"/);
  assert.match(read('options.html'),/src="color-studio.js"/);
  assert.match(read('popup.html'),/src="appearance.js"/);
  assert.match(read('options.js'),/uiBackdropStrength:state.uiBackdropStrength/);
  assert.match(read('popup.js'),/SparkAppearance.load\(\)/);
});
test('palette is keyboard-usable and has a non-palette custom option',()=>{
  const options=read('options.html');const studio=read('color-studio.js');
  for(const id of ['colorPresets','colorWheel','colorHex','nativeColor','wallStrength','resetColor','colorPreview'])assert.match(options,new RegExp(`id="${id}"`));
  assert.match(options,/role="slider" tabindex="0"/);
  for(const key of ['ArrowRight','ArrowUp','ArrowLeft','ArrowDown','Home','End'])assert.match(studio,new RegExp(key));
  assert.match(studio,/aria-pressed/);
  assert.match(studio,/A\.isValidColor\(proposed\)/);
});
test('theme layers retain readable text in both themes with reduced transparency support',()=>{
  const css=read('styles.css');
  assert.match(css,/html\[data-theme="light"\]/);
  assert.match(css,/html\[data-theme="dark"\]/);
  assert.match(css,/prefers-reduced-transparency:reduce/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.match(css,/prefers-contrast:more/);
  assert.match(css,/backdrop-filter:var\(--glass-blur\)/);
});
test('simplified product composition retains primary and safe actions',()=>{
  const html=read('popup.html');
  for(const id of ['auto','scan','settings','results','questions','submitNext','copy'])assert.match(html,new RegExp(`id="${id}"`));
  assert.doesNotMatch(html,/id="solve"|id="apply"/);
  assert.match(html,/class="action-dock"/);
  assert.match(html,/class="welcome-panel"/);
  assert.match(read('popup.js'),/state\.lastApplyVerified/);
});

test('shared hex validation accepts canonicalizable input without coercion',()=>{
  const {A}=moduleContext();
  for(const value of ['#000000','#FFFFFF','  #aAbBcC  '])assert.equal(A.isValidColor(value),true);
  for(const value of ['#fff','red','url(https://example.test)',null,undefined,123,{},[]])assert.equal(A.isValidColor(value),false);
  assert.equal(A.isValidColor({toString(){throw Error('must not coerce objects');}}),false);
});
test('normalized preset input produces consistent CSS, stored value and preset ID',()=>{
  const {A,vars,doc}=moduleContext();
  const state=A.apply('  #90ADCE ',0);
  assert.equal(state.uiBackdropColor,A.DEFAULT_COLOR);
  assert.equal(state.uiBackdropStrength,0);
  assert.equal(vars.get('--wall-color'),A.DEFAULT_COLOR);
  assert.equal(vars.get('--wall-rgb'),'144, 173, 206');
  assert.equal(vars.get('--wall-strength'),'0');
  assert.equal(doc.documentElement.dataset.wallpaper,'glacier');
});
test('wallpaper can target a supplied root without changing the document root',()=>{
  const {A,vars,doc}=moduleContext();
  const customVars=new Map(),target={dataset:{},style:{setProperty:(key,value)=>customVars.set(key,value)}};
  const state=A.apply('invalid',Infinity,target);
  assert.equal(state.uiBackdropColor,A.DEFAULT_COLOR);
  assert.equal(state.uiBackdropStrength,A.DEFAULT_STRENGTH);
  assert.equal(target.dataset.wallpaper,'glacier');
  assert.equal(customVars.get('--wall-color'),A.DEFAULT_COLOR);
  assert.equal(vars.size,0);
  assert.equal(doc.documentElement.dataset.wallpaper,undefined);
});
test('load reads only wallpaper settings and preserves a saved zero strength',async()=>{
  const {A,reads,vars}=moduleContext({uiBackdropColor:'#BEA6CF',uiBackdropStrength:0,unrelated:'untouched'});
  const state=await A.load();
  assert.deepEqual(reads,[['uiBackdropColor','uiBackdropStrength']]);
  assert.equal(state.uiBackdropColor,'#bea6cf');
  assert.equal(state.uiBackdropStrength,0);
  assert.equal(vars.get('--wall-strength'),'0');
});
test('load uses the appearance defaults when settings are absent',async()=>{
  const {A}=moduleContext();
  const state=await A.load();
  assert.equal(state.uiBackdropColor,A.DEFAULT_COLOR);
  assert.equal(state.uiBackdropStrength,A.DEFAULT_STRENGTH);
});

test('public rgb preserves validation, normalization and fallback for external callers',()=>{
  const {A}=moduleContext();
  for(const [input,expected] of [
    ['#123abc',[18,58,188]],['#ABCDEF',[171,205,239]],['  #aAbBcC  ',[170,187,204]],
    ['#000000',[0,0,0]],['#ffffff',[255,255,255]],
    ['invalid',[144,173,206]],['#fff',[144,173,206]],['',[144,173,206]],
    [null,[144,173,206]],[undefined,[144,173,206]],[42,[144,173,206]],
    [{toString(){throw Error('must not coerce objects');}},[144,173,206]]
  ])assert.deepEqual([...A.rgb(input)],expected);
});

test('rendered wallpaper output stays consistent for every preset and normalized custom input',()=>{
  const {A,vars,doc}=moduleContext();
  const colors=[
    ['#90adce','glacier'],['#a5b3b2','aurora'],['#bea6cf','orchid'],
    ['#dfacb0','rose'],['#e9be9e','peach'],['#d5ce9c','citron'],
    ['#a4c9c3','seafoam'],['#8197b7','midnight'],['#b5b5ba','neutral'],
    ['#123abc','custom'],['#000000','custom'],['#ffffff','custom']
  ];
  const inputs=colors.flatMap(([color,preset])=>[color,color.toUpperCase(),`  ${color}  `].map(input=>[input,color,preset]));
  inputs.push(...['invalid','#fff','',null,undefined].map(input=>[input,'#90adce','glacier']));
  for(const [input,color,preset] of inputs){
    const state=A.apply(input,42);
    const expectedRgb=[1,3,5].map(start=>parseInt(color.slice(start,start+2),16));
    assert.equal(state.uiBackdropColor,color);
    assert.equal(state.uiBackdropStrength,42);
    assert.deepEqual([...vars],[
      ['--wall-rgb',expectedRgb.join(', ')],['--wall-strength','0.42'],['--wall-color',color]
    ]);
    assert.equal(doc.documentElement.dataset.wallpaper,preset);
  }
});
