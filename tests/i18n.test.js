'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const code=fs.readFileSync(path.join(root,'i18n.js'),'utf8');
function languageEngine({saved={},storageError}={}){
  const document={documentElement:{lang:'en',dataset:{}},querySelectorAll:()=>[]};
  const reads=[];
  const chrome={storage:{local:{async get(keys){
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
