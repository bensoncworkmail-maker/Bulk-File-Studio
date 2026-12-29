'use strict';
(() => {
 const root=document.getElementById('prompt-builder-root'),model=window.promptBuilderModel,api=window.promptBuilderAPI;
 if(!root||!api)return;
 const mode=root.dataset.mode,quick=mode==='quick';
 let mounted=false,loading,arrange;
 function prepare(){
  if(!mounted)mount();
  return loading;
 }
 function mount(){
  if(mounted){arrange?.();return;}
  root.dataset.theme=document.documentElement.dataset.theme||'light';
  mounted=true;
  // Read concurrently with DOM construction. Never expose defaults as a live frame.
  root.setAttribute('aria-busy','true');
  const skeleton=setTimeout(()=>root.classList.add('pb-loading'),160);
  const read=async()=>api.get();
  const initialRead=read();
  window.promptBuilderView.render(root);
  const $=id=>root.querySelector('#pb-'+id);
  const commandKey=navigator.platform.startsWith('Mac')?'⌘':'Ctrl';
  const actions=Array.from(root.querySelectorAll('[data-export]'));
  const groups=root.querySelectorAll('[data-view-group]');
  const fieldFeedback={
   objective:['填寫任務目標後即可複製或匯出。','前往目標'],
   gitUrl:['請先修正 Git 儲存庫網址。','前往網址'],
   gitBase:['請先修正 PR 目標分支。','前往分支']
  };
  const pending=new Map(),pendingGroups=new Map(),earlyChanges=[];
  let viewGroups=model.normalizeViewGroups();
  let state=model.defaultState(),draft=state,library=[],preferences={autosave:false,theme:null};
  let rules=[],ruleBusy=false,ruleError=false;
  let appTheme=root.dataset.theme,revision=-1,issue='',migrating=false,noticeTimer,ready=false,closing=false;
  let fixField=null,rememberedGitUrl=null,savingGitUrl=false,savingTemplate=false,templateId=null;
  root.inert=true;
  const layout=window.promptBuilderLayout.mount(root,{
   notice,save:async(type,value)=>{
    const updated=await api.update({type,value:{mode,...value}});
    if(updated)received(updated);
   }
  });

  function notice(message){
   const status=$('notice');
   status.textContent=message;
   status.hidden=false;
   clearTimeout(noticeTimer);
   noticeTimer=setTimeout(()=>status.hidden=true,3500);
  }
  function refresh(){
   const hasObjective=Boolean(state.objective.trim());
   $('pending-goal').hidden=hasObjective;
   const validUrl=model.gitUrl(state)!==null,validBase=model.gitBase(state)!==null,valid=validUrl&&validBase;
   const text=model.generate(state,rules);
   if($('preview').value!==text)$('preview').value=text;
   $('char-count').textContent=text.length.toLocaleString()+' 字元';
   $('task-length').textContent=state.objective.length.toLocaleString()+' 字元';
   const tags=[state.language==='zh'?'繁體中文':'English',state.format==='structured'?'Markdown':'精簡文字',
    ...Array.from(root.querySelectorAll('[data-delivery][aria-pressed="true"]'),x=>x.textContent.trim())];
   if(state.deliverables.length>tags.length-2)tags.push('共 '+state.deliverables.length+' 項交付');
   const bar=$('output-tags');
   if(bar.dataset.value!==tags.join('|')){
    bar.dataset.value=tags.join('|');
    bar.replaceChildren(...tags.map(text=>{const badge=document.createElement('span');badge.textContent=text;return badge;}));
   }
   describeImpact();
   $('output-summary').textContent=(state.language==='zh'?'繁體中文':'English')+' · '+
    (state.format==='structured'?'Markdown 分段':'精簡文字');
   $('validation-count').textContent=state.validation.length+' 項';
   $('deliverables-count').textContent=state.deliverables.length+' 項';
   $('git-field').hidden=!state.deliverables.includes('git');
   $('git-merge-hint').hidden=!state.gitMerge;
   $('git-error').hidden=validUrl;
   $('gitUrl').setAttribute('aria-invalid',String(!validUrl));
   $('git-base-error').hidden=validBase;
   $('gitBase').setAttribute('aria-invalid',String(!validBase));
   refreshGitMemory();
   for(const control of [$('copy'),...actions])control.disabled=!hasObjective||!valid||ruleBusy||ruleError;
   const includeTask=$('include-task').checked;
   const available=!savingTemplate&&valid&&(!includeTask||hasObjective);
   $('save-template').disabled=!available||!$('template-name').value.trim();
   $('replace-template').disabled=!available||!selectedTemplate();
   for(const id of ['apply-template','delete-template'])$(id).disabled=savingTemplate||!selectedTemplate();
   const help=$('template-help'),helpText=!valid?'請先修正 Git 儲存庫網址或 PR 目標分支。':
    includeTask?(hasObjective?'會一併儲存目前的任務目標與具體需求。':'請先填寫任務目標，以便一併儲存任務文字。'):
    '預設只儲存設定，套用時會保留目前的任務目標與具體需求。';
   if(help.textContent!==helpText)help.textContent=helpText;
   const conflict=state.principles.includes('minimal')&&state.deliverables.some(item=>['zip','git','version'].includes(item));
   const status=$('preview-notice'),action=$('fix-field');
   fixField=!hasObjective?'objective':!validUrl?'gitUrl':!validBase?'gitBase':null;
   const feedback=fieldFeedback[fixField];
   const statusText=ruleBusy?'正在讀取規範，完成後即可檢查輸出。':ruleError?'讀取規範失敗，請重新載入或移除有問題的規範。':feedback?.[0]??(conflict?'「只分析，不修改」與目前選取的交付項目可能衝突。':'可按 '+commandKey+'+Enter 複製提示詞。');
   status.classList.toggle('pb-warning',ruleError||fixField==='gitUrl'||fixField==='gitBase'||(!fixField&&conflict));
   if(status.textContent!==statusText)status.textContent=statusText;
   action.hidden=ruleBusy||ruleError||!fixField;
   if(feedback&&action.textContent!==feedback[1])action.textContent=feedback[1];
  }

  function refreshGitMemory(){
   const matches=rememberedGitUrl!==null&&state.gitUrl.trim()===rememberedGitUrl;
   const remember=$('remember-git'),use=$('use-remembered-git'),forget=$('forget-git');
   if((document.activeElement===use&&matches)||
      (rememberedGitUrl===null&&[use,forget].includes(document.activeElement)))$('gitUrl').focus();
   remember.textContent=rememberedGitUrl&&!matches?'更新記住的網址':'記住網址';
   remember.setAttribute('aria-disabled',String(matches||savingGitUrl));
   forget.setAttribute('aria-disabled',String(savingGitUrl));
   use.hidden=!rememberedGitUrl||matches;
   forget.hidden=!rememberedGitUrl;
   const message=matches?'已在這部裝置記住此網址。':
    rememberedGitUrl?'已有記住的網址，可直接帶入。':'可在這部裝置記住一個常用網址。';
   const status=$('git-memory-status');
   if(status.textContent!==message)status.textContent=message;
  }
  async function saveGitMemory(value){
   if(savingGitUrl)return;
   savingGitUrl=true;
   refreshGitMemory();
   try{
    await api.update({type:'remember-git-url',value});
   }catch(error){
    notice(String(error.message||error));
   }finally{
    savingGitUrl=false;
    refreshGitMemory();
   }
  }
  function sync(){
   for(const field of [...Object.keys(model.fields),'language','format','preset']){
    const value=field==='preset'?state.presetChoice??state.preset:state[field];
    if($(field).value!==value)$(field).value=value;
   }
   for(const checkbox of root.querySelectorAll('[data-group]'))checkbox.checked=state[checkbox.dataset.group].includes(checkbox.value);
   for(const control of root.querySelectorAll('[data-delivery]')){
    const id=control.dataset.delivery;
    const active=id==='zip'?state.deliverables.includes('zip'):state.deliverables.includes('git')&&state.gitMerge===(id==='git-merge');
    control.setAttribute('aria-pressed',String(active));
   }
   for(const control of root.querySelectorAll('[data-visual]'))control.setAttribute('aria-pressed',String(state.deliverables.includes(control.dataset.visual)));
   $('autosave').checked=preferences.autosave;
   root.dataset.theme=preferences.theme||appTheme;
   $('theme').textContent=root.dataset.theme==='light'?'使用深色主題':'使用淺色主題';
   const storage=$('storage-status'),storageMessage=issue||(preferences.autosave?'草稿會儲存在這部裝置。':'草稿在結束程式時清除。');
   storage.textContent=storageMessage;
   storage.toggleAttribute('data-issue',Boolean(issue));
   $('autosave').parentElement.title=storageMessage;
   refresh();
  }
  function renderDraft(){
   state=Object.assign({},draft,...pending.values());
   sync();
  }
  function received(change){
   if(!ready){earlyChanges.push(change);return;}
   if(change.revision<=revision)return;
   revision=change.revision;
   issue=change.issue;
   if(change.id)pending.delete(change.id);
   if(change.library){
    library=change.library;
    renderLibrary();
   }
   if(change.preferences)preferences=change.preferences;
   if(Object.hasOwn(change,'rememberedGitUrl'))rememberedGitUrl=change.rememberedGitUrl;
   if(change.viewAppearance)layout.set(change.viewAppearance[mode]);
   if(change.viewGroups){
    viewGroups=change.viewGroups;
    syncGroups();
   }
   if(change.draft)draft={...draft,...change.draft};
   renderDraft();
  }
  const showPreview=!quick&&window.promptLibrary?.mount(root,text=>{
   if(!appendField('req',text))return false;
   focusEditor('req');
   return true;
  });
  function pane(name){
   if(!quick&&(name==='preview'||root.dataset.resource))showPreview?.();
   if(root.dataset.pane===name)return;
   root.dataset.pane=name;
   if(quick&&name==='templates'){
    root.querySelector('[data-view-group="templates"]').open=true;
    $('preview-pane').scrollTop=0;
   }
   root.querySelector('.pb-layout').scrollTop=0;
   for(const control of root.querySelectorAll('[data-pane]'))control.setAttribute('aria-pressed',String(control.dataset.pane===name));
  }
  function syncGroups(){
   for(const group of groups){
    const key=group.dataset.viewGroup;
    const change=pendingGroups.get(key);
    if((showPreview&&!group.hidden||quick&&root.dataset.pane==='templates')&&key==='templates')continue;
    group.open=change?.open??model.isGroupOpen(viewGroups,mode,key);
   }
  }
  async function toggleGroup(group){
   const key=group.dataset.viewGroup,open=!group.open;
   const change={open};
   pendingGroups.set(key,change);
   group.open=open;
   try{
    const updated=await api.update({type:'view-group',value:{mode,key,open}});
    if(updated)received(updated);
   }catch(error){
    notice(String(error.message||error));
   }finally{
    if(pendingGroups.get(key)===change)pendingGroups.delete(key);
    syncGroups();
   }
  }
  async function edit(next){
   const patch=Object.fromEntries(Object.keys(state).filter(key=>next[key]!==state[key]).map(key=>[key,next[key]]));
   if(!Object.keys(patch).length)return true;
   const id=crypto.randomUUID();
   pending.set(id,patch);
   renderDraft();
   try{
    await api.update({type:'draft',value:patch,id});
    return true;
   }catch(error){
    pending.delete(id);
    renderDraft();
    notice(String(error.message||error));
    return false;
   }
  }
  function appendField(id,value){
   const next=[state[id],value].filter(Boolean).join('\n');
   if(next.length>model.fields[id]){
    notice('欄位字數已達上限，請先縮短內容。');
    return false;
   }
   edit({...state,[id]:next});
   return true;
  }
  function usePreset(id){
   const next=model.applyPreset(state,id);
   const replacesText=state.objective.trim()&&state.objective!==next.objective;
   const replacesGit=state.deliverables.includes('git')&&!next.deliverables.includes('git');
   if((replacesText||replacesGit)&&!confirm('套用範本會更新目標與勾選項目。要繼續嗎？'))return;
   editDelivery(next);
   $('objective').focus();
  }
  function editDelivery(next){
   if(!state.deliverables.includes('git')&&next.deliverables.includes('git')&&!next.gitUrl.trim()&&rememberedGitUrl){
    next={...next,gitUrl:rememberedGitUrl};
   }
   edit(next);
  }
  function chooseDelivery(id){
   const delivery=id==='zip'?'zip':'git';
   const retained=state.deliverables.filter(item=>!['zip','git'].includes(item));
   editDelivery({...state,gitMerge:id==='git-merge',deliverables:[...new Set([...retained,delivery,'summary'])]});
  }
  function renderOptions(){
   for(const [id,label] of model.presets)$('preset').add(new Option(label,id));
   for(const [group,items] of Object.entries(model.options)){
    for(const [id,label,hint] of items){
     const wrapper=document.createElement('label'),check=document.createElement('input'),text=document.createElement('span'),detail=document.createElement('small');
     wrapper.className='pb-check';
     check.type='checkbox';
     check.value=id;
     check.dataset.group=group;
     detail.textContent=hint;
     text.append(label,detail);
     wrapper.append(check,text);
     $(group).append(wrapper);
     check.addEventListener('change',()=>{
      const selected=new Set(state[group]);
      if(check.checked)selected.add(id);else selected.delete(id);
      const next={...state,[group]:[...selected]};
      if(group==='deliverables'){
       if(id==='git')next.gitMerge=false;
       editDelivery(next);
      }else edit(next);
     });
    }
   }
   for(const [group,label] of Object.entries({stack:'技術與版本',deployment:'執行與部署',source:'來源與契約',issue:'問題與重現'})){
    const row=document.createElement('div'),heading=document.createElement('span');
    row.className='pb-actions';
    heading.textContent=label;
    row.append(heading);
    for(const [name,english,chinese] of model.chips[group])row.append(button(name,()=>{
     const line=state.language==='zh'?chinese:english;
     if(state.context.split('\n').includes(line))notice('系統背景已有「'+name+'」');
     else if(appendField('context',line))notice('已插入「'+name+'」');
    }));
    $('context-chips').append(row);
   }
   for(const [scope,[label]] of Object.entries(model.ruleScopes))$('rule-scope').add(new Option(label,scope));
  }
  function button(text,action){
   const control=document.createElement('button');
   control.className='btn btn-ghost';
   control.type='button';
   control.textContent=text;
   control.addEventListener('click',action);
   return control;
  }
  function selectedTemplate(){return library.find(item=>item.id===templateId);}
  function describeImpact(){
   const item=selectedTemplate(),target=$('template-impact');
   if(!item){target.textContent='';return;}
   const next=model.applyTemplate(state,item);
   const groups=[
    ['任務文字',['objective','req']],['語言與格式',['language','format']],['任務範本',['preset','presetChoice']],
    ['背景與原則',['context','constraints','principles']],['分析與驗證',['acceptance','validation']],
    ['交付內容',['deliverables','extra']],['Git 設定',['gitUrl','gitBase','gitMerge']]
   ];
   const changed=groups.filter(([,keys])=>keys.some(key=>Array.isArray(next[key])?next[key].join('|')!==state[key].join('|'):next[key]!==state[key])).map(([label])=>label);
   const message=(changed.length?'套用將更新 '+changed.join('、')+'。':'目前設定與範本相同。')+
    (!item.includeTask?'保留目前的任務目標與具體需求。':'')+(next.gitMerge&&next.deliverables.includes('git')?'此範本含合併要求。':'');
   if(target.textContent!==message)target.textContent=message;
  }
  function describeTemplate(visibleCount){
   const item=selectedTemplate(),summary=$('template-summary');
   if(!item){
    summary.textContent=!library.length?'尚無常用範本，可將目前設定另存。':visibleCount?'請選取範本。':'沒有符合搜尋的範本。';
    return;
   }
   const date=new Date(item.date);
   summary.textContent=[item.includeTask?'含任務文字':'僅設定',item.state.language==='zh'?'繁體中文':'English',
    item.state.format==='structured'?'Markdown':'精簡文字',Number.isFinite(date.getTime())?date.toLocaleDateString():null].filter(Boolean).join(' · ');
  }
  function renderLibrary(){
   const query=$('template-query').value.trim().toLocaleLowerCase();
   const filter=$('template-filter').value;
   const items=library.filter(item=>(!filter||item.includeTask===(filter==='task'))&&item.name.toLocaleLowerCase().includes(query)),list=$('template-list');
   if(!items.some(item=>item.id===templateId))templateId=items[0]?.id||null;
   list.replaceChildren(...items.map(item=>{
    const option=document.createElement('option');option.value=item.id;option.textContent=item.name+'　·　'+(item.includeTask?'含任務文字':'僅設定')+'　·　'+(item.state.format==='structured'?'Markdown':'精簡文字');option.title=option.textContent;return option;
   }));
   list.value=templateId||'';list.disabled=!items.length;
   $('saved-count').textContent=(query||filter?items.length+'／':'')+library.length+' 筆';
   describeTemplate(items.length);
  }
  async function applySelectedTemplate(){
   const item=selectedTemplate();
   if(!item||savingTemplate)return;
   const next=model.applyTemplate(state,item);
   const replacesText=['objective','req','context','constraints','acceptance','extra'].some(key=>state[key].trim()&&state[key]!==next[key]);
   if(replacesText&&!confirm(item.includeTask?'套用會取代目前的表單文字。要繼續嗎？':
    '套用會更新背景、限制或其他設定內容，並保留目前的任務目標和具體需求。要繼續嗎？'))return;
   if(await edit(next)){
    focusEditor('objective');
    notice('已套用「'+item.name+'」');
   }
  }
  function saveCurrentTemplate(item){
   if((item?$('replace-template'):$('save-template')).disabled)return;
   const field=$('template-name'),name=item?.name??field.value.trim(),includeTask=$('include-task').checked;
   if(item&&!confirm('以目前表單取代「'+name+'」？'))return;
   if(!item&&library.some(entry=>entry.name===name)){
    const existing=library.find(entry=>entry.name===name);
    $('template-filter').value='';$('template-query').value='';templateId=existing.id;renderLibrary();refresh();
    notice('已選取同名範本，可按「用目前設定取代」更新。');return;
   }
   savingTemplate=true;
   refresh();
   return run(async()=>{
    try{
     const updated=await api.update({type:'save-template',value:{name,includeTask,replaceId:item?.id??null,replaceDate:item?.date}});
     if(updated)received(updated);
     $('template-filter').value='';$('template-query').value='';
     templateId=library.find(entry=>entry.name===name)?.id??null;
     renderLibrary();
     if(!item&&field.value.trim()===name)field.value='';
     notice((item?'已取代':'已新增')+'「'+name+'」');
    }finally{savingTemplate=false;refresh();}
   });
  }
  async function run(operation){
   try{await operation();}
   catch(error){notice(String(error.message||error));}
  }
  function refreshRules(message){
   $('rule-choose').disabled=ruleBusy||rules.length>=model.ruleLimit;
   $('rule-reload').disabled=ruleBusy||!rules.length;
   $('rule-files').replaceChildren();
   for(const rule of rules){
    const row=document.createElement('div'),label=document.createElement('span');
    row.className='pb-actions pb-rule-file';
    label.textContent=model.ruleScopes[rule.scope][0]+' · '+rule.name;
    const remove=button('移除',()=>{
     rules=rules.filter(item=>item.id!==rule.id);
     if(!rules.length)ruleError=false;
     refreshRules(ruleError?'請重新讀取其餘規範。':'已移除這份規範。');
     $('rule-choose').focus();
    });
    remove.disabled=ruleBusy;
    remove.setAttribute('aria-label','移除 '+label.textContent);
    row.append(label,remove);
    $('rule-files').append(row);
   }
   if(message)$('rule-status').textContent=message;
   refresh();
  }
  async function loadRules(reload){
   if(ruleBusy)return;
   ruleBusy=true;
   refreshRules('讀取規範中…');
   let message;
   try{
    const ids=rules.map(rule=>rule.id);
    const result=reload?await api.reloadRules(ids):await api.chooseRules($('rule-scope').value,ids);
    if(result){
     rules=reload?result:[...rules,...result];
     if(reload)ruleError=false;
    }
    message=ruleError?'請重新讀取規範後再複製或匯出。':result?'已載入 '+rules.length+' 份規範。':'已取消選擇。';
   }catch(error){
    if(reload)ruleError=true;
    message=String(error.message||error);
   }finally{
    ruleBusy=false;
    refreshRules(message);
   }
  }
  function copy(){
   if($('copy').disabled)return;
   return run(async()=>{
    await api.copy($('preview').value);
    notice('已複製提示詞');
   });
  }
  function chooseFile(extension,value){
   return run(async()=>{
    const result=await api.exportFile(extension,value);
    if(!result.canceled)notice('已匯出'+(extension==='json'?'備份':'提示詞'));
   });
  }

  for(const [id,limit] of Object.entries(model.fields)){
   $(id).maxLength=limit;
   $(id).addEventListener('input',()=>edit({...state,[id]:$(id).value}));
  }
  $('preset').addEventListener('change',()=>edit({...state,presetChoice:$('preset').value===state.preset?null:$('preset').value}));
  $('apply-preset').addEventListener('click',()=>usePreset($('preset').value));
  for(const control of root.querySelectorAll('[data-preset]'))control.addEventListener('click',()=>usePreset(control.dataset.preset));
  for(const control of root.querySelectorAll('[data-delivery]'))control.addEventListener('click',()=>chooseDelivery(control.dataset.delivery));
  for(const control of root.querySelectorAll('[data-visual]'))control.addEventListener('click',()=>{
   const id=control.dataset.visual;
   const deliverables=state.deliverables.includes(id)?state.deliverables.filter(value=>value!==id):[...state.deliverables,id];
   edit({...state,deliverables});
  });
  $('remember-git').addEventListener('click',()=>{
   if($('remember-git').getAttribute('aria-disabled')==='true')return;
   const value=model.rememberableGitUrl(state.gitUrl);
   if(!value){
    $('gitUrl').focus();
    notice(state.gitUrl.trim()?'請使用完整的 HTTP／HTTPS 網址，並移除帳密、查詢參數及片段。':'請先輸入 Git 儲存庫網址。');
    return;
   }
   void saveGitMemory(value);
  });
  $('use-remembered-git').addEventListener('click',()=>{
   if(!rememberedGitUrl)return;
   $('gitUrl').focus();
   edit({...state,gitUrl:rememberedGitUrl});
  });
  $('forget-git').addEventListener('click',()=>{if(rememberedGitUrl)void saveGitMemory(null);});

  for(const control of root.querySelectorAll('[data-pane]')){
   control.addEventListener('click',()=>pane(control.dataset.pane));
  }
  for(const button of root.querySelectorAll('[data-advanced]')){
   button.addEventListener('click',()=>$(button.dataset.advanced).click());
  }
  const editor=$('editor'),jumpBar=editor.querySelector('.pb-jump');
  const docked=()=>root.hasAttribute('data-side');
  const editorTop=()=>docked()?editor.getBoundingClientRect().top:jumpBar.getBoundingClientRect().bottom;
  const jumps=Array.from(jumpBar.querySelectorAll('[data-jump]'),button=>{
   const key=button.dataset.jump;
   const target=key==='task'?$('objective'):key==='delivery'?root.querySelector('[data-delivery]'):
    key==='advanced'?$('advanced').querySelector('summary'):root.querySelector('[data-view-group="'+key+'"] summary');
   const card=target.closest('.pb-card');
   button.addEventListener('click',()=>{
    if(docked())showPreview?.();
    if(target.matches('summary')&&!card.open){
     if(key==='advanced')card.open=true;
     else void toggleGroup(card);
    }
    target.focus({preventScroll:true});
    editor.scrollTop+=card.getBoundingClientRect().top-editorTop()-12;
    setCurrent(button);
   });
   return {button,card};
  });
  function setCurrent(current){
   for(const {button} of jumps){
    button.classList.toggle('jumpActive',button===current);
    if(button===current)button.setAttribute('aria-current','location');
    else button.removeAttribute('aria-current');
   }
   if(docked())return;
   const bar=jumpBar.getBoundingClientRect(),area=current.getBoundingClientRect();
   jumpBar.scrollLeft+=Math.min(0,area.left-bar.left)+Math.max(0,area.right-bar.right);
  }
  function trackSection(){
   if(!editor.clientHeight)return;
   if(root.dataset.resource){
    for(const {button} of jumps){
     button.classList.remove('jumpActive');
     button.removeAttribute('aria-current');
    }
    return;
   }
   const start=editorTop()+16;
   let active=root.dataset.design==='legacy'?jumps[1]:jumps[0];
   for(const entry of (root.dataset.design==='legacy'?[jumps[1],jumps[0],...jumps.slice(2)]:jumps)){
    if(!entry.card.getClientRects().length)continue;
    const bounds=entry.card.getBoundingClientRect();
    if(bounds.top<=start)active=entry;
    if(editor.scrollTop+editor.clientHeight>=editor.scrollHeight-1&&editor.scrollTop>0){
     if(entry.card.contains(document.activeElement)&&bounds.top>=start-6){active=entry;break;}
     active=entry;
    }
   }
   setCurrent(active.button);
  }
  editor.addEventListener('scroll',trackSection,{passive:true});
  editor.addEventListener('focusin',event=>{
   if(jumpBar.contains(event.target))return;
   const delta=event.target.getBoundingClientRect().top-editorTop();
   if(delta<0)editor.scrollTop+=delta-8;
  });
  if(!quick){
   arrange=window.promptWorkspace?.(root,jumps,showPreview,trackSection);
   root.addEventListener('pb-resource-change',trackSection);
  }
  const trackSize=new ResizeObserver(trackSection);
  trackSize.observe(editor);
  for(const {card} of jumps)trackSize.observe(card);

  $('fix-field').addEventListener('click',()=>{if(fixField)focusEditor(fixField);});
  for(const group of groups)group.querySelector('summary').addEventListener('click',event=>{
   event.preventDefault();
   void toggleGroup(group);
  });
  root.querySelector('[data-checklist]').addEventListener('click',()=>{
   edit(model.addDevelopmentChecklist(state));
   notice('已加入開發原則、回歸驗證及 ZIP 交付');
  });
  $('language').addEventListener('change',()=>edit(model.changeLanguage(state,$('language').value)));
  $('format').addEventListener('change',()=>edit({...state,format:$('format').value}));
  $('autosave').addEventListener('change',()=>run(async()=>{
   try{await api.update({type:'preferences',value:{autosave:$('autosave').checked}});}
   finally{$('autosave').checked=preferences.autosave;}
  }));
  $('theme').addEventListener('click',()=>run(()=>api.update({type:'preferences',value:{theme:root.dataset.theme==='light'?'dark':'light'}})));
  $('reset').addEventListener('click',()=>{
   if(!confirm('重設目前表單？會保留範本選擇、語言、格式及常用範本。'))return;
   edit(model.setupOnly(state));
   pane('edit');
   $('objective').focus();
  });
  function focusEditor(field){
   pane('edit');
   $(field).focus();
  }
  function pasteRequirements(){
   return run(async()=>{
    const text=(await api.readClipboard()).trim();
    if(!text){notice('剪貼簿沒有可貼上的文字。');return;}
    if(appendField('req',text)){focusEditor('req');notice('已加到具體需求');}
   });
  }
  $('paste').addEventListener('click',pasteRequirements);
  $('copy').addEventListener('click',copy);
  $('rule-choose').addEventListener('click',()=>loadRules(false));
  $('rule-reload').addEventListener('click',()=>loadRules(true));
  $('select').addEventListener('click',()=>{$('preview').focus();$('preview').select();});
  for(const control of actions)control.addEventListener('click',()=>chooseFile(control.dataset.export,$('preview').value));
  $('backup').addEventListener('click',()=>chooseFile('json',JSON.stringify(model.backup(state,library,preferences))));
  $('import').addEventListener('click',()=>run(async()=>{
   if(migrating)return;
   migrating=true;
   try{
    const text=await api.importFile();
    if(text===null)return;
    const backup=JSON.parse(text);
    model.readBackup(backup);
    if(!confirm('匯入會取代目前表單、設定與常用範本。要繼續嗎？'))return;
    const updated=await api.update({type:'import',value:backup});
    if(updated)received(updated);
    sync();
    notice('已匯入備份');
   }finally{migrating=false;}
  }));
  $('include-task').addEventListener('change',refresh);
  $('template-name').addEventListener('input',refresh);
  $('template-filter').addEventListener('change',()=>{renderLibrary();refresh();});
  $('template-query').addEventListener('keydown',event=>{
   if(event.isComposing||event.keyCode===229)return;
   if(event.key==='Escape'&&event.currentTarget.value){
    event.preventDefault();event.currentTarget.value='';renderLibrary();refresh();
   }else if(event.key==='ArrowDown'&&!$('template-list').disabled){
    event.preventDefault();$('template-list').focus();
   }
  });
  $('template-query').addEventListener('input',()=>{renderLibrary();refresh();});
  $('template-list').addEventListener('change',()=>{
   templateId=$('template-list').value;describeTemplate($('template-list').children.length);refresh();
  });
  $('template-list').addEventListener('dblclick',applySelectedTemplate);
  $('template-list').addEventListener('keydown',event=>{
   if(event.key==='Enter'){event.preventDefault();void applySelectedTemplate();}
  });
  $('apply-template').addEventListener('click',applySelectedTemplate);
  $('replace-template').addEventListener('click',()=>saveCurrentTemplate(selectedTemplate()));
  $('delete-template').addEventListener('click',()=>run(async()=>{
   const item=selectedTemplate();
   if(item&&confirm('刪除「'+item.name+'」？')){
    const updated=await api.update({type:'delete-template',value:item.id});
    if(updated)received(updated);
    notice('已刪除範本');
   }
  }));
  $('template-form').addEventListener('submit',event=>{event.preventDefault();void saveCurrentTemplate();});
  const menu=root.querySelector('.pb-toolbar-menu'),menuSummary=menu.querySelector('summary');
  menu.addEventListener('focusout',event=>{
   if(event.relatedTarget&&!menu.contains(event.relatedTarget))menu.open=false;
  });
  menu.addEventListener('click',event=>{
   if(!event.target.closest('button')||!menu.open)return;
   const restore=menu.contains(document.activeElement);
   menu.open=false;
   if(restore)menuSummary.focus();
  });
  document.addEventListener('pointerdown',event=>{
   if(menu.open&&!menu.contains(event.target))menu.open=false;
  });
  async function closePanel(){
   if(!quick||closing)return;
   closing=true;
   try{await api.close();}
   catch(error){notice(String(error.message||error));}
   finally{closing=false;}
  }
  function quickDesign(value){
   root.dataset.design=value||'improved';
   if(value!=='improved'&&root.dataset.pane==='templates')pane('preview');
   if(value==='improved'&&$('advanced').contains(document.activeElement))menuSummary.focus();
  }
  if(quick){
   api.onDesign(quickDesign);
   $('insert-snippet').addEventListener('click',()=>run(async()=>{
    const result=await api.pickSnippet();
    if(!result)return;
    if(result.empty)return notice('目前沒有已儲存的文字片段。');
    if(result.stale)return notice('片段已變更，請重新選擇。');
    if(appendField('req',result.body))focusEditor('req');
   }));
  }
  $('close-panel').hidden=!quick;
  $('close-panel').addEventListener('click',closePanel);
  $('other-view').textContent=quick?'完整頁面':'快捷面板';
  $('other-view').addEventListener('click',()=>run(()=>api.openOther()));
  $('settings').addEventListener('click',()=>run(()=>quick?api.openSettings():window.settingsUI.openCategory('prompt-builder')));
  function switchEditorPreview(){
   const fromPreview=$('preview-pane').contains(document.activeElement)||!$('editor').getClientRects().length;
   if(fromPreview)focusEditor('objective');
   else{pane('preview');$('preview').focus();}
  }
  const shortcuts=[
   {key:'Enter',action:copy,label:'複製提示詞',display:'Enter'},
   {key:'Enter',shift:true,action:switchEditorPreview,label:'切換編輯與預覽焦點',display:'Shift+Enter'},
   {code:'Digit1',alt:true,action:()=>focusEditor('objective'),label:'前往任務目標',display:'Alt+1'},
   {code:'Digit2',alt:true,action:()=>focusEditor('req'),label:'前往具體需求',display:'Alt+2'},
   {code:'KeyV',alt:true,action:pasteRequirements,label:'貼上文字至具體需求',display:'Alt+V'}
  ];
  const shortcutList=$('shortcut-list'),help=$('shortcut-help');
  for(const shortcut of shortcuts){
   const term=document.createElement('dt'),definition=document.createElement('dd');
   term.textContent=commandKey+'+'+shortcut.display;
   definition.textContent=shortcut.label;
   shortcutList.append(term,definition);
  }
  if(quick){
   const term=document.createElement('dt'),definition=document.createElement('dd');
   term.textContent='Esc';
   definition.textContent='關閉目前選單、對話框或快捷面板';
   shortcutList.append(term,definition);
  }
  $('shortcuts').addEventListener('click',()=>help.showModal());
  $('close-shortcut-help').addEventListener('click',()=>help.close());
  help.addEventListener('close',()=>menuSummary.focus());
  document.addEventListener('keydown',event=>{
   if(!root.getClientRects().length||event.defaultPrevented||document.querySelector('dialog[open]')||
      event.isComposing||event.keyCode===229||event.repeat)return;
   if(event.key==='Escape'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey){
    const target=document.activeElement;
    if(CSS.supports('selector(:open)')&&target?.matches(':is(select,input[type=color]):open'))return;
    if(menu.open){
     event.preventDefault();
     menu.open=false;
     menuSummary.focus();
    }else if(quick){
     event.preventDefault();
     void closePanel();
    }
    return;
   }
   if(!ready||!(event.ctrlKey||event.metaKey)||event.getModifierState('AltGraph'))return;
   const shortcut=shortcuts.find(item=>(item.key?item.key===event.key:item.code===event.code)&&
    Boolean(item.alt)===event.altKey&&Boolean(item.shift)===event.shiftKey);
   if(!shortcut)return;
   event.preventDefault();
   shortcut.action();
  });

  function legacyBackup(){
   const saved=JSON.parse(localStorage.getItem('development-prompt-builder.draft.v1'));
   const templates=JSON.parse(localStorage.getItem('development-prompt-builder.templates.v1'));
   if(!saved&&!templates?.length)return null;
   const autosave=saved?.autosave===true;
   return model.backup(autosave?model.normalize(saved?.draft):model.defaultState(),model.normalizeLibrary(templates),{
    autosave,theme:saved?.theme
   });
  }
  renderOptions();
  syncGroups();
  pane('edit');
  api.onChanged(received);
  api.onTheme(theme=>{appTheme=theme;sync();});
  async function initialise(request){
   const initial=await request;
   ready=true;
   appTheme=initial.theme;
   if(quick)quickDesign(initial.toolDesign);
   received(initial);
   earlyChanges.forEach(received);
   earlyChanges.length=0;
   try{
    if(!initial.legacyImported){
     const backup=legacyBackup();
     if(backup)await api.update({type:'legacy',value:backup});
    }
   }finally{
    clearTimeout(skeleton);
    root.classList.remove('pb-loading');
    root.removeAttribute('aria-busy');
    root.inert=false;
    if(quick){
     $('objective').focus();
     requestAnimationFrame(()=>requestAnimationFrame(()=>void api.prepared().catch(()=>{})));
    }
   }
  }
  function failed(error){
   clearTimeout(skeleton);
   if(!root.inert){notice(String(error.message||error));return;}
   root.classList.remove('pb-loading');
   const retry=document.createElement('button');
   retry.type='button';retry.className='btn btn-secondary pb-retry';
   retry.textContent='提示詞設定載入失敗，重新讀取';
   retry.title=String(error.message||error);
   retry.onclick=()=>{retry.remove();root.inert=true;initialise(read()).catch(failed);};
   root.inert=false;root.append(retry);
  }
  loading=initialise(initialRead).catch(failed).finally(()=>{loading=null;});
 }
 if(quick)mount();
 else{
  document.getElementById('tab-prompt-builder').addEventListener('click',()=>window.favoritesUI.show('prompt-builder'));
  window.promptBuilderUI=Object.freeze({activate:mount,prepare});
 }
})();
