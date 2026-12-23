'use strict';
const $=id=>document.getElementById(id);
const I=SparkI18n;const t=(key,args)=>I.t(key,args);
const P=SparkProviders;
const state={aiMode:'offline',activeProfileId:'',profiles:[],editingId:'',dirty:false,uiLanguage:'en',uiTheme:'system',uiBackdropColor:SparkAppearance.DEFAULT_COLOR,uiBackdropStrength:SparkAppearance.DEFAULT_STRENGTH,autoNext:true};
let initialization='initializing',initializationAttempt=null,disposed=false;
window.addEventListener?.('pagehide',()=>{disposed=true;connectionRevision++;});
const colorStudio=SparkColorStudio.mount(({color,strength})=>{if(disposed||initialization!=='ready'){colorStudio.set(state.uiBackdropColor,state.uiBackdropStrength);return;}state.uiBackdropColor=color;state.uiBackdropStrength=strength;markDirty('wallpaper');});
const attrs=['profileName','endpoint','model','apiKey','responseFormat','enabled'];
let preferencesBusy=false;
const groupKeys={providers:['aiProfiles','aiMode','activeProfileId'],language:['uiLanguage'],theme:['uiTheme'],wallpaper:['uiBackdropColor','uiBackdropStrength'],automation:['autoNext']};
const dirtyGroups=new Set(),conflictGroups=new Set();
const groupRevisions=Object.fromEntries(Object.keys(groupKeys).map(group=>[group,0]));
let baseline=null,expectedModern=false,legacyMigrationPending=false,cleanupPending=false;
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
  // A pre-operation read cannot later undo an accepted save or reload baseline.
  if(busy){settingsRefresh++;pendingSettingsRefresh=true;}
  const blocked=initialization!=='ready'||busy;
  $('save').disabled=blocked;$('resetAppearance').disabled=blocked;$('reloadSettings').disabled=blocked;
  if(!blocked&&pendingSettingsRefresh)return refreshSavedSettings();
}

