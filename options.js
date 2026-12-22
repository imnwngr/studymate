'use strict';
const $=id=>document.getElementById(id);
const I=SparkI18n;const t=(key,args)=>I.t(key,args);
const P=SparkProviders;
const state={aiMode:'offline',activeProfileId:'',profiles:[],editingId:'',dirty:false,uiLanguage:'en',uiTheme:'system',uiBackdropColor:SparkAppearance.DEFAULT_COLOR,uiBackdropStrength:SparkAppearance.DEFAULT_STRENGTH,autoNext:true};
let initialization='initializing',initializationAttempt=null;
const colorStudio=SparkColorStudio.mount(({color,strength})=>{if(initialization!=='ready'){colorStudio.set(state.uiBackdropColor,state.uiBackdropStrength);return;}state.uiBackdropColor=color;state.uiBackdropStrength=strength;markDirty();});
const attrs=['profileName','endpoint','model','apiKey','responseFormat','enabled'];
let preferencesBusy=false,editRevision=0;
let connectionRevision=0,connectionPending=false,connectionProfile='';
function connectionKey(profile){
  if(!profile)return '';
  // Keep the key in memory only: it includes the exact credentials being tested.
  return JSON.stringify(['id','provider','endpoint','model','apiKey','responseFormat'].map(key=>profile[key]));
}
function invalidateConnection(){
  connectionRevision++;connectionPending=false;connectionProfile='';
  $('connectionStatus').textContent='';$('testConnection').disabled=false;
}
function invalidateChangedConnection(){
  if(connectionProfile&&connectionKey(editing())!==connectionProfile)invalidateConnection();
}
function setPreferencesBusy(busy){
  preferencesBusy=busy;
  const blocked=initialization!=='ready'||busy;
  $('save').disabled=blocked;$('resetAppearance').disabled=blocked;
  if(!blocked&&pendingAppearanceRefresh&&!state.dirty)return refreshSavedPreferences();
}

