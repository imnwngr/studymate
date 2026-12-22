/* Presentation state only. Exercise state and provider settings are never read here. */
(() => {
  'use strict';
  const STYLES=Object.freeze(['liquid-glass','editorial-studio','signal-instrument','paper-atelier']);
  const normalize=value=>STYLES.includes(value)?value:STYLES[0];
  const root=document.documentElement;
  const cacheKey='spark.visual-style';
  let selected=STYLES[0], writes=Promise.resolve(),pendingWrites=0;
  let selectionRevision=0,refreshRevision=0,themeRevision=0;
  let resetFailed=false,styleFailed=false,themeOwned=false,themeRefreshRevision=0;
  let persistedStyle=STYLES[0];
  const modeKey='spark.appearance-mode';
  const MODES=Object.freeze(['light','dark','system']);
  const mode=value=>MODES.includes(value)?value:'system';
  function cacheMode(value){try{localStorage.setItem(modeKey,mode(value));}catch{}}
  function apply(value){
    selected=normalize(value);root.dataset.visualStyle=selected;
    try{localStorage.setItem(cacheKey,selected);}catch{}
    for(const radio of document.querySelectorAll('input[name="uiVisualStyle"]'))radio.checked=radio.value===selected;
    return selected;
  }
  function announce(key){
    const node=document.getElementById('styleSaveStatus');
    if(node)node.textContent=key?[].concat(key).map(value=>globalThis.SparkI18n?.t(value)||value).join(' '):'';
  }
  async function refreshStyle(revision=selectionRevision){
    const refresh=++refreshRevision;
    try{
      const stored=await chrome.storage.local.get(['uiVisualStyle']);
      if(revision===selectionRevision&&refresh===refreshRevision&&!pendingWrites){persistedStyle=normalize(stored.uiVisualStyle);apply(persistedStyle);}
    }catch{
      if(revision===selectionRevision&&refresh===refreshRevision&&!pendingWrites)apply(persistedStyle);
    } // A failed read must not cache an unsuccessful preview as a saved choice.
  }
  function editingReady(){return !root.dataset.settingsState||root.dataset.settingsState==='ready';}
  async function refreshTheme(){
    const refresh=++themeRefreshRevision,revision=themeRevision,previous=root.dataset.theme;
    try{
      const stored=await chrome.storage.local.get(['uiTheme']);
      if(refresh!==themeRefreshRevision)return;
      cacheMode(stored.uiTheme);
      if(!themeOwned&&revision===themeRevision&&root.dataset.theme===previous)root.dataset.theme=mode(stored.uiTheme);
    }catch{}
  }
  function persist(patch,kind='style',commit){
    const revision=++selectionRevision;
    announce(resetFailed?'appearanceResetFailed':'');
    pendingWrites++;
    // Every appearance selection, including reset, shares this ordered queue.
    writes=writes.catch(()=>{}).then(async()=>{
      if(kind==='reset'){
        // The settings owner coordinates overlapping writes across windows.
        if(typeof commit!=='function')throw Error('Appearance reset requires a coordinated settings writer.');
        await commit(Object.freeze({...patch}));
      }else await chrome.storage.local.set(patch);
      persistedStyle=normalize(patch.uiVisualStyle);
    }).finally(()=>{pendingWrites--;});
    async function finish(ok){
      // Every caller receives its own outcome, even after another selection.
      if(kind==='reset'){resetFailed=!ok;if(ok)styleFailed=false;}
      else styleFailed=!ok;
      // A successful reset receipt may be older than another window's Save.
      // Refresh outside the write queue so this read cannot hold later writes.
      const themeRefresh=kind==='reset'&&ok?refreshTheme():null;
      if(revision===selectionRevision){
        await refreshStyle(revision);
        if(themeRefresh)await themeRefresh;
        if(revision===selectionRevision)announce(resetFailed?(kind==='style'&&!ok?['appearanceResetFailed','styleSaveFailed']:'appearanceResetFailed'):ok?(kind==='reset'?'appearanceResetSaved':'styleSaved'):'styleSaveFailed');
      }else if(themeRefresh)await themeRefresh;
      return {ok,kind};
    }
    return writes.then(()=>finish(true),()=>finish(false));
  }
  function save(value){
    if(!editingReady()){apply(selected);return Promise.resolve({ok:false,kind:'style'});}
    // Keep rapid selections visible while their queued writes finish.
    return persist({uiVisualStyle:apply(value)});
  }
  async function reset(commit){
    if(!editingReady())return {ok:false,kind:'reset'};
    themeRevision++;themeRefreshRevision++;
    apply(STYLES[0]);
    return persist({uiVisualStyle:STYLES[0],uiTheme:'system',uiBackdropColor:'#90adce',uiBackdropStrength:65},'reset',commit);
  }
  function markThemePreview(persistedTheme){
    themeRevision++;themeOwned=true;
    // Only guarded authoritative reads pass a value; ordinary previews never cache.
    if(persistedTheme!==undefined){themeRefreshRevision++;cacheMode(persistedTheme);}
  }
  function clearResetFailure(){if(resetFailed){resetFailed=false;announce(styleFailed&&!pendingWrites?'styleSaveFailed':'');}}
  try{apply(localStorage.getItem(cacheKey));root.dataset.theme=mode(localStorage.getItem(modeKey));}catch{apply(STYLES[0]);}
  persistedStyle=selected;
  const initialTheme=root.dataset.theme,initialThemeRevision=themeRevision,initialThemeRefresh=themeRefreshRevision;
  const ready=(async()=>{
    const revision=selectionRevision,refresh=++refreshRevision;
    try{
      const stored=await chrome.storage.local.get(['uiVisualStyle','uiTheme']);
      if(revision===selectionRevision&&refresh===refreshRevision){persistedStyle=normalize(stored.uiVisualStyle);apply(persistedStyle);}
      if(themeRefreshRevision===initialThemeRefresh&&themeRevision===initialThemeRevision&&root.dataset.theme===initialTheme){root.dataset.theme=mode(stored.uiTheme);cacheMode(stored.uiTheme);}
    }catch{}
  })();
  document.addEventListener('DOMContentLoaded',()=>{
    apply(selected);
    // Bind immediately: a slow storage read must not swallow a user's choice.
    for(const radio of document.querySelectorAll('input[name="uiVisualStyle"]'))radio.addEventListener('change',()=>{if(radio.checked)save(radio.value);});
    return ready;
  });
  chrome.storage.onChanged?.addListener((changes,area)=>{
    if(area!=='local')return;
    // Events can arrive late; retrieve authoritative values, never cache their payload.
    const refreshes=[];
    if(changes.uiTheme)refreshes.push(refreshTheme());
    if(changes.uiVisualStyle&&!pendingWrites)refreshes.push(refreshStyle());
    return Promise.all(refreshes);
  });
  globalThis.SparkVisualStyle={STYLES,normalize,apply,save,reset,ready,markThemePreview,clearResetFailure};
})();