function message(text,bad=false){
  const e=$('message');e.hidden=false;e.textContent=text;e.className='status settings-toast '+(bad?'error':'success');
}
function updateDirtyState(){
  state.dirty=dirtyGroups.size>0;
  const key=state.dirty?'dirty':'saved';
  $('saveState').dataset.i18n=key;$('saveState').textContent=t(key);
  $('saveDot').classList.toggle('is-dirty',state.dirty);
  $('reloadSettings').hidden=conflictGroups.size===0;
}
function markDirty(group='providers'){
  if(disposed||initialization!=='ready')return;
  groupRevisions[group]++;dirtyGroups.add(group);updateDirtyState();
}
function groupEqual(a,b,group){return groupKeys[group].every(key=>JSON.stringify(a[key])===JSON.stringify(b[key]));}
function copyGroup(target,source,group){
  for(const key of groupKeys[group])target[key]=key==='aiProfiles'?source[key].map(P.sanitizeProfile):source[key];
}
function groupLabels(groups){
  const keys={providers:'providers',language:'language',theme:'theme',wallpaper:'navAtmosphere',automation:'automationTitle'};
  return groups.map(group=>t(keys[group])).join(I.language.startsWith('zh')?'、':', ');
}
function recordConflict(groups){
  for(const group of groups||[])if(Object.hasOwn(groupKeys,group))conflictGroups.add(group);
  updateDirtyState();message(t('settingsConflict',{groups:groupLabels([...conflictGroups])}),true);
}
function commitFailure(result,fallback='settingsSaveFailed'){
  if(result?.error==='conflict'){recordConflict(result.groups);return;}
  message(t(result?.error==='unavailable'?'settingsUnavailable':fallback),true);
}
function acceptCommit(result,request,revisions){
  for(const group of result.writtenGroups||[]){
    if(!Object.hasOwn(groupKeys,group))continue;
    copyGroup(baseline,request.snapshot,group);
    if(groupRevisions[group]===revisions[group]){
      if(group==='providers'&&state.profiles.some((p,i)=>JSON.stringify(p)!==JSON.stringify(baseline.aiProfiles[i])))applyGroup(baseline,group);
      dirtyGroups.delete(group);conflictGroups.delete(group);
    }
  }
  if(result.migrated||(result.writtenGroups||[]).includes('providers')){legacyMigrationPending=false;expectedModern=true;}
  if(request.cleanupLegacy||result.migrated||(result.writtenGroups||[]).includes('providers'))cleanupPending=!!result.cleanupFailed;
  updateDirtyState();
}
function editing(){return state.profiles.find(p=>p.id===state.editingId);}
function currentMode(){return document.querySelector('input[name="aiMode"]:checked')?.value||'offline';}
// Public credential portals are fixed destinations. Never construct a link from a user endpoint.
const portals={
  openrouter:['freeRoute','https://openrouter.ai/settings/keys'],
  groq:['freePlan','https://console.groq.com/keys'],
  gemini:['freePlan','https://aistudio.google.com/apikey'],
  nvidia:['prototype','https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b/build'],
  mistral:['freePlan','https://console.mistral.ai/home?profile_dialog=api-keys'],
  cerebras:['trialOnly','https://cloud.cerebras.ai/'],
  openai:['paidPlan','https://platform.openai.com/api-keys'],
  deepseek:['paidPlan','https://platform.deepseek.com/api_keys'],
  ollama:['localRun'],custom:['checkPlan']
};
function providerOption(id){
  return providerLabel(id)+' · '+t(portals[id][0]);
}
function paidGemini(provider,model){
  return provider==='gemini'&&['gemini-4-neon','gemini-4-carbon'].includes(model);
}
function modelTitle(provider,id){
  if(provider!=='gemini'||!P.modelChoices('gemini').includes(id))return id;
  return id.replace(/^gemini-(4-)?/,'').split('-').map(word=>word[0].toUpperCase()+word.slice(1)).join(' ');
}
function updateAccess(){
  const p=editing(),link=$('keyPortal');
  if(!p)return;
  const official=p.endpoint.trim()===P.PRESETS[p.provider].endpoint;
  const [plan,href]=official?portals[p.provider]:portals.custom;
  const known=P.modelChoices(p.provider).includes(p.model);
  const tier=official&&paidGemini(p.provider,p.model)?'paidPlan':known||plan==='paidPlan'||plan==='trialOnly'?plan:'checkPlan';
  $('accessTier').textContent=t(tier);
  for(const card of $('providerCatalog').children){
    if(card.dataset.service===p.provider){card.tierNode.textContent=t(tier);card.modelNode.textContent=modelTitle(p.provider,p.model)||t('modelHelp');}
  }
  try{$('serverHost').textContent=new URL(p.endpoint).host;}catch{$('serverHost').textContent='';}
  link.hidden=!href;
  if(href)link.href=href;
  else link.removeAttribute?.('href');
  link.textContent=t('getKey')+' ↗';
  link.setAttribute('aria-label',t('getKey')+' · '+providerLabel(p.provider));
  const note=tier==='freeRoute'&&p.model==='openrouter/free'?'routerTip':
    tier==='trialOnly'?'trialTip':tier==='localRun'?'localTip':
    tier==='checkPlan'?'manualTip':tier==='paidPlan'?'testCost':'tierTip';
  $('accessNote').textContent=t(note);
  $('keySteps').textContent=href?t(p.provider==='nvidia'?'nvKey':p.provider==='cerebras'?'cbKey':'keySteps'):'';
  $('testCost').textContent=t(tier==='freeRoute'?'freeTest':tier==='localRun'?'localTest':'testCost');
  const active=state.aiMode==='single'&&state.activeProfileId===p.id;
  $('useSingle').disabled=active;
  $('useSingle').textContent=t(active?'activeAI':'activateAI');
}
function providerLabel(id){
  return id==='custom'?t('customProvider'):P.PRESETS[id]?.label||t('customProvider');
}
function localizeProviders(){
  for(const select of [$('provider'),$('newProvider')]){
    for(const option of select.children)option.textContent=providerOption(option.value);
  }
  renderChoices();
}
function highlightModel(){
  updateAccess();
  for(const button of $('modelChoices').children){
    button.setAttribute('aria-pressed',String(button.value===editing()?.model));
  }
}
const providerMarks={gemini:'✦',openrouter:'OR',groq:'G',nvidia:'NV',mistral:'M',ollama:'OL',cerebras:'C',openai:'AI',deepseek:'DS',custom:'{ }'};
let showAll=false,untouchedDraft=null,modeChosen=false;
function renderCatalog(){
  const current=editing()?.provider;
  $('providerHeading').textContent=current?providerLabel(current):t('editAPI');
  $('freeProviders').setAttribute('aria-pressed',String(!showAll));
  $('allProviders').setAttribute('aria-pressed',String(showAll));
  const catalog=$('providerCatalog');
  catalog.replaceChildren();
  for(const [id,preset] of Object.entries(P.PRESETS)){
    const tier=portals[id][0];
    if(!showAll&&!['freePlan','freeRoute','prototype'].includes(tier))continue;
    const existing=current===id?editing():state.profiles.find(p=>p.provider===id);
    const button=document.createElement('button');
    button.type='button';button.className='service-card';button.dataset.service=id;
    button.setAttribute('aria-pressed',String(id===current));
    button.disabled=!existing&&state.profiles.length>=P.MAX_PROFILES;
    function part(cls,label){
      const item=document.createElement('span');item.className=cls;item.textContent=label;button.append(item);return item;
    }
    part('service-mark',providerMarks[id]).setAttribute('aria-hidden','true');
    const model=existing?.model??preset.model;
    const displayedTier=existing&&existing.endpoint!==preset.endpoint?'checkPlan':
      paidGemini(id,model)?'paidPlan':P.modelChoices(id).includes(model)?tier:'checkPlan';
    button.tierNode=part('service-tier',t(displayedTier));
    part('service-name',providerLabel(id));
    button.modelNode=part('service-model',modelTitle(id,model)||t('modelHelp'));
    part('service-action',existing?t('openService')+' →':'+ '+t('useService'));
    button.addEventListener('click',()=>{
      if(disposed||initialization!=='ready')return;
      const target=editing()?.provider===id?editing():state.profiles.find(p=>p.provider===id);
      if(target){state.editingId=target.id;renderLists();renderEditor();}
      else if(untouchedDraft&&editing()===untouchedDraft&&
              !preferencesBusy&&JSON.stringify(untouchedDraft)===JSON.stringify(P.newProfile(untouchedDraft.provider,untouchedDraft.id))){
        const next=P.newProfile(id,untouchedDraft.id);
        state.profiles[state.profiles.indexOf(untouchedDraft)]=next;
        untouchedDraft=next;render();markDirty();
      }
      else if(!expectedModern&&state.profiles.length===1&&editing()?.id==='starter-free'&&!dirtyGroups.has('providers')){
        // Replace only the untouched, unsaved starter. Never replace a saved connection.
        const next=P.newProfile(id,'starter-free');
        untouchedDraft=next;state.profiles=[next];state.activeProfileId=state.editingId=next.id;
        state.aiMode='single';render();markDirty();
      }else {addProfile(id);untouchedDraft=editing();}
      $('providerDetails').open=id==='custom';
      $(id==='custom'?'endpoint':id==='ollama'?'model':'apiKey').focus?.();
    });
    catalog.append(button);
  }
}
$('freeProviders').addEventListener('click',()=>{showAll=false;renderCatalog();});
$('allProviders').addEventListener('click',()=>{showAll=true;renderCatalog();});
let discoveryRevision=0;
function resetDiscovery(){
  discoveryRevision++;
  const p=editing();
  $('geminiDiscovery').hidden=!(p?.provider==='gemini'&&p.endpoint===P.PRESETS.gemini.endpoint);
  $('remoteModels').hidden=true;$('remoteModels').replaceChildren();
  $('loadModels').disabled=false;$('modelStatus').textContent='';
}
$('loadModels').addEventListener('click',async()=>{
  const p=editing(),button=$('loadModels'),status=$('modelStatus'),select=$('remoteModels');
  if(disposed||initialization!=='ready'||button.disabled||p?.provider!=='gemini'||p.endpoint!==P.PRESETS.gemini.endpoint)return;
  const key=p.apiKey.trim();
  if(!key){status.textContent=t('keyNeeded');$('apiKey').focus?.();return;}
  const revision=++discoveryRevision;
  const current=()=>!disposed&&revision===discoveryRevision&&editing()===p&&key===p.apiKey.trim()&&p.endpoint===P.PRESETS.gemini.endpoint;
  button.disabled=true;status.textContent=t('loadingModels');select.hidden=true;
  try{
    const granted=await chrome.permissions.request({origins:[P.originPattern(p.endpoint)]});
    if(!current())return;
    if(!granted){status.textContent=t('permissionsDenied');return;}
    const response=await fetch('https://generativelanguage.googleapis.com/v1beta/openai/models',{
      headers:{Authorization:'Bearer '+key},redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)
    });
    if(!response.ok)throw Error();
    const body=await response.json();
    if(!current())return;
    const ids=[...new Set(body.data.map(item=>typeof item?.id==='string'?item.id.replace(/^models\//,''):'')
      .filter(id=>/^gemini-[a-z0-9._-]{1,120}$/i.test(id)&&!/tts|image|live|audio|embed|robotics|transcribe/i.test(id)))].sort();
    if(!ids.length)throw Error();
    select.replaceChildren();
    for(const id of ['',...ids]){
      const item=document.createElement('option');item.value=id;
      item.textContent=id?id+' · '+t(paidGemini('gemini',id)?'paidPlan':P.modelChoices('gemini').includes(id)?'freePlan':'checkPlan'):t('moreModels');
      select.append(item);
    }
    select.hidden=false;status.textContent=t('modelsReady');
  }catch{if(current())status.textContent=t('modelsError');}
  finally{if(current())button.disabled=false;}
});
$('remoteModels').addEventListener('change',()=>{
  const select=$('remoteModels');
  if(select.hidden||!select.value||editing()?.provider!=='gemini')return;
  chooseModel(editing(),select.value);select.value='';
});
function chooseModel(profile,id){
  if(disposed||initialization!=='ready'||editing()!==profile||profile.model===id)return;
  profile.model=id;$('model').value=id;
  highlightModel();invalidateChangedConnection();renderLists();markDirty();
}
function renderChoices(){
  renderCatalog();resetDiscovery();
  const profile=editing(),choices=$('modelChoices');
  choices.replaceChildren();
  if(!profile)return;
  $('modelTips').textContent=t(profile.provider==='custom'?'customTip':profile.provider==='ollama'?'localTip':'modelTips');
  for(const id of P.modelChoices(profile.provider)){
    const button=document.createElement('button');
    button.type='button';button.className='button model-choice';button.value=id;button.title=id;button.textContent=modelTitle(profile.provider,id)+(paidGemini(profile.provider,id)?' · '+t('paidPlan'):'');
    button.addEventListener('click',()=>chooseModel(profile,id));
    choices.append(button);
  }
  highlightModel();
}
function populateProviders(select){
  for(const [value,preset] of Object.entries(P.PRESETS)){
    const o=document.createElement('option');o.value=value;o.textContent=providerOption(value);select.append(o);
  }
}
function renderMode(){
  updateAccess();
  const radio=document.querySelector(`input[name="aiMode"][value="${state.aiMode}"]`);
  if(radio)radio.checked=true;
  $('primaryProfileField').hidden=state.aiMode!=='single';
  $('compareNote').hidden=state.aiMode!=='compare';
  $('offlineNote').hidden=state.aiMode!=='offline';
}
function renderLists(){
  const focusedProfile=document.activeElement?.dataset?.profileId,focusedActive=document.activeElement===$('activeProfile');
  const list=$('profilesList');list.replaceChildren();
  const main=$('activeProfile');main.replaceChildren();
  if(!state.profiles.length){
    const empty=document.createElement('div');empty.className='profile-empty';empty.textContent=t('noProfiles');list.append(empty);
  }
  for(const p of state.profiles){
    const choice=document.createElement('option');choice.value=p.id;choice.textContent=p.name||t('unnamed');main.append(choice);
    const button=document.createElement('button');button.type='button';button.className='profile-item'+(p.id===state.editingId?' selected':'');
    button.dataset.profileId=p.id;
    button.setAttribute('aria-pressed',String(p.id===state.editingId));
    button.title=t('editProfile',{name:p.name});
    const avatar=document.createElement('span');avatar.className='profile-avatar';avatar.textContent=(p.name||p.provider||'A').trim().slice(0,1).toUpperCase();
    const info=document.createElement('span');info.className='profile-info';
    const name=document.createElement('span');name.className='profile-name';name.textContent=p.name||t('unnamed');
    const meta=document.createElement('span');meta.className='profile-meta';
    const provider=providerLabel(p.provider);
    meta.textContent=provider+(p.enabled?' · '+t('compareOn'):' · '+t('compareOff'));
    const model=document.createElement('span');model.className='profile-meta';model.textContent=p.model;
    info.append(name,model,meta);
    button.append(avatar,info);
    if(p.id===state.activeProfileId){const tag=document.createElement('span');tag.className='profile-selection';tag.textContent=t('primary');button.append(tag);}
    button.addEventListener('click',()=>{if(disposed||initialization!=='ready')return;state.editingId=p.id;renderLists();renderEditor();});
    list.append(button);
    if(focusedProfile===p.id)button.focus({preventScroll:true});
  }
  main.value=state.activeProfileId;
  if(focusedActive)main.focus({preventScroll:true});
  main.disabled=!state.profiles.length;
  $('profileCount').textContent=`${state.profiles.length} / ${P.MAX_PROFILES}`;
  $('addProfile').disabled=state.profiles.length>=P.MAX_PROFILES;
}
function setKeyVisibility(visible){
  $('apiKey').type=visible?'text':'password';
  const label=t(visible?'hide':'show');
  $('toggleKey').textContent=label;$('toggleKey').setAttribute('aria-label',label+' API key');
}
function renderEditor(previous){
  const p=editing();renderChoices();invalidateChangedConnection();$('profileEditor').hidden=!p;
  if(!p)return;
  if(p.provider==='custom'||p.endpoint!==P.PRESETS[p.provider].endpoint)$('providerDetails').open=true;
  const changed=field=>!previous||previous.id!==p.id||previous[field]!==p[field];
  for(const [control,field] of [['profileName','name'],['provider','provider'],['endpoint','endpoint'],['model','model'],['apiKey','apiKey'],['responseFormat','responseFormat']]){
    if(changed(field))$(control).value=p[field];
  }
  if(changed('apiKey')||changed('provider'))setKeyVisibility(false);
  if(changed('enabled'))$('enabled').checked=p.enabled;
}
function render(){renderMode();renderLists();renderEditor();}
function addProfile(provider){
  if(disposed||initialization!=='ready')return;
  if(state.profiles.length>=P.MAX_PROFILES){message(t('maxProfiles'),true);return;}
  const p=P.newProfile(provider);
  state.profiles.push(p);state.editingId=p.id;
  if((state.profiles.length===1||provider==='gemini')&&state.aiMode==='offline'){state.aiMode='single';state.activeProfileId=p.id;}
  if(!state.activeProfileId)state.activeProfileId=p.id;
  render();markDirty();
  $('profileEditor').scrollIntoView({behavior:'smooth',block:'nearest'});
}
// All values included in Save must come from a successful configuration read.
const settingsKeys=['aiProfiles','aiMode','activeProfileId','apiKey','model','useAI','uiLanguage','uiTheme','uiBackdropColor','uiBackdropStrength','autoNext'];
let settingsRefresh=0,configurationRevision=0,pendingSettingsRefresh=false;
const legacyKeys=['apiKey','model','useAI'];
function normalizedPreferences(stored){
  return {uiLanguage:I.languages.includes(stored.uiLanguage)?stored.uiLanguage:'en',uiTheme:['light','dark','system'].includes(stored.uiTheme)?stored.uiTheme:'system',uiBackdropColor:SparkAppearance.normalizeColor(stored.uiBackdropColor),uiBackdropStrength:SparkAppearance.normalizeStrength(stored.uiBackdropStrength??SparkAppearance.DEFAULT_STRENGTH),autoNext:stored.autoNext!==false};
}
function storedSnapshot(stored){
  if(!stored||typeof stored!=='object'||Array.isArray(stored)||Object.hasOwn(stored,'aiProfiles')&&!Array.isArray(stored.aiProfiles))throw new Error('Settings read was not valid');
  const config=P.normalizeSettings(stored);
  return {aiProfiles:config.profiles.map(P.sanitizeProfile),aiMode:config.aiMode,activeProfileId:config.activeProfileId,...normalizedPreferences(stored)};
}
function applyGroup(snapshot,group){
  if(group==='providers'){
    const previous=editing();
    state.profiles=snapshot.aiProfiles.map(P.sanitizeProfile);state.aiMode=snapshot.aiMode;state.activeProfileId=snapshot.activeProfileId;
    if(!state.profiles.some(profile=>profile.id===state.editingId))state.editingId=state.activeProfileId||state.profiles[0]?.id||'';
    renderMode();renderLists();renderEditor(previous);return;
  }
  for(const key of groupKeys[group])state[key]=snapshot[key];
  if(group==='language'){
    I.setLanguage(state.uiLanguage);localizeProviders();$('uiLanguage').value=state.uiLanguage;
    renderLists();setKeyVisibility($('apiKey').type==='text');
    document.dispatchEvent(new Event('spark-language-changed'));
  }
  if(group==='theme'){I.setTheme(state.uiTheme);$('uiTheme').value=state.uiTheme;SparkVisualStyle.markThemePreview?.(state.uiTheme);}
  if(group==='wallpaper')colorStudio.set(state.uiBackdropColor,state.uiBackdropStrength);
  if(group==='automation')$('autoNext').checked=state.autoNext;
}
function updateLegacyState(stored){
  expectedModern=Array.isArray(stored.aiProfiles);
  cleanupPending=legacyKeys.some(key=>stored[key]!==undefined);
  legacyMigrationPending=cleanupPending&&!Array.isArray(stored.aiProfiles);
}
async function refreshSavedSettings(){
  if(disposed||initialization!=='ready'||preferencesBusy)return;
  pendingSettingsRefresh=false;
  const revisions={...groupRevisions},refresh=++settingsRefresh;
  try{
    const stored=await chrome.storage.local.get(settingsKeys);
    if(disposed||initialization!=='ready'||refresh!==settingsRefresh)return;
    if(preferencesBusy){pendingSettingsRefresh=true;return;}
    const snapshot=storedSnapshot(stored);
    for(const group of Object.keys(groupKeys)){
      // External data may advance only clean groups, never a newer local draft.
      if(dirtyGroups.has(group)||revisions[group]!==groupRevisions[group])continue;
      if(!groupEqual(baseline,snapshot,group))applyGroup(snapshot,group);
      copyGroup(baseline,snapshot,group);
    }
    if(!dirtyGroups.has('providers')&&revisions.providers===groupRevisions.providers)updateLegacyState(stored);
  }catch{} // A failed read must never introduce defaults or a write.
}
chrome.storage.onChanged?.addListener((changes,area)=>{
  if(area!=='local'||!settingsKeys.some(key=>Object.hasOwn(changes,key)))return;
  configurationRevision++;pendingSettingsRefresh=true;
  if(initialization==='ready'&&!preferencesBusy)return refreshSavedSettings();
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
  if(disposed)return Promise.resolve();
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
      if(disposed)return;
      pendingSettingsRefresh=false;
      baseline=storedSnapshot(stored);updateLegacyState(stored);
      dirtyGroups.clear();conflictGroups.clear();
      for(const group of Object.keys(groupKeys))applyGroup(baseline,group);
      setInitialization('ready');
      state.dirty=false;$('saveState').dataset.i18n='current';$('saveState').textContent=t('current');
      if(retrying)$('save').focus?.();
      // Decorative effects are optional; they cannot invalidate loaded settings.
      try{SparkAppearance.attachGlint();}catch{}
    }catch{
      if(disposed)return;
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
  radio.addEventListener('change',()=>{if(disposed||initialization!=='ready')return;modeChosen=true;state.aiMode=currentMode();renderMode();markDirty();});
}
$('resetAppearance').addEventListener('click',async()=>{
  if(disposed||initialization!=='ready'||preferencesBusy)return;
  setPreferencesBusy(true);
  let committed;
  try{
    state.uiTheme='system';$('uiTheme').value='system';I.setTheme('system');SparkVisualStyle.markThemePreview?.();
    state.uiBackdropColor=SparkAppearance.DEFAULT_COLOR;state.uiBackdropStrength=SparkAppearance.DEFAULT_STRENGTH;
    colorStudio.set(state.uiBackdropColor,state.uiBackdropStrength);
    markDirty('theme');markDirty('wallpaper');
    const revisions={...groupRevisions},request=commitRequest(['theme','wallpaper'],{resetStyle:true});
    const result=await SparkVisualStyle.reset(async()=>{
      if(disposed)throw new Error('Settings window closed');
      committed=await chrome.runtime.sendMessage(request);
      if(!committed?.ok)throw new Error('Settings reset was not committed');
    });
    if(disposed)return;
    if(!result?.ok||!committed?.ok){commitFailure(committed,'appearanceResetFailed');return;}
    acceptCommit(committed,request,revisions);
    message(t('appearanceResetSaved')+(state.dirty?' '+t('settingsOtherEdits'):'')+(cleanupPending?' '+t('settingsCleanupPending'):''),cleanupPending);
  }catch{if(!disposed)commitFailure(committed,'appearanceResetFailed');}
  finally{if(!disposed)await setPreferencesBusy(false);}
});
$('reloadSettings').addEventListener('click',async()=>{
  if(disposed||initialization!=='ready'||preferencesBusy||!conflictGroups.size)return;
  const groups=[...conflictGroups],revisions={...groupRevisions};
  if(!confirm(t('settingsReloadConfirm',{groups:groupLabels(groups)})))return;
  setPreferencesBusy(true);
  try{
    const stored=await chrome.storage.local.get(settingsKeys);
    if(disposed)return;
    const snapshot=storedSnapshot(stored);
    for(const group of groups){
      // A draft changed while this read was pending was not part of the consent.
      if(groupRevisions[group]!==revisions[group])continue;
      copyGroup(baseline,snapshot,group);applyGroup(snapshot,group);
      dirtyGroups.delete(group);conflictGroups.delete(group);
      if(group==='providers')updateLegacyState(stored);
    }
    updateDirtyState();
    message(t(conflictGroups.size?'settingsReloadChanged':'settingsReloaded')+(state.dirty?' '+t('settingsOtherEdits'):''),conflictGroups.size>0);
  }catch{if(!disposed)message(t('settingsReloadFailed'),true);}
  finally{if(!disposed)await setPreferencesBusy(false);}
});
$('uiLanguage').addEventListener('change',()=>{if(disposed||initialization!=='ready')return;state.uiLanguage=$('uiLanguage').value;I.setLanguage(state.uiLanguage);localizeProviders();renderLists();setKeyVisibility($('apiKey').type==='text');document.dispatchEvent(new Event('spark-language-changed'));markDirty('language');});
$('uiTheme').addEventListener('change',()=>{if(disposed||initialization!=='ready')return;state.uiTheme=$('uiTheme').value;I.setTheme(state.uiTheme);SparkVisualStyle.markThemePreview?.();markDirty('theme');});
$('autoNext').addEventListener('change',()=>{if(disposed||initialization!=='ready')return;state.autoNext=$('autoNext').checked;markDirty('automation');});
$('activeProfile').addEventListener('change',()=>{if(disposed||initialization!=='ready')return;state.activeProfileId=$('activeProfile').value;updateAccess();renderLists();markDirty();});
$('useSingle').addEventListener('click',()=>{
  if(disposed||initialization!=='ready'||!editing())return;
  state.aiMode='single';state.activeProfileId=editing().id;
  renderMode();renderLists();markDirty();
});
$('addProfile').addEventListener('click',()=>addProfile($('newProvider').value));
$('removeProfile').addEventListener('click',()=>{
  if(disposed||initialization!=='ready')return;
  const p=editing();if(!p)return;
  if(!confirm(t('deleteAsk',{name:p.name})))return;
  state.profiles=state.profiles.filter(x=>x.id!==p.id);
  if(state.activeProfileId===p.id)state.activeProfileId=state.profiles[0]?.id||'';
  state.editingId=state.profiles[0]?.id||'';render();markDirty();
});
$('provider').addEventListener('change',()=>{if(disposed||initialization!=='ready')return;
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
    if(disposed||initialization!=='ready')return;
    const p=editing();if(!p)return;
    const field=name==='profileName'?'name':name;
    const value=name==='enabled'?$('enabled').checked:$(name).value;
    if(name==='endpoint' && p.apiKey){
      // A blank or incomplete URL also ends the old credential's association.
      let sameOrigin=false;
      try{sameOrigin=new URL(p.endpoint).origin===new URL(value).origin;}catch{}
      if(!sameOrigin){
        p.apiKey='';$('apiKey').value='';setKeyVisibility(false);
        message(t('serverChanged'));
      }
    }
    p[field]=value;
    // Activate the first free starter when the user supplies their own key.
    if(name==='apiKey'&&value.trim()&&p.id==='starter-free'&&p.provider==='gemini'&&
       !expectedModern&&!modeChosen&&state.aiMode==='offline'&&state.profiles.length===1&&
       p.endpoint===P.PRESETS.gemini.endpoint&&P.modelChoices('gemini').includes(p.model)&&!paidGemini(p.provider,p.model)){
      state.aiMode='single';state.activeProfileId=p.id;renderMode();renderLists();
    }
    invalidateChangedConnection();
    if(name==='model')highlightModel();
    if(name==='endpoint'||name==='apiKey')resetDiscovery();
    if(name==='endpoint')updateAccess();
    if(name==='profileName'||name==='model')renderLists();
    markDirty();
  });
}
$('toggleKey').addEventListener('click',()=>{
  if(disposed||initialization!=='ready')return;
  setKeyVisibility($('apiKey').type==='password');
});
$('testConnection').addEventListener('click',async()=>{
  if(disposed||initialization!=='ready'||connectionPending)return;
  const button=$('testConnection'),status=$('connectionStatus');
  const revision=++connectionRevision;
  connectionProfile=connectionKey(editing());connectionPending=true;
  const current=()=>!disposed&&revision===connectionRevision&&connectionProfile===connectionKey(editing());
  button.disabled=true;status.textContent=t('connectionTesting');
  try {
    const draft=editing();
    if(!draft?.model.trim()){status.textContent=t('modelNeeded');return;}
    let server;
    try{server=P.validateEndpoint(draft.endpoint);}catch{status.textContent=t('badServer');return;}
    if(!draft.apiKey.trim()&&draft.provider!=='ollama'&&!['localhost','127.0.0.1'].includes(server.hostname)){
      status.textContent=t('keyNeeded');return;
    }
    const profile=P.validateProfile(draft);
    // Request permission from the user click, and test only this detached profile.
    const granted=await chrome.permissions.request({origins:[P.originPattern(profile.endpoint)]});
    if(!current())return;
    if(!granted){status.textContent=t('permissionsDenied');return;}
    const result=await chrome.runtime.sendMessage({type:'SPARK_TEST_PROVIDER',profile});
    const codes=['authFailed','notFound','limited','timedOut','offlineServer'];
    if(current())status.textContent=t(result?.ok?'connectionConnected':codes.includes(result?.code)?result.code:'connectionFailed');
  }catch{if(current())status.textContent=t('connectionFailed');}
  finally{if(current()){connectionPending=false;button.disabled=false;}}
});
function settingsSnapshot(){
  return {aiProfiles:state.profiles.map(P.sanitizeProfile),aiMode:state.aiMode,activeProfileId:state.activeProfileId,uiLanguage:state.uiLanguage,uiTheme:state.uiTheme,uiBackdropColor:state.uiBackdropColor,uiBackdropStrength:state.uiBackdropStrength,autoNext:state.autoNext};
}
function commitRequest(groups,{migrateLegacy=false,cleanupLegacy=false,resetStyle=false}={}){
  const required=new Set(groups),expected={},snapshot={},draft=settingsSnapshot();
  if(migrateLegacy||cleanupLegacy)required.add('providers');
  for(const group of required){copyGroup(expected,baseline,group);copyGroup(snapshot,draft,group);}
  return {type:'SPARK_SETTINGS_COMMIT',groups:[...groups],expected,snapshot,migrateLegacy,cleanupLegacy,resetStyle,expectedModern};
}
$('save').addEventListener('click',async()=>{
  if(disposed||initialization!=='ready'||preferencesBusy)return;
  untouchedDraft=null;
  const groups=[...dirtyGroups],revisions={...groupRevisions};
  if(!groups.length&&!legacyMigrationPending&&!cleanupPending){message(t('settingsNoChanges'));return;}
  const request=commitRequest(groups,{migrateLegacy:legacyMigrationPending,cleanupLegacy:cleanupPending}),snapshot=request.snapshot;
  let failureMessage=t('settingsSaveFailed');
  setPreferencesBusy(true);
  try {
    if(groups.includes('providers')||request.migrateLegacy){
      const selected=P.selectedProfiles({profiles:snapshot.aiProfiles,aiMode:snapshot.aiMode,activeProfileId:snapshot.activeProfileId});
      if(snapshot.aiMode!=='offline'&&!selected.length){failureMessage=t('noAPISelected');throw new Error('No profile selected');}
      if(snapshot.aiMode==='compare'&&selected.length<2){failureMessage=t('compareNeedsTwo');throw new Error('Not enough profiles');}
      for(const profile of selected)P.validateProfile(profile);
      const origins=[...new Set(selected.map(profile=>P.originPattern(profile.endpoint)))];
      // This must stay in the original click before the first awaited operation.
      if(origins.length){
        const granted=await chrome.permissions.request({origins});
        if(!granted){failureMessage=t('permissionsDenied');throw new Error('Endpoint permission denied');}
      }
    }
    if(disposed)return;
    const result=await chrome.runtime.sendMessage(request);
    if(disposed)return;
    if(!result?.ok){commitFailure(result);return;}
    acceptCommit(result,request,revisions);
    const savedMessage=t('saved')+(state.dirty?' '+t('settingsOtherEdits'):'');
    message(result.cleanupFailed?`${savedMessage} ${t('settingsCleanupPending')}`:savedMessage,!!result.cleanupFailed);
  }catch{if(!disposed)message(failureMessage,true);}
  finally{if(!disposed)await setPreferencesBusy(false);}
});
for(const link of document.querySelectorAll('[data-nav]')){
  link.addEventListener('click',()=>{
    document.querySelectorAll('[data-nav]').forEach(a=>a.classList.toggle('is-active',a===link));
  });
}
initialize().catch(()=>{});