function message(text,bad=false){
  const e=$('message');e.hidden=false;e.textContent=text;e.className='status settings-toast '+(bad?'error':'success');
}
function markDirty(){
  if(initialization!=='ready')return;
  editRevision++;state.dirty=true;
  $('saveState').dataset.i18n='dirty';$('saveState').textContent=t('dirty');
  $('saveDot').classList.add('is-dirty');
}
function markSaved(){
  state.dirty=false;
  $('saveState').dataset.i18n='saved';$('saveState').textContent=t('saved');
  $('saveDot').classList.remove('is-dirty');
}
function editing(){return state.profiles.find(p=>p.id===state.editingId);}
function currentMode(){return document.querySelector('input[name="aiMode"]:checked')?.value||'offline';}
function populateProviders(select){
  for(const [value,preset] of Object.entries(P.PRESETS)){
    const o=document.createElement('option');o.value=value;o.textContent=preset.label;select.append(o);
  }
}
function renderMode(){
  const radio=document.querySelector(`input[name="aiMode"][value="${state.aiMode}"]`);
  if(radio)radio.checked=true;
  $('primaryProfileField').hidden=state.aiMode!=='single';
  $('compareNote').hidden=state.aiMode!=='compare';
  $('offlineNote').hidden=state.aiMode!=='offline';
}
function renderLists(){
  const list=$('profilesList');list.replaceChildren();
  const main=$('activeProfile');main.replaceChildren();
  if(!state.profiles.length){
    const empty=document.createElement('div');empty.className='profile-empty';empty.textContent=t('noProfiles');list.append(empty);
  }
  for(const p of state.profiles){
    const choice=document.createElement('option');choice.value=p.id;choice.textContent=p.name||t('unnamed');main.append(choice);
    const button=document.createElement('button');button.type='button';button.className='profile-item'+(p.id===state.editingId?' selected':'');
    button.setAttribute('aria-pressed',String(p.id===state.editingId));
    button.title=t('editProfile',{name:p.name});
    const avatar=document.createElement('span');avatar.className='profile-avatar';avatar.textContent=(p.name||p.provider||'A').trim().slice(0,1).toUpperCase();
    const info=document.createElement('span');info.className='profile-info';
    const name=document.createElement('span');name.className='profile-name';name.textContent=p.name||t('unnamed');
    const meta=document.createElement('span');meta.className='profile-meta';
    const provider=P.PRESETS[p.provider]?.label||'Custom';
    meta.textContent=provider+(p.enabled?' · '+t('compareOn'):' · '+t('compareOff'));
    info.append(name,meta);
    button.append(avatar,info);
    if(p.id===state.activeProfileId){const tag=document.createElement('span');tag.className='profile-selection';tag.textContent=t('primary');button.append(tag);}
    button.addEventListener('click',()=>{if(initialization!=='ready')return;state.editingId=p.id;renderLists();renderEditor();});
    list.append(button);
  }
  main.value=state.activeProfileId;
  main.disabled=!state.profiles.length;
  $('profileCount').textContent=`${state.profiles.length} / ${P.MAX_PROFILES}`;
  $('addProfile').disabled=state.profiles.length>=P.MAX_PROFILES;
}
function setKeyVisibility(visible){
  $('apiKey').type=visible?'text':'password';
  const label=t(visible?'hide':'show');
  $('toggleKey').textContent=label;$('toggleKey').setAttribute('aria-label',label+' API key');
}
function renderEditor(){
  const p=editing();invalidateChangedConnection();$('profileEditor').hidden=!p;
  if(!p)return;
  $('profileName').value=p.name;
  $('provider').value=p.provider;
  $('endpoint').value=p.endpoint;
  $('model').value=p.model;
  $('apiKey').value=p.apiKey;
  setKeyVisibility(false);
  $('responseFormat').value=p.responseFormat;
  $('enabled').checked=p.enabled;
}
function render(){renderMode();renderLists();renderEditor();}
function addProfile(provider){
  if(initialization!=='ready')return;
  if(state.profiles.length>=P.MAX_PROFILES){message(t('maxProfiles'),true);return;}
  const p=P.newProfile(provider);
  state.profiles.push(p);state.editingId=p.id;
  if(provider==='gemini' && state.aiMode==='offline'){state.aiMode='single';state.activeProfileId=p.id;}
  if(!state.activeProfileId)state.activeProfileId=p.id;
  render();markDirty();
  $('profileEditor').scrollIntoView({behavior:'smooth',block:'nearest'});
}
// All values included in Save must come from a successful configuration read.
const settingsKeys=['aiProfiles','aiMode','activeProfileId','apiKey','model','useAI','uiLanguage','uiTheme','uiBackdropColor','uiBackdropStrength','autoNext'];
const preferenceKeys=['uiLanguage','uiTheme','uiBackdropColor','uiBackdropStrength','autoNext'];
let preferenceRefresh=0,configurationRevision=0,pendingAppearanceRefresh=false;
function normalizedPreferences(stored){
  return {uiLanguage:I.languages.includes(stored.uiLanguage)?stored.uiLanguage:'en',uiTheme:['light','dark','system'].includes(stored.uiTheme)?stored.uiTheme:'system',uiBackdropColor:SparkAppearance.normalizeColor(stored.uiBackdropColor),uiBackdropStrength:SparkAppearance.normalizeStrength(stored.uiBackdropStrength??SparkAppearance.DEFAULT_STRENGTH),autoNext:stored.autoNext!==false};
}
function applyPreferences(preferences){
  Object.assign(state,preferences);
  I.setLanguage(state.uiLanguage);I.setTheme(state.uiTheme);
  SparkVisualStyle.markThemePreview?.(state.uiTheme);
  colorStudio.set(state.uiBackdropColor,state.uiBackdropStrength);
  $('uiLanguage').value=state.uiLanguage;$('uiTheme').value=state.uiTheme;$('autoNext').checked=state.autoNext;
}
async function refreshSavedPreferences(){
  if(initialization!=='ready'||state.dirty||preferencesBusy)return;
  pendingAppearanceRefresh=false;
  const revision=editRevision,refresh=++preferenceRefresh;
  try{
    const stored=await chrome.storage.local.get(preferenceKeys);
    // Saved values can refresh a clean form, never a newer local preview.
    if(initialization!=='ready'||state.dirty||preferencesBusy||revision!==editRevision||refresh!==preferenceRefresh)return;
    applyPreferences(normalizedPreferences(stored));render();
  }catch{} // Keep the current form if a refresh fails; never write defaults.
}
chrome.storage.onChanged?.addListener((changes,area)=>{
  if(area!=='local')return;
  if(settingsKeys.some(key=>Object.hasOwn(changes,key)))configurationRevision++;
  if(!preferenceKeys.some(key=>Object.hasOwn(changes,key)))return;
  pendingAppearanceRefresh=true;
  if(initialization==='ready'&&!state.dirty&&!preferencesBusy)return refreshSavedPreferences();
});
populateProviders($('newProvider'));populateProviders($('provider'));
function setInitialization(next){
  initialization=next;
  document.documentElement.dataset.settingsState=next;
  $('settingsContent').inert=next!=='ready';
  $('settingsContent').setAttribute('aria-busy',String(next==='initializing'));
  $('retrySettings').hidden=next!=='failed';$('save').hidden=next==='failed';
  $('retrySettings').disabled=next==='initializing';
  setPreferencesBusy(preferencesBusy);
}
function initialize(){
  if(initializationAttempt)return initializationAttempt;
  const retrying=initialization==='failed';
  invalidateConnection();setInitialization('initializing');
  $('message').hidden=true;$('saveState').dataset.i18n='settingsLoading';$('saveState').textContent=t('settingsLoading');
  initializationAttempt=(async()=>{
    try{
      if(chrome.storage.local.setAccessLevel)await chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
      let stored,observedRevision;
      do{
        observedRevision=configurationRevision;
        stored=await chrome.storage.local.get(settingsKeys);
      }while(observedRevision!==configurationRevision);
      pendingAppearanceRefresh=false;
      const config=P.normalizeSettings(stored);
      Object.assign(state,config);
      state.editingId=config.activeProfileId||config.profiles[0]?.id||'';
      applyPreferences(normalizedPreferences(stored));
      render();
      setInitialization('ready');
      state.dirty=false;$('saveState').dataset.i18n='current';$('saveState').textContent=t('current');
      if(retrying)$('save').focus?.();
      // Decorative effects are optional; they cannot invalidate loaded settings.
      try{SparkAppearance.attachGlint();}catch{}
    }catch{
      setInitialization('failed');
      $('saveState').dataset.i18n='settingsLoadFailed';$('saveState').textContent=t('settingsLoadFailed');
      message(t('settingsLoadFailed'),true);
      $('retrySettings').focus?.();
    }
  })().finally(()=>{initializationAttempt=null;});
  return initializationAttempt;
}
$('retrySettings').addEventListener('click',()=>initialization==='failed'?initialize():undefined);
for(const radio of document.querySelectorAll('input[name="aiMode"]')){
  radio.addEventListener('change',()=>{if(initialization!=='ready')return;state.aiMode=currentMode();renderMode();markDirty();});
}
$('resetAppearance').addEventListener('click',async()=>{
  if(initialization!=='ready'||preferencesBusy)return;
  const hadEdits=state.dirty;
  setPreferencesBusy(true);
  try{
    state.uiTheme='system';$('uiTheme').value='system';I.setTheme('system');SparkVisualStyle.markThemePreview?.();
    state.uiBackdropColor=SparkAppearance.DEFAULT_COLOR;state.uiBackdropStrength=SparkAppearance.DEFAULT_STRENGTH;
    colorStudio.set(state.uiBackdropColor,state.uiBackdropStrength);
    markDirty();
    const revision=editRevision;
    const result=await SparkVisualStyle.reset();
    if(!result?.ok){message(t('appearanceResetFailed'),true);return;}
    if(!hadEdits&&revision===editRevision)markSaved();
    message(t(revision===editRevision?'appearanceResetSaved':'savedEarlierEdits'));
  }catch{message(t('appearanceResetFailed'),true);}
  finally{await setPreferencesBusy(false);}
});
$('uiLanguage').addEventListener('change',()=>{if(initialization!=='ready')return;state.uiLanguage=$('uiLanguage').value;I.setLanguage(state.uiLanguage);render();document.dispatchEvent(new Event('spark-language-changed'));markDirty();});
$('uiTheme').addEventListener('change',()=>{if(initialization!=='ready')return;state.uiTheme=$('uiTheme').value;I.setTheme(state.uiTheme);SparkVisualStyle.markThemePreview?.();markDirty();});
$('autoNext').addEventListener('change',()=>{if(initialization!=='ready')return;state.autoNext=$('autoNext').checked;markDirty();});
$('activeProfile').addEventListener('change',()=>{if(initialization!=='ready')return;state.activeProfileId=$('activeProfile').value;renderLists();markDirty();});
$('addProfile').addEventListener('click',()=>addProfile($('newProvider').value));
$('removeProfile').addEventListener('click',()=>{
  if(initialization!=='ready')return;
  const p=editing();if(!p)return;
  if(!confirm(t('deleteAsk',{name:p.name})))return;
  state.profiles=state.profiles.filter(x=>x.id!==p.id);
  if(state.activeProfileId===p.id)state.activeProfileId=state.profiles[0]?.id||'';
  state.editingId=state.profiles[0]?.id||'';render();markDirty();
});
$('provider').addEventListener('change',()=>{if(initialization!=='ready')return;
  const p=editing();if(!p)return;
  const oldName=P.PRESETS[p.provider].label;
  const preset=P.PRESETS[$('provider').value];
  p.provider=$('provider').value;
  if(p.name===oldName)p.name=preset.label;
  p.endpoint=preset.endpoint;p.model=preset.model;p.responseFormat=preset.responseFormat;
  p.apiKey=''; // Never reuse a secret automatically when switching providers.
  renderEditor();renderLists();markDirty();
  message(t('providerChanged'));
});
for(const name of attrs){
  $(name).addEventListener(name==='enabled'?'change':'input',()=>{
    if(initialization!=='ready')return;
    const p=editing();if(!p)return;
    const field=name==='profileName'?'name':name;
    const value=name==='enabled'?$('enabled').checked:$(name).value;
    if(name==='endpoint' && p.apiKey){
      try {
        const from=new URL(p.endpoint),to=new URL(value);
        if(from.origin!==to.origin){
          p.apiKey='';$('apiKey').value='';
          message(t('serverChanged'));
        }
      }catch{}
    }
    p[field]=value;invalidateChangedConnection();
    if(name==='profileName')renderLists();
    markDirty();
  });
}
$('toggleKey').addEventListener('click',()=>{
  if(initialization!=='ready')return;
  setKeyVisibility($('apiKey').type==='password');
});
$('testConnection').addEventListener('click',async()=>{
  if(initialization!=='ready'||connectionPending)return;
  const button=$('testConnection'),status=$('connectionStatus');
  const revision=++connectionRevision;
  connectionProfile=connectionKey(editing());connectionPending=true;
  const current=()=>revision===connectionRevision&&connectionProfile===connectionKey(editing());
  button.disabled=true;status.textContent=t('connectionTesting');
  try {
    const profile=P.validateProfile(editing());
    // Request permission from the user click, and test only this detached profile.
    const granted=await chrome.permissions.request({origins:[P.originPattern(profile.endpoint)]});
    if(!current())return;
    if(!granted){status.textContent=t('permissionsDenied');return;}
    const result=await chrome.runtime.sendMessage({type:'SPARK_TEST_PROVIDER',profile});
    if(current())status.textContent=t(result?.ok?'connectionConnected':'connectionFailed');
  }catch{if(current())status.textContent=t('connectionFailed');}
  finally{if(current()){connectionPending=false;button.disabled=false;}}
});
function settingsSnapshot(){
  return {aiProfiles:state.profiles.map(P.sanitizeProfile),aiMode:currentMode(),activeProfileId:state.activeProfileId,uiLanguage:state.uiLanguage,uiTheme:state.uiTheme,uiBackdropColor:state.uiBackdropColor,uiBackdropStrength:state.uiBackdropStrength,autoNext:state.autoNext};
}
$('save').addEventListener('click',async()=>{
  if(initialization!=='ready'||preferencesBusy)return;
  const revision=editRevision,snapshot=settingsSnapshot();
  let failureMessage;
  setPreferencesBusy(true);
  try {
    const selected=P.selectedProfiles({profiles:snapshot.aiProfiles,aiMode:snapshot.aiMode,activeProfileId:snapshot.activeProfileId});
    if(snapshot.aiMode!=='offline'&&!selected.length)throw new Error(t('noAPISelected'));
    if(snapshot.aiMode==='compare'&&selected.length<2)throw new Error(t('compareNeedsTwo'));
    for(const p of selected)P.validateProfile(p);
    // Validate, authorize and persist the same detached snapshot from this click.
    const origins=[...new Set(selected.map(p=>P.originPattern(p.endpoint)))];
    failureMessage=t('settingsSaveFailed');
    if(origins.length){
      const granted=await chrome.permissions.request({origins});
      if(!granted){failureMessage=t('permissionsDenied');throw new Error(failureMessage);}
    }
    await chrome.storage.local.set(snapshot);
    SparkVisualStyle.clearResetFailure?.();
    let cleanupFailed=false;
    try{await chrome.storage.local.remove(['apiKey','model','useAI']);}catch{cleanupFailed=true;}
    const unchanged=revision===editRevision;
    if(unchanged)markSaved();
    const savedMessage=unchanged?t('savedProfiles',{n:snapshot.aiProfiles.length,mode:snapshot.aiMode}):t('savedEarlierEdits');
    message(cleanupFailed?`${savedMessage} ${t('settingsCleanupPending')}`:savedMessage,cleanupFailed);
  }catch(error){message(failureMessage||error.message||t('settingsSaveFailed'),true);}
  finally{await setPreferencesBusy(false);}
});
for(const link of document.querySelectorAll('[data-nav]')){
  link.addEventListener('click',()=>{
    document.querySelectorAll('[data-nav]').forEach(a=>a.classList.toggle('is-active',a===link));
  });
}
initialize().catch(()=>{});
