'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const code=fs.readFileSync(path.join(root,'i18n.js'),'utf8');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
function languageEngine({saved={},storageError,runtime={getManifest:()=>manifest}}={}){
  const document={documentElement:{lang:'en',dataset:{}},querySelectorAll:()=>[]};
  const reads=[];
  const chrome={runtime,storage:{local:{async get(keys){
    reads.push(Array.from(keys));
    if(storageError)throw storageError;
    return saved;
  }}}};
  const world={document,chrome};world.globalThis=world;
  vm.runInNewContext(code,world);
  return {engine:world.SparkI18n,document,reads};
}
test('default language is English and invalid language returns English',()=>{
  const {engine}=languageEngine();
  assert.equal(engine.language,'en');
  assert.equal(engine.t('scan'),'Scan page');
  assert.equal(engine.setLanguage('fr'),'en');
});
test('all four requested languages translate primary workflow labels',()=>{
  const {engine,document}=languageEngine();
  for(const [locale,scan,submit] of [
    ['en','Scan page','Done & next'],
    ['vi','Quét bài','Xong & tiếp'],
    ['zh-CN','扫描题目','完成并继续'],
    ['zh-TW','掃描題目','完成並繼續']]){
    engine.setLanguage(locale);
    assert.equal(engine.t('scan'),scan);
    assert.equal(engine.t('submitNext'),submit);
    assert.equal(document.documentElement.lang,locale);
    assert.equal(engine.t('count',{n:3,frame:2}).includes('3'),true);
  }
});
test('light, dark and system themes are accepted with a safe default',()=>{
  const {engine,document}=languageEngine();
  for(const mode of ['light','dark','system'])assert.equal(engine.setTheme(mode),mode);
  assert.equal(engine.setTheme('unknown'),'system');
  assert.equal(document.documentElement.dataset.theme,'system');
});
test('every static translation key resolves in all supported languages',()=>{
  const {engine}=languageEngine();
  const html=['popup.html','options.html'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join(' ');
  const keys=[...html.matchAll(/data-i18n(?:-placeholder|-title)?="([\w]+)"/g)].map(x=>x[1]);
  assert.ok(keys.length>70);
  for(const locale of engine.languages){
    engine.setLanguage(locale);
    for(const key of keys)assert.notEqual(engine.t(key),key,`Untranslated key ${locale}:${key}`);
  }
});
test('language engine modifies only text/attributes and not HTML markup',()=>{
  const {engine,document}=languageEngine();
  const el={dataset:{i18n:'scan',i18nPlaceholder:'answerPlaceholder',i18nTitle:'settings'},
    setAttribute(k,v){this[k]=v;},textContent:'original'};
  document.querySelectorAll=()=>[el];
  engine.setLanguage('vi');
  assert.equal(el.textContent,'Quét bài');
  assert.equal(el.placeholder,'Giải hoặc tự nhập');
  assert.equal(el.title,'Cài đặt');
  assert.equal(el['aria-label'],'Cài đặt');
});

test('public language list and validation keep the four stable locale IDs',()=>{
  const {engine}=languageEngine();
  assert.deepEqual(Array.from(engine.languages),['en','vi','zh-CN','zh-TW']);
  engine.languages.push('fr');
  assert.equal(engine.setLanguage('fr'),'en');
  engine.languages.length=0;
  assert.equal(engine.setLanguage('zh-TW'),'zh-TW');
  for(const value of ['',null,undefined,'EN','zh',{}]){
    assert.equal(engine.setLanguage(value),'en');
  }
});
test('supplemental translations retain English fallback and unknown keys',()=>{
  const {engine}=languageEngine();
  const englishColors=engine.t('colorColorNames');
  assert.match(englishColors,/Glacier/);
  for(const locale of engine.languages){
    engine.setLanguage(locale);
    assert.equal(engine.t('colorColorNames'),englishColors);
    assert.equal(engine.t('unknownTranslationKey'),'unknownTranslationKey');
  }
});
test('current settings copy overrides obsolete catalog values in every locale',()=>{
  const {engine}=languageEngine();
  const version=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8')).version;
  const settings=[
    ['en','Version','Settings','Style saved','Style saves automatically. Save to keep mode, language and color changes.'],
    ['vi','Phiên bản','Cài đặt','Đã lưu phong cách','Phong cách lưu tự động. Nhấn Lưu để giữ chế độ, ngôn ngữ và màu.'],
    ['zh-CN','版本','设置','风格已保存','风格自动保存。模式、语言和颜色需点击保存。'],
    ['zh-TW','版本','設定','風格已儲存','風格自動儲存。模式、語言和顏色需點選儲存。']
  ];
  for(const [locale,prefix,sidebar,saved,note] of settings){
    engine.setLanguage(locale);
    assert.equal(engine.t('version'),`${prefix} ${version}`);
    assert.equal(engine.t('sidebarSubtitle'),`${sidebar} · v${version}`);
    assert.equal(engine.t('styleSaved'),saved);
    assert.equal(engine.t('appearanceNote'),note);
  }
});
test('interpolation preserves repeated, falsy, and unfilled parameters',()=>{
  const {engine}=languageEngine();
  assert.equal(engine.t('count',{n:0,frame:2}),'0 items recognised · frame 2');
  assert.equal(
    engine.t('{n}/{n} {flag} {empty} {nil} {unset} {missing}',{
      n:0,flag:false,empty:'',nil:null,unset:undefined
    }),
    '0/0 false  null undefined {missing}'
  );
  assert.equal(engine.t('editProfile',{name:'Tiếng Việt · 繁體中文'}),'Edit Tiếng Việt · 繁體中文');
  assert.equal(engine.t('count',{n:3}),'3 items recognised · frame {frame}');
});

for(const locale of ['en','vi','zh-CN','zh-TW']){
  test(`interpolation treats replacement strings as literal text in ${locale}`,()=>{
    const {engine}=languageEngine();
    engine.setLanguage(locale);
    const template=engine.t('editProfile');
    for(const value of ['$&','$$',"$`","$'",'$1','AI $&','Tiếng Việt · 简体中文 · 繁體中文 · 🎨','',0,false]){
      assert.equal(engine.t('editProfile',{name:value}),template.replace('{name}',()=>String(value)));
      assert.equal(engine.t('{name}/{name}',{name:value}),`${value}/${value}`);
    }
  });
  test(`interpolation uses one pass and preserves missing placeholders in ${locale}`,()=>{
    const {engine}=languageEngine();
    engine.setLanguage(locale);
    assert.equal(engine.t('{first} {second} {first} {missing}',{first:'{second}',second:'literal'}),
      '{second} literal {second} {missing}');
    assert.equal(engine.t('{first} {second}',{second:'literal',first:'{second}'}),'{second} literal');
    assert.equal(engine.t('count',{n:0,frame:'$&'}),engine.t('count').replace('{n}','0').replace('{frame}',()=>'$&'));
    assert.equal(engine.t('{inherited} {own}',Object.assign(Object.create({inherited:'hidden'}),{own:false})),
      '{inherited} false');
  });
}
test('applying a subtree localizes only its selected text and attributes',()=>{
  const {engine,document}=languageEngine();
  engine.setLanguage('vi');
  const text={dataset:{i18n:'scan'},textContent:'unchanged',innerHTML:'untouched'};
  const placeholder={dataset:{i18nPlaceholder:'answerPlaceholder'},setAttribute(k,v){this[k]=v;}};
  const title={dataset:{i18nTitle:'settings'},setAttribute(k,v){this[k]=v;}};
  const queries=[];
  const nodes={
    '[data-i18n]':[text],
    '[data-i18n-placeholder]':[placeholder],
    '[data-i18n-title]':[title]
  };
  document.querySelectorAll=()=>{throw Error('The whole document must not be queried');};
  engine.apply({querySelectorAll(selector){queries.push(selector);return nodes[selector];}});
  assert.deepEqual(queries,Object.keys(nodes));
  assert.equal(text.textContent,'Quét bài');
  assert.equal(text.innerHTML,'untouched');
  assert.equal(placeholder.placeholder,'Giải hoặc tự nhập');
  assert.equal(title.title,'Cài đặt');
  assert.equal(title['aria-label'],'Cài đặt');
  assert.equal(document.documentElement.lang,'vi');
});
test('load reads only language/theme preferences and applies saved settings',async()=>{
  const {engine,document,reads}=languageEngine({saved:{uiLanguage:'zh-TW',uiTheme:'dark',unrelated:'ignored'}});
  const result=await engine.load();
  assert.deepEqual(reads,[['uiLanguage','uiTheme']]);
  assert.deepEqual({...result},{uiLanguage:'zh-TW',uiTheme:'dark'});
  assert.equal(document.documentElement.lang,'zh-TW');
  assert.equal(document.documentElement.dataset.theme,'dark');
  assert.equal(engine.t('scan'),'掃描題目');
});
test('load uses English and system defaults for missing or invalid preferences',async()=>{
  for(const saved of [{},{uiLanguage:'fr',uiTheme:'sepia'},{uiLanguage:'',uiTheme:null}]){
    const {engine,document}=languageEngine({saved});
    engine.setLanguage('vi');
    engine.setTheme('dark');
    const result=await engine.load();
    assert.deepEqual({...result},{uiLanguage:'en',uiTheme:'system'});
    assert.equal(document.documentElement.lang,'en');
    assert.equal(document.documentElement.dataset.theme,'system');
  }
});
test('load propagates a storage failure without partially changing current settings',async()=>{
  const error=new Error('Storage unavailable');
  const {engine,document}=languageEngine({storageError:error});
  engine.setLanguage('vi');
  engine.setTheme('light');
  await assert.rejects(engine.load(),error);
  assert.equal(engine.language,'vi');
  assert.equal(document.documentElement.dataset.theme,'light');
});

test('runtime version labels and popup use the installed manifest in every locale',()=>{
  const version='8.7.6';
  let reads=0;
  const {engine,document}=languageEngine({runtime:{getManifest(){reads++;return {...manifest,version};}}});
  const popup={dataset:{i18n:'runtimeVersion'},textContent:'',innerHTML:'unchanged'};
  const settings={dataset:{i18n:'version'},textContent:''};
  const subtitle={dataset:{i18n:'sidebarSubtitle'},textContent:''};
  document.querySelectorAll=selector=>selector==='[data-i18n]'?[popup,settings,subtitle]:[];
  for(const [locale,prefix,sidebar] of [['en','Version','Settings'],['vi','Phiên bản','Cài đặt'],
    ['zh-CN','版本','设置'],['zh-TW','版本','設定']]){
    engine.setLanguage(locale);
    assert.equal(popup.textContent,version);
    assert.equal(settings.textContent,`${prefix} ${version}`);
    assert.equal(subtitle.textContent,`${sidebar} · v${version}`);
    assert.equal(popup.innerHTML,'unchanged');
  }
  assert.equal(reads,1);
});
test('version labels remain readable when the extension runtime is unavailable',()=>{
  for(const runtime of [null,{}, {getManifest:()=>undefined}, {getManifest:()=>({})},
    {getManifest(){throw Error('Unavailable in synthetic preview');}}]){
    const {engine}=languageEngine({runtime});
    assert.equal(engine.t('runtimeVersion'),'');
    assert.equal(engine.t('version'),'Version');
    assert.equal(engine.t('sidebarSubtitle'),'Settings');
  }
});
test('popup shows the manifest version before settings storage resolves or fails',async()=>{
  const {engine}=languageEngine({storageError:new Error('Storage unavailable')});
  const popupSource=fs.readFileSync(path.join(root,'popup.js'),'utf8');
  const initialize=popupSource.slice(popupSource.indexOf('async function initialize(){'),
    popupSource.indexOf('chrome.storage.onChanged?.addListener'));
  const badge={textContent:''},calls=[];
  const world={I:engine,t:engine.t,$:id=>{assert.equal(id,'runtimeVersion');return badge;},
    SparkAppearance:{load(){throw Error('Not reached after storage failure');}},
    loadAppearancePreferences:async()=>{throw Error('Storage unavailable');},
    showMode:async()=>calls.push('mode'),refreshSiteStatus:async()=>calls.push('site'),scanPage:async()=>calls.push('scan')};
  vm.runInNewContext(initialize+';globalThis.run=initialize;',world);
  const ready=world.run();
  assert.equal(badge.textContent,manifest.version);
  await ready;
  assert.equal(badge.textContent,manifest.version);
  assert.deepEqual(calls,['mode','site','scan']);
});

test('settings lifecycle and operation outcomes have explicit copy in all four locales',()=>{
  const {engine}=languageEngine();
  for(const key of ['settingsLoading','settingsLoadFailed','retrySettings','settingsSaveFailed','savedEarlierEdits','settingsCleanupPending','appearanceResetFailed','appearanceResetSaved']){
    engine.setLanguage('en');const english=engine.t(key);assert.notEqual(english,key);
    for(const locale of ['vi','zh-CN','zh-TW']){engine.setLanguage(locale);assert.notEqual(engine.t(key),key);assert.notEqual(engine.t(key),english);}
  }
});
