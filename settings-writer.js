/* Settings-only transactions, owned by the background worker after dispatch.
 * No DOM, provider requests, or persistent transaction metadata. */
(function(root){
  'use strict';
  const P=root.SparkProviders;
  const GROUPS=Object.freeze({
    providers:['aiProfiles','aiMode','activeProfileId'],
    language:['uiLanguage'],theme:['uiTheme'],
    wallpaper:['uiBackdropColor','uiBackdropStrength'],automation:['autoNext']
  });
  const KEYS=Object.values(GROUPS).flat();
  const LEGACY_KEYS=['apiKey','model','useAI'];
  const REQUEST_KEYS=['type','groups','expected','snapshot','expectedModern','migrateLegacy','cleanupLegacy','resetStyle'];
  const PROFILE_KEYS=['id','name','provider','endpoint','model','apiKey','responseFormat','enabled'];
  const failure=(error,groups=[])=>({ok:false,error,groups});
  function record(value){
    if(value===null||typeof value!=='object'||Array.isArray(value)||Object.prototype.toString.call(value)!=='[object Object]')return false;
    const prototype=Object.getPrototypeOf(value);
    return prototype===null||Object.getPrototypeOf(prototype)===null&&Object.hasOwn(prototype,'constructor')&&prototype.constructor.name==='Object';
  }
  const onlyKeys=(value,keys)=>record(value)&&Object.keys(value).every(key=>keys.includes(key));
  function validProfiles(profiles){
    if(!Array.isArray(profiles)||profiles.length>P.MAX_PROFILES)return false;
    const ids=new Set();
    return profiles.every(profile=>{
      if(!onlyKeys(profile,PROFILE_KEYS)||PROFILE_KEYS.some(key=>!Object.hasOwn(profile,key)))return false;
      if(PROFILE_KEYS.filter(key=>key!=='enabled').some(key=>typeof profile[key]!=='string')||typeof profile.enabled!=='boolean')return false;
      if(!profile.id||profile.id.length>80||ids.has(profile.id)||!Object.hasOwn(P.PRESETS,profile.provider)||!P.FORMATS.includes(profile.responseFormat))return false;
      ids.add(profile.id);return true;
    });
  }
  function validFields(values){
    if(!onlyKeys(values,KEYS))return false;
    for(const [key,value] of Object.entries(values)){
      if(key==='aiProfiles'){if(!validProfiles(value))return false;}
      else if(key==='aiMode'){if(!P.AI_MODES.includes(value))return false;}
      else if(key==='activeProfileId'){if(typeof value!=='string'||value.length>80)return false;}
      else if(key==='uiLanguage'){if(!['en','vi','zh-CN','zh-TW'].includes(value))return false;}
      else if(key==='uiTheme'){if(!['light','dark','system'].includes(value))return false;}
      else if(key==='uiBackdropColor'){if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))return false;}
      else if(key==='uiBackdropStrength'){if(!Number.isInteger(value)||value<0||value>100)return false;}
      else if(key==='autoNext'&&typeof value!=='boolean')return false;
    }
    if(Object.hasOwn(values,'aiProfiles')&&Object.hasOwn(values,'activeProfileId')){
      if(values.aiProfiles.length?!values.aiProfiles.some(p=>p.id===values.activeProfileId):values.activeProfileId!=='')return false;
    }
    return true;
  }
  function canonical(stored){
    const providers=P.normalizeSettings(stored);
    const color=stored.uiBackdropColor;
    const strength=Number(stored.uiBackdropStrength??65);
    return {aiProfiles:providers.profiles.map(P.sanitizeProfile),aiMode:providers.aiMode,activeProfileId:providers.activeProfileId,
      uiLanguage:['en','vi','zh-CN','zh-TW'].includes(stored.uiLanguage)?stored.uiLanguage:'en',
      uiTheme:['light','dark','system'].includes(stored.uiTheme)?stored.uiTheme:'system',
      uiBackdropColor:typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color.trim())?color.trim().toLowerCase():'#90adce',
      uiBackdropStrength:Number.isFinite(strength)?Math.min(100,Math.max(0,Math.round(strength))):65,
      autoNext:stored.autoNext!==false};
  }
  const sameGroup=(left,right,group)=>GROUPS[group].every(key=>JSON.stringify(left[key])===JSON.stringify(right[key]));
  function parseRequest(request){
    if(!onlyKeys(request,REQUEST_KEYS)||request.type!=='SPARK_SETTINGS_COMMIT'||!Array.isArray(request.groups)||
       request.groups.some(group=>typeof group!=='string'||!Object.hasOwn(GROUPS,group))||new Set(request.groups).size!==request.groups.length||
       !validFields(request.expected)||!validFields(request.snapshot))return null;
    for(const flag of ['expectedModern','migrateLegacy','cleanupLegacy','resetStyle'])if(Object.hasOwn(request,flag)&&typeof request[flag]!=='boolean')return null;
    const groups=[...request.groups];
    const providerBaseline=groups.includes('providers')||request.migrateLegacy||request.cleanupLegacy;
    const required=[...groups,...(providerBaseline?['providers']:[])];
    if(providerBaseline&&typeof request.expectedModern!=='boolean')return null;
    if(required.some(group=>GROUPS[group].some(key=>!Object.hasOwn(request.expected,key)||!Object.hasOwn(request.snapshot,key))))return null;
    if(request.migrateLegacy&&request.expectedModern)return null;
    const expected=canonical(request.expected),snapshot=canonical(request.snapshot);
    if(request.migrateLegacy&&!groups.includes('providers')&&!sameGroup(expected,snapshot,'providers'))return null;
    if(request.resetStyle&&(groups.length!==2||!groups.includes('theme')||!groups.includes('wallpaper')||request.migrateLegacy||request.cleanupLegacy||snapshot.uiTheme!=='system'||snapshot.uiBackdropColor!=='#90adce'||snapshot.uiBackdropStrength!==65))return null;
    return {groups,expected,snapshot,expectedModern:request.expectedModern,migrateLegacy:request.migrateLegacy===true,cleanupLegacy:request.cleanupLegacy===true,resetStyle:request.resetStyle===true};
  }
  async function providerAllowed(snapshot){
    try{
      const selected=P.selectedProfiles({profiles:snapshot.aiProfiles,aiMode:snapshot.aiMode,activeProfileId:snapshot.activeProfileId});
      if(snapshot.aiMode!=='offline'&&!selected.length||snapshot.aiMode==='compare'&&selected.length<2)return false;
      for(const profile of selected)P.validateProfile(profile);
      const origins=[...new Set(selected.map(profile=>P.originPattern(profile.endpoint)))];
      return !origins.length||await chrome.permissions.contains({origins});
    }catch{return false;}
  }
  async function commit(request){
    // Capture all caller input before the first await. Chrome messages are cloned,
    // and this canonical copy also makes queued in-process calls immutable.
    const operation=parseRequest(request);
    if(!operation)return failure('invalid');
    if(!root.navigator?.locks?.request)return failure('unavailable');
    try{
      return await root.navigator.locks.request('studymate-settings-write',async()=>{
        if(chrome.storage.local.setAccessLevel)await chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
        const stored=await chrome.storage.local.get([...KEYS,...LEGACY_KEYS]);
        if(!record(stored)||Object.hasOwn(stored,'aiProfiles')&&!Array.isArray(stored.aiProfiles))return failure('storage');
        const latest=canonical(stored),modern=Array.isArray(stored.aiProfiles);
        const {groups,expected,snapshot}=operation;
        const migrate=operation.migrateLegacy&&!modern;
        const writtenGroups=[...groups];
        if(migrate&&!writtenGroups.includes('providers'))writtenGroups.push('providers');
        const conflicts=writtenGroups.filter(group=>!sameGroup(latest,expected,group)||group==='providers'&&modern!==operation.expectedModern);
        if(conflicts.length)return failure('conflict',conflicts);
        const writesProviders=writtenGroups.includes('providers');
        if(writesProviders&&!await providerAllowed(snapshot))return failure('invalid',['providers']);
        const patch={};
        for(const group of writtenGroups)for(const key of GROUPS[group])patch[key]=snapshot[key];
        if(operation.resetStyle)patch.uiVisualStyle='liquid-glass';
        // No second writer may check its baseline until this persistence settles.
        if(Object.keys(patch).length)await chrome.storage.local.set(patch);
        let cleanupFailed=false;
        if((writesProviders||operation.cleanupLegacy)&&LEGACY_KEYS.some(key=>Object.hasOwn(stored,key))){
          // Cleanup-only retries cannot act on an unrelated newer provider state.
          const cleanupSafe=writesProviders||modern&&operation.expectedModern&&sameGroup(latest,expected,'providers');
          if(cleanupSafe){try{await chrome.storage.local.remove(LEGACY_KEYS);}catch{cleanupFailed=true;}}
          else cleanupFailed=true;
        }
        return {ok:true,writtenGroups,cleanupFailed,migrated:writesProviders&&!modern};
      });
    }catch{return failure('storage');}
  }
  root.StudyMateSettingsWriter=Object.freeze({commit});
})(typeof self!=='undefined'?self:globalThis);
