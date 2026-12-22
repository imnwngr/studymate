/* Presentation state only. Exercise state and provider settings are never read here. */
(() => {
  'use strict';
  const STYLES=Object.freeze(['liquid-glass','editorial-studio','signal-instrument','paper-atelier']);
  const normalize=value=>STYLES.includes(value)?value:STYLES[0];
  const root=document.documentElement;
  const cacheKey='spark.visual-style';
  let selected=STYLES[0], writes=Promise.resolve(),pendingWrites=0;
  let selectionRevision=0,refreshRevision=0,themeRevision=0;
  let resetFailed=false;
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
  function announce(key){const node=document.getElementById('styleSaveStatus');if(node)node.textContent=key?(globalThis.SparkI18n?.t(key)||key):'';}
  async function refreshStyle(revision=selectionRevision){
    const refresh=++refreshRevision;
    try{
      const stored=await chrome.storage.local.get(['uiVisualStyle']);
      if(revision===selectionRevision&&refresh===refreshRevision&&!pendingWrites)apply(stored.uiVisualStyle);
    }catch{} // Keep the preview if authoritative storage is temporarily unavailable.
  }
  function persist(patch,kind='style'){
    const revision=++selectionRevision;
    announce(resetFailed?'appearanceResetFailed':'');
    pendingWrites++;
    // Every appearance selection, including reset, shares this ordered queue.
    writes=writes.catch(()=>{}).then(()=>chrome.storage.local.set(patch)).finally(()=>{pendingWrites--;});
    async function finish(ok){
      // Every caller receives its own outcome, even after another selection.
      if(kind==='reset')resetFailed=!ok;
      if(revision===selectionRevision){
        await refreshStyle(revision);
        if(revision===selectionRevision)announce(resetFailed?'appearanceResetFailed':ok?(kind==='reset'?'appearanceResetSaved':'styleSaved'):'styleSaveFailed');
      }
      return {ok,kind};
    }
    return writes.then(()=>finish(true),()=>finish(false));
  }
  function save(value){
    // Keep rapid selections visible while their queued writes finish.
    return persist({uiVisualStyle:apply(value)});
  }
  async function reset(){
    themeRevision++;
    apply(STYLES[0]);
    return persist({uiVisualStyle:STYLES[0],uiTheme:'system',uiBackdropColor:'#90adce',uiBackdropStrength:65},'reset');
  }
  function markThemePreview(){themeRevision++;}
  function clearResetFailure(){if(resetFailed){resetFailed=false;announce('');}}
  try{apply(localStorage.getItem(cacheKey));root.dataset.theme=mode(localStorage.getItem(modeKey));}catch{apply(STYLES[0]);}
  const initialTheme=root.dataset.theme,initialThemeRevision=themeRevision;
  const ready=(async()=>{
    const revision=selectionRevision,refresh=++refreshRevision;
    try{
      const stored=await chrome.storage.local.get(['uiVisualStyle','uiTheme']);
      if(revision===selectionRevision&&refresh===refreshRevision)apply(stored.uiVisualStyle);
      if(themeRevision===initialThemeRevision&&root.dataset.theme===initialTheme){root.dataset.theme=mode(stored.uiTheme);cacheMode(stored.uiTheme);}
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
    if(changes.uiTheme)cacheMode(changes.uiTheme.newValue);
    // Read current storage, since an event may arrive after a newer write.
    if(changes.uiVisualStyle&&!pendingWrites)return refreshStyle();
  });
  globalThis.SparkVisualStyle={STYLES,normalize,apply,save,reset,ready,markThemePreview,clearResetFailure};
})();
