'use strict';
(() => {
  const {KEY,DEFAULTS,normalize,applyRoot}=window.studioSettingsModel;
  const catalog=window.studioSettingsCatalog,{controls,nativeControls,numericKeys,sharedNativeKeys}=catalog;
  let settings={...window.studioInitialSettings},callbacks;
  const $=id=>document.getElementById(id);
  const tabs=catalog.groups.map(group=>group.id);let workbench,navigationSettings,resetScope='all';
  const compareField=key=>$('settings-text-compare-'+key);
  function syncComparePreferences() {
    const {layout,wrap,autoFocusResults}=settings.textCompareView;
    for(const [key,value] of Object.entries(layout))compareField(key).value=String(value);
    compareField('wrap').checked=wrap;
    compareField('focus').checked=autoFocusResults;
  }
  function syncControls() {
    window.workspace206?.syncAppearance();
    for(const tab of tabs){const current=settings.settingsTab===tab;const button=$('settings-tab-'+tab);button.setAttribute('aria-selected',String(current));button.tabIndex=current?0:-1;$('settings-panel-'+tab).hidden=!current;}
    navigationSettings?.sync();window.favoritesUI?.configureNavigation?.(settings.navigation);workbench?.sync();window.everythingLayout?.sync();applyRoot(document.documentElement,settings);for(const [key,id] of [['notesPanelWidth','settings-notes-panel-width-value'],['notesDetailWidth','settings-notes-detail-width-value'],['notesRowHeight','settings-notes-row-height-value']])$(id).textContent=settings[key]+' px';
    $('settings-source-width-value').textContent=settings.sourcePanelWidth+' px';
    $('settings-rules-width-value').textContent=settings.rulesWidth+' px';
    $('settings-tag-width-value').textContent=settings.tagPanelWidth+' px';
    for(const [key,id] of Object.entries(controls)){
      const el=$(id);if(typeof settings[key]==='boolean')el.checked=settings[key];else el.value=settings[key];
    }
    $('settings-home-summary').textContent=settings.homeWidgets.length+' / '+window.studioSettingsModel.HOME_WIDGETS.length+' 個區塊 · '+settings.homeQuick.length+' 個快速入口，與頂部快捷導覽分開儲存。';
    syncComparePreferences();
    $('productivity-preview').hidden=!settings.notesShowFilePreview;
    $('notes-menu-preview').hidden=settings.notesShowFilePreview;
    $('workspace-ocr').hidden=!settings.notesShowOfflineOcr;
    $('notes-menu-ocr').hidden=settings.notesShowOfflineOcr;
    $('settings-favorite-start-kind').disabled=settings.favoriteRememberLastTab;
    $('settings-notes-sidebar-details').disabled=settings.notesSidebarMode!=='masters';
    $('settings-notes-title-copy').disabled=!settings.notesShowDetailCopy;
  }
  function update(patch,{skipNative=false,requireSave=false}={}) {
    if(callbacks?.isBusy())return;
    const next=normalize({...settings,...patch}),changed=Object.keys(next).filter(key=>typeof next[key]==='object'?JSON.stringify(next[key])!==JSON.stringify(settings[key]):next[key]!==settings[key]);if(!changed.length)return;
    if(requireSave)localStorage.setItem(KEY,JSON.stringify(next));
    settings=next;syncControls();
    let saved=true;
    try {
      if(!requireSave)localStorage.setItem(KEY,JSON.stringify(settings));
      if(!requireSave&&!settings.rememberRules)localStorage.removeItem('brs-rules-v1');
    } catch {saved=false;}
    $('settings-save-status').textContent=saved?'設定已自動儲存':'設定僅於本次生效，無法寫入儲存空間';
    if(changed.includes('textCompareView'))window.textCompareUI?.syncSettings();
    if(changed.includes('settingsTab')&&settings.settingsTab==='data')void Promise.resolve().then(()=>{
      if(settings.settingsTab==='data'&&!$('settings-page').classList.contains('hidden'))window.productivityUI?.activateBackup();
    });
    callbacks?.onChange({...settings},changed);
    if(!skipNative&&changed.some(key=>sharedNativeKeys.includes(key)))window.desktopAPI.configure(Object.fromEntries(sharedNativeKeys.map(key=>[key,settings[key]]))).catch(e=>{$('desktop-settings-status').textContent=String(e.message||e);});
  }
  async function refreshInfo() {
    try {$('settings-data-path').textContent=await window.renameAPI.dataLocation();}
    catch(e){$('settings-data-path').textContent=String(e.message||e);}
  }
  function showReleaseHistory({version,history=[]}) {
    $('info-version').textContent='v'+version;
    $('app-version').textContent='v'+version;
    const list=$('info-history'),results=$('info-history-results'),search=$('info-history-search'),status=$('info-history-count');
    const scroll=$('info-scroll'),all=$('info-expand');
    let asc=false,expanded=false,limit=5;
    const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
    function releaseCard(item,show){
      const card=el('article',undefined,'info-release'),heading=el('h3'),toggle=el('button','v'+item.version);
      toggle.type='button';heading.append(toggle);
      if(item.version===version){card.classList.add('info-release-latest');toggle.append(el('span','目前版本','info-release-badge'))}
      if(item.date){const date=el('time',item.date);date.setAttribute('datetime',item.date);toggle.append(date)}
      const body=el('div'),lines=item.text.split('\n');
      if(lines.length>1&&lines.every(line=>line.startsWith('- '))){
        const ul=el('ul',undefined,'info-release-changes');
        for(const change of lines)ul.append(el('li',change.slice(2)));
        body.append(ul)
      }else body.append(el('p',item.text));
      function reveal(on){body.hidden=!on;toggle.setAttribute('aria-expanded',String(on))}
      reveal(show);toggle.addEventListener('click',()=>reveal(body.hidden));
      card.append(heading,body);return card
    }
    function draw(keep=false,collapse=false){
      const y=keep?scroll.scrollTop:0,terms=search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
      const valid=history.filter(item=>{const text=('v'+item.version+' '+item.date+' '+item.text).toLocaleLowerCase();return terms.every(term=>text.includes(term))});
      if(asc)valid.reverse();
      list.hidden=!!terms.length;results.hidden=!terms.length;
      const host=terms.length?results:list;
      if(!terms.length)results.replaceChildren();
      const shown=terms.length||expanded?valid.length:limit;
      host.replaceChildren(...valid.slice(0,shown).map((item,i)=>releaseCard(item,!collapse&&(expanded||i===0||!!terms.length))));
      if(shown<valid.length){
        const older=valid.slice(shown),n=Math.min(30,older.length);
        const more=el('button','顯示接下來 '+n+' 個版本','hn-more'),archive=el('details',undefined,'info-release-archive');
        archive.append(el('summary',(asc?'展開較新的 ':'展開較早的 ')+older.length+' 個版本'),...older.map(x=>releaseCard(x,false)));
        more.addEventListener('click',()=>{limit+=n;draw(true);host.children[shown]?.querySelector('button')?.focus({preventScroll:true})});
        host.append(more,archive)
      }
      all.textContent=expanded?'收合全部':'展開全部';all.disabled=!valid.length;
      $('info-order').textContent=asc?'最早優先':'最新優先';
      status.textContent=terms.length?(valid.length?'找到 '+valid.length+' / '+history.length+' 個版本':'找不到符合條件的更新紀錄。'):(history.length?'共 '+history.length+' 個版本':'目前沒有更新紀錄。');
      scroll.scrollTop=y
    }
    search.disabled=!history.length;
    search.addEventListener('input',()=>{limit=5;expanded=!!search.value.trim();draw()});
    $('info-sort').addEventListener('click',()=>{asc=!asc;limit=5;draw()});
    all.addEventListener('click',()=>{expanded=!expanded;limit=5;draw(false,!expanded)});
    draw()
  }
  function initInfo(){
    for(const name of ['history','safety']){
      const button=$('info-show-'+name);
      button.addEventListener('click',()=>{
        const history=name==='history';$('info-archive').hidden=!history;$('info-safety').hidden=history;
        $('info-show-history').setAttribute('aria-pressed',String(history));$('info-show-safety').setAttribute('aria-pressed',String(!history))
      })
    }
    $('info-keys').addEventListener('click',()=>window.settingsUI.openCategory('shortcuts'));
    $('info-close').addEventListener('click',()=>{
      const view=$('info-page').dataset.returnView||'settings';
      if(window.favoritesUI.show(view)&&view==='settings')$('settings-about').focus()
    })
  }


  function showToolDirectory(items){
    const dialog=document.createElement('dialog'),title=document.createElement('h2');
    dialog.id='floating-directory';dialog.setAttribute('aria-labelledby','floating-directory-title');
    title.id='floating-directory-title';title.textContent='全部工具';
    const search=document.createElement('input'),close=document.createElement('button');
    search.type='search';search.placeholder='搜尋工具或快捷動作';search.setAttribute('aria-label',search.placeholder);
    const list=document.createElement('div'),status=document.createElement('p');
    status.setAttribute('role','status');
    close.className='btn btn-secondary';close.textContent='關閉';close.onclick=()=>dialog.close();
    dialog.append(title,search,list,status,close);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    const filter=()=>{
      const query=search.value.trim().toLocaleLowerCase();
      list.replaceChildren();status.textContent='';
      for(const {id,label} of items){
        if(!label.toLocaleLowerCase().includes(query))continue;
        const button=document.createElement('button');
        button.className='btn btn-ghost';button.textContent=label;
        button.onclick=async()=>{
          if(list.inert)return;
          list.inert=true;
          try{await window.desktopAPI.runFloatingCommand(id);dialog.close();}
          catch(error){status.textContent=error.message;}
          finally{list.inert=false;}
        };
        list.append(button);
      }
      if(!list.childElementCount)status.textContent='找不到符合的工具';
    };
    search.addEventListener('input',filter);
    search.addEventListener('keydown',event=>{
      if(!event.isComposing&&event.key==='ArrowDown')list.firstElementChild?.focus();
      if(!event.isComposing&&event.key==='Enter')list.querySelector('button:only-child')?.click();
    });
    filter();document.body.append(dialog);dialog.showModal();search.focus();
  }

  function init(options) {
    callbacks=options;navigationSettings=window.navigationSettings?.mount($('settings-navigation'),{get:()=>settings,update:patch=>update(patch)});window.studioLayoutEditor?.main();window.desktopAPI.onOpenPage?.(target=>{
      if(Array.isArray(target?.floatingDirectory))return showToolDirectory(target.floatingDirectory);
      if(target?.settingsTab==='favorites'&&target.favoriteManager){
        if(window.settingsUI.openCategory('favorites')!==false)requestAnimationFrame(()=>{
          window.settingsCenter?.reveal($('favorite-panels-manage'));
          if(target.favoriteAction)window.quickActionsSettingsUI.openFavorite(target.favoriteAction,target.favoriteTab);
          else window.favoritePanelsManager.open();
        });
        return;
      }
      if(target?.settingsTab==='floating'&&target.section){
        if(window.settingsUI.openCategory('floating')!==false)requestAnimationFrame(()=>{
          const field=$(target.section==='actions'?'settings-floating-quick-enabled':'settings-floating-collapsed-width');
          window.settingsCenter?.reveal(field);field?.focus();
          if(target.favoriteAction)window.quickActionsSettingsUI?.openFavorite(target.favoriteAction);
        });
        return;
      }
      if(target?.tableSettings===true){
        window.favoritesUI.show('notes');
        requestAnimationFrame(()=>document.querySelector('[popovertarget="notes-sheet-options"]')?.click());
        return;
      }
      if(tabs.includes(target?.settingsTab))return window.settingsUI.openCategory(target.settingsTab);
      if(typeof target?.snippetParameters==='string'&&window.workflowModel.ID.test(target.snippetParameters)){
        if(!window.productivityUI.openSection('parameters',{snippetId:target.snippetParameters,external:true,pasteToken:target.pasteToken}))
          callbacks.showFailure('無法開啟參數範本','請先完成目前開啟的表單，再重新選取片段。');
        return;
      }
      const routes=window.quickActionsModel;
      const page=typeof target==='string'&&Object.hasOwn(routes.PAGES,target);
      const tool=target&&typeof target==='object'&&Object.hasOwn(routes.TOOLS,target.tool);
      const tracking=target&&typeof target==='object'&&Object.hasOwn(target,'everything')&&(target.everything===null||typeof target.everything==='string'&&window.quickActionsModel.ID.test(target.everything));
      if(typeof target?.workset==='string'){window.favoritesUI.show('more');return;}
      const stickerTag=target?.stickerTag;
      const tagRoute=['favorites','workspace','tracking'].includes(stickerTag?.scope)&&typeof stickerTag.tag==='string'&&stickerTag.tag.trim()&&stickerTag.tag.length<=64;
      if(!page&&!tool&&!tracking&&!tagRoute)return;
      if(window.notesUI?.canLeave?.()===false){callbacks.showFailure('請先完成目前表單','原有輸入已保留');return;}
      if(tagRoute){
        if(stickerTag.scope==='favorites')window.favoritesUI.showTag(stickerTag.tag);
        else if(stickerTag.scope==='workspace')window.workspaceFavoritesUI?.openTag(stickerTag.tag);
        else window.everythingTrackingUI?.openTag(stickerTag.tag);
      }else if(tracking)window.everythingTrackingUI?.open(target.everything);
      else if(tool)window.productivityUI.openSection(target.tool);
      else window.favoritesUI.show(target);
    });syncControls();$('settings-home-customize').addEventListener('click',()=>window.homeUI.openCustomize());$('settings-home-quick').addEventListener('click',()=>window.homeUI.openCustomize('quick'));$('settings-notes-card-config').addEventListener('click',()=>window.notesUI.openCardSettings());window.studioShortcuts.init();window.shortcutOverviewUI?.init();
    let nativeValues={}, nativeDefaults, availableTags=[], editingWidth=false;
    // An empty field must never silently become 0 (for example, unlimited draft length).
    function validNumber(el,key,before,status) {
      if (el.type !== 'number') return true;
      const min = Number(el.getAttribute('min')), max = Number(el.getAttribute('max'));
      const value = Number(el.value);
      const card = key === 'notesCardHeight';
      if (el.value.trim() && Number.isSafeInteger(value) && value >= min && value <= max &&
          (!card || value === 0 || value >= 120)) return true;
      const range = card ? '0 或 120–600' : min+'–'+max;
      el.value = before;
      const message = '請輸入 '+range+' 的整數，已保留原值 '+before+'。';
      $(status).textContent = message;
      el.setCustomValidity?.(message);
      el.reportValidity?.();
      el.setCustomValidity?.('');
      return false;
    }
    $('settings-floating-collapsed-width').addEventListener('input',()=>{editingWidth=true;});
    const saveNative=async patch=>{nativeValues={...nativeValues,...patch};try{const result=await window.desktopAPI.configure(patch);syncNative(result.settings);$('desktop-settings-status').textContent=result.warning||'設定已儲存';}catch(e){$('desktop-settings-status').textContent=String(e.message||e);window.desktopAPI.get().then(syncNative).catch(()=>{});}};
    for(const [id,patch] of [['layout-main-compact',{density:'compact',notesCompact:true,notesPanelWidth:190,notesDetailWidth:320,notesRowHeight:30,notesCardHeight:140,homeColumns:3}],['layout-main-standard',{density:'comfortable',notesCompact:false,notesPanelWidth:240,notesDetailWidth:400,notesRowHeight:38,notesCardHeight:0,homeColumns:2}],['layout-main-readable',{fontSize:'17',density:'comfortable',notesCompact:false,notesPanelWidth:280,notesDetailWidth:440,notesRowHeight:44,homeColumns:1}]])$(id).addEventListener('click',()=>update(patch));
    $('settings-layout-reset').addEventListener('click',()=>update({layoutEditing:false,filePanelSide:'source-left',homeWidgetHeights:{},homeWidgetSpans:{},homeWidgets:[...window.studioSettingsModel.HOME_WIDGETS]}));
    for(const id of ['settings-main-width','settings-main-height'])$(id).addEventListener('input',()=>window.settingsCenter?.pending('settings-main-size-apply',true));
    $('settings-main-size-apply').addEventListener('click',async()=>{try{const value=await window.desktopAPI.resizeMain(Number($('settings-main-width').value),Number($('settings-main-height').value));window.settingsCenter?.pending('settings-main-size-apply',false);$('settings-main-size-status').textContent='已調整為 '+value.width+' × '+value.height+'；是否記住依視窗記憶設定。';}catch(error){callbacks.showFailure('無法調整視窗',error);}});
    const renderTags=()=>{
      const select=$('settings-floating-drop-tag'),selected=nativeValues.floatingDropTag||'';
      const entries=[{key:'',name:'不指定標籤'},...availableTags.filter(tag=>tag.key)];
      if(selected&&!entries.some(tag=>tag.key===selected))entries.push({key:selected,name:selected+'（已移除）'});
      select.replaceChildren(...entries.map(tag=>{
        const option=document.createElement('option');option.value=tag.key;option.textContent=tag.name;return option;
      }));
      select.value=selected;
    };
    $('settings-floating-search-forget').addEventListener('click',()=>saveNative({floatingSearchLastState:null}));
    function applyToolDesign(value){
      const root=document.documentElement;
      const design=value||'improved';
      for(const el of document.querySelectorAll?.('[data-design-select]')||[])el.value=design;
      if(root.dataset.toolDesign===design)return;
      root.dataset.toolDesign=design;
      document.dispatchEvent?.(new CustomEvent('tool-design-change',{detail:design}));
    }
    document.addEventListener?.('change',async event=>{
      const input=event.target;
      if(!input.matches?.('[data-design-select]'))return;
      input.disabled=true;
      try{const result=await window.desktopAPI.configure({toolDesign:input.value});syncNative(result.settings);}
      catch(e){applyToolDesign(nativeValues?.toolDesign);callbacks.showFailure('無法切換工具介面',e);}
      finally{input.disabled=false;}
    });
    const syncNative=values=>{applyToolDesign(values.toolDesign);nativeValues=values;renderTags();workbench?.syncValues();$('settings-floating-opacity-value').textContent=values.floatingOpacity+'%';for(const [key,id] of Object.entries(nativeControls)){if(key==='floatingCollapsedWidth'&&editingWidth)continue;if(typeof values[key]==='boolean')$(id).checked=values[key];else $(id).value=window.globalShortcutModel.KEYS.includes(key)?window.globalShortcutModel.display(values[key]):values[key];}if(values.shortcutWarning){$('desktop-settings-status').textContent=values.shortcutWarning;$('desktop-shell-status').textContent=values.shortcutWarning;}};
    window.desktopAPI.defaults().then(defaults=>{
      nativeDefaults=defaults;
      workbench?.syncValues();
    }).catch(()=>{$('desktop-settings-status').textContent='無法載入桌面預設值，目前僅比較主視窗設定。';});
    window.desktopAPI.get().then(syncNative).catch(e=>{$('desktop-settings-status').textContent=String(e.message||e);});
    const refreshTagOptions=()=>window.desktopAPI.floatingTagOptions().then(tags=>{availableTags=tags;renderTags();}).catch(e=>{$('desktop-settings-status').textContent=String(e.message||e);});refreshTagOptions();window.favoritesAPI.onChanged(refreshTagOptions);
    window.desktopAPI.onChanged(result=>{if(result.settings)syncNative(result.settings);$('desktop-settings-status').textContent=result.error||result.warning||'視窗與浮動工具設定已儲存';$('desktop-shell-status').textContent=result.error||result.warning||'設定已儲存';});
    window.desktopAPI.configure(Object.fromEntries(sharedNativeKeys.map(key=>[key,settings[key]]))).catch(e=>{$('desktop-settings-status').textContent=String(e.message||e);});
    for(const [key,id] of Object.entries(nativeControls).filter(([key])=>!window.globalShortcutModel.KEYS.includes(key)))$(id).addEventListener('change',async event=>{try{const el=event.target;
      if(key==='floatingCollapsedWidth')editingWidth=false;
      if(!validNumber(el,key,nativeValues[key],'desktop-settings-status'))return;
      const result=await window.desktopAPI.configure({[key]:el.type==='checkbox'?el.checked:numericKeys.includes(key)?Number(el.value):el.value});syncNative(result.settings);if(key.startsWith('promptBuilder'))$('settings-prompt-builder-size-status').textContent=result.warning||'設定已儲存';$('desktop-settings-status').textContent=result.warning||'設定已儲存';$('desktop-shell-status').textContent=result.warning||'設定已儲存';}catch(e){if(key.startsWith('promptBuilder'))$('settings-prompt-builder-size-status').textContent=String(e.message||e);$('desktop-settings-status').textContent=String(e.message||e);$('desktop-shell-status').textContent=String(e.message||e);window.desktopAPI.get().then(syncNative).catch(()=>{});}});
    for(const id of ['btn-floating','btn-settings-floating'])$(id).addEventListener('click',()=>window.desktopAPI.showFloating().catch(e=>callbacks.showFailure('無法開啟浮動工具',e)));
    for(const kind of ['main','floating','collapse','search','draft','promptBuilder','snippets','snippetNew','calendar','focus']){
      const key=kind+'Shortcut',input=$('settings-'+kind+'-shortcut');window.shortcutControls?.capture(input);let saving=false;
      const status=message=>{if(kind==='promptBuilder')$('settings-prompt-builder-shortcut-status').textContent=message;if($('shortcut-global-status'))$('shortcut-global-status').textContent=message;$('desktop-settings-status').textContent=message;$('desktop-shell-status').textContent=message;};
      const save=async value=>{if(saving)return;saving=true;input.disabled=true;try{const result=await window.desktopAPI.configure({[key]:value});syncNative(result.settings);status(result.warning||'全域快捷鍵已儲存');}catch(e){status(String(e.message||e));try{syncNative(await window.desktopAPI.get());}catch{}}finally{saving=false;input.disabled=false;}};
      input.addEventListener('keydown',event=>{if(event.key==='Tab')return;event.preventDefault();event.stopPropagation();if(event.key==='Escape'){input.blur();return;}if(event.key==='Backspace'&&!event.ctrlKey&&!event.altKey&&!event.shiftKey){save('');return;}const value=window.globalShortcutModel.fromEvent(event);if(value===null){if(!['Control','Alt','Shift','Meta'].includes(event.key))status('請用 Ctrl／Alt 組合或 F1–F24；不接受 Alt+F4、Ctrl+Alt+Delete');return;}save(value);});
      $('btn-'+kind+'-shortcut-clear').addEventListener('click',()=>save(''));
      $('btn-'+kind+'-shortcut-default').addEventListener('click',()=>save(kind==='main'?'CommandOrControl+Alt+S':kind==='floating'?'CommandOrControl+Alt+B':kind==='draft'?'CommandOrControl+Alt+D':kind==='focus'?'CommandOrControl+Alt+Shift+F':''));
    }
    $('settings-prompt-builder-open').addEventListener('click',()=>window.desktopAPI.openPromptBuilder().catch(error=>callbacks.showFailure('無法開啟快捷面板',error)));
    $('settings-prompt-builder-reset-size').addEventListener('click',async()=>{
      const status=$('settings-prompt-builder-size-status');
      try{await window.promptBuilderAPI.resetSize();status.textContent='已還原為目前的預設尺寸';}
      catch(error){status.textContent=String(error.message||error);}
    });
    $('settings-floating-opacity').addEventListener('input',event=>{$('settings-floating-opacity-value').textContent=event.target.value+'%';});
    let loginBusy=false,loginState=null;
    const loginMessage=error=>String(error.message||error).replace(/^Error invoking remote method '[^']+': (?:Error: )?/i,'');
    const syncLogin=result=>{loginState=result;$('settings-login-startup').disabled=loginBusy||!result.supported;$('settings-login-startup').checked=result.enabled;$('btn-startup-windows').disabled=!result.supported;$('settings-login-status').textContent=result.reason||(result.disabledBySystem?'啟動項已登記，但 Windows 已停用它；請在 Windows 啟動設定檢查，或重新勾選啟用。':result.enabled?'已設定登入 Windows 後啟動':'開機啟動已關閉');};
    const readLogin=()=>window.desktopAPI.startup().then(result=>{syncLogin(result);$('btn-tray-windows').hidden=!result.traySettingsSupported;}).catch(error=>{$('settings-login-status').textContent=loginMessage(error);});readLogin();
    $('btn-startup-refresh').addEventListener('click',readLogin);$('btn-startup-windows').addEventListener('click',()=>window.desktopAPI.openStartupSettings().catch(error=>{$('settings-login-status').textContent=loginMessage(error);}));
    $('settings-login-startup').addEventListener('change',async()=>{const el=$('settings-login-startup');if(loginBusy)return;loginBusy=true;el.disabled=true;try{syncLogin(await window.desktopAPI.setStartup(el.checked));}catch(error){await readLogin();$('settings-login-status').textContent=loginMessage(error);}finally{loginBusy=false;el.disabled=!loginState?.supported;}});
    $('btn-tray-windows').addEventListener('click',()=>window.desktopAPI.openTraySettings().catch(error=>{
      $('desktop-shell-status').textContent=loginMessage(error);
    }));
    $('btn-settings-hide').addEventListener('click',()=>window.desktopAPI.hideToTray().catch(e=>callbacks.showFailure('無法隱藏至系統匣',e)));
    for(const [key,[min,max]] of Object.entries(window.textCompareView.dimensions)){
      const input=compareField(key);
      input.min=String(min);
      input.max=String(max);
      input.addEventListener('change',()=>{
        const value=window.textCompareView.dimension(key,input.value.trim()?Number(input.value):NaN);
        update({textCompareView:{...settings.textCompareView,layout:{...settings.textCompareView.layout,[key]:value}}});
        syncComparePreferences();
      });
    }
    for(const [field,key] of [['wrap','wrap'],['focus','autoFocusResults']]){
      const input=compareField(field);
      input.addEventListener('change',()=>update({textCompareView:{...settings.textCompareView,[key]:input.checked}}));
    }
    $('settings-open-text-compare').addEventListener('click',()=>window.textCompareUI?.open());
    workbench=window.studioSettingsWorkbench.create({get:()=>settings,getNative:()=>({values:nativeValues,defaults:nativeDefaults}),select:group=>update({settingsTab:group}),isBusy:()=>callbacks.isBusy()});
    for(const [index,tab] of tabs.entries()){const button=$('settings-tab-'+tab);button.addEventListener('click',()=>{workbench.beforeTab();update({settingsTab:tab});});button.addEventListener('keydown',event=>{let next;if((event.key==='ArrowRight'||event.key==='ArrowDown'))next=(index+1)%tabs.length;else if((event.key==='ArrowLeft'||event.key==='ArrowUp'))next=(index+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;event.preventDefault();workbench.beforeTab();update({settingsTab:tabs[next]});$('settings-tab-'+tabs[next]).focus();});}
    for(const id of ['notes-panel-width','notes-detail-width','notes-row-height'])$('settings-'+id).addEventListener('input',event=>{$('settings-'+id+'-value').textContent=event.target.value+' px';});
    $('settings-source-panel-width').addEventListener('input',event=>{$('settings-source-width-value').textContent=event.target.value+' px';});
    $('btn-window-reset').addEventListener('click',()=>window.desktopAPI.resetWindow().catch(e=>callbacks.showFailure('無法還原視窗',e)));
    const checkPackage=async filepath=>{try{const value=await window.workspaceAPI.checkPackage(filepath);if(!value.canceled)$('settings-notes-compat-status').textContent='可讀取：資料包 '+value.packageVersion+'／資料格式 '+value.schemaVersion+'，'+value.sheets+' 張表、'+value.records+' 筆；未匯入或修改資料。';}catch(error){$('settings-notes-compat-status').textContent=String(error.message||error);}};
    $('settings-notes-compat-check').addEventListener('click',()=>checkPackage());
    const drop=window.studioFileDrop;
    drop?.bind('settings-notes-compat-check',paths=>checkPackage(drop.single(paths)));
    $('settings-notes-share-manage').addEventListener('click',()=>{window.favoritesUI.show('notes');window.notesUI.openShare();});
    $('btn-settings-columns').addEventListener('click',()=>window.favoritesUI.openColumns());
    $('settings-rules-width').addEventListener('input',event=>{$('settings-rules-width-value').textContent=event.target.value+' px';});
    $('settings-tag-panel-width').addEventListener('input',event=>{$('settings-tag-width-value').textContent=event.target.value+' px';});
    $('btn-shortcuts-reset').addEventListener('click',()=>window.studioShortcuts.reset());
    window.renameAPI.appInfo().then(showReleaseHistory).catch(()=>{
      $('info-history-count').textContent='無法讀取更新紀錄。';
    });
    for(const [key,id] of Object.entries(controls))$(id).addEventListener('change',event=>{
      const el=event.target;
      if(!validNumber(el,key,settings[key],'settings-save-status'))return;
      update({[key]:typeof DEFAULTS[key]==='boolean'?el.checked:numericKeys.includes(key)?Number(el.value):el.value});
    });
    const resetDialog = $('settings-reset-dialog');
    const confirmReset = $('btn-settings-reset-confirm');
    const cancelReset = $('btn-settings-reset-cancel');
    const requestReset = scope => {
      if (callbacks.isBusy() || confirmReset.disabled) return;
      resetScope = scope;
      const group = catalog.groups.find(item => item.id === scope);
      const applies = id => scope === 'all' || scope === id;
      $('settings-reset-title').textContent = group ? '還原「'+group.label+'」偏好？' : '還原全部偏好？';
      const notes = [
        group ? '只還原此分類的偏好，包含其所有分頁。' : '還原主視窗與桌面工具的偏好。',
        '保留個人資料、收藏快捷鍵、備份、復原紀錄、視窗位置與 Windows 系統整合。',
      ];
      if (scope === 'workspace') notes.push('同時還原 ZIP、檔案比較版面、預覽密度與面板固定狀態。');
      if (scope === 'appearance') notes.push('同時還原文字與浮動工具介面、設定中心側欄、群組收合、分頁與摘要。');
      if (scope === 'all') notes.push('包含各工具版面、個別表格版面與全域快捷鍵。');
      if (scope === 'shortcuts') notes.push('全域快捷鍵與專注模式會回到預設值。');
      if (scope === 'notes') notes.push('個別表格的卡片與欄位版面也會還原。');
      if (window.settingsCenter?.hasPending(scope)) notes.push('此範圍有待套用內容。若要保留，請先取消並處理待套用項目。');
      $('settings-reset-description').textContent = notes.join('\n');
      const options = $('settings-reset-options');
      options.replaceChildren();
      for (const {key,label} of catalog.protectedSettings) {
        if (!applies(catalog.groupsByKey[key])) continue;
        const row = document.createElement('label'), checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = key;
        row.textContent = label;
        row.prepend(checkbox);
        options.append(row);
      }
      $('settings-reset-optional').hidden = !options.children.length;
      resetDialog.showModal();
    };
    $('btn-settings-reset').addEventListener('click',()=>requestReset('all'));
    $('settings-reset-category').addEventListener('click',()=>requestReset(settings.settingsTab));
    initInfo();
    $('settings-about').addEventListener('click',()=>{if(window.favoritesUI.show('info'))$('info-page').dataset.returnView='settings'});
    $('info-back-to-settings').addEventListener('click',()=>{
      if(window.favoritesUI.show('settings'))$('settings-about').focus();
    });
    cancelReset.addEventListener('click',()=>resetDialog.close());
    resetDialog.addEventListener('cancel',event=>{ if(confirmReset.disabled)event.preventDefault(); });
    confirmReset.addEventListener('click',async()=>{
      if (callbacks.isBusy() || confirmReset.disabled || !resetDialog.open) return;
      const include = [...$('settings-reset-options').querySelectorAll('input')].filter(el=>el.checked).map(el=>el.value);
      confirmReset.disabled = cancelReset.disabled = true;
      $('settings-reset-optional').disabled = true;
      try {
        const defaults = await window.desktopAPI.defaults();
        const plan = catalog.resetPlan(resetScope,DEFAULTS,defaults,settings,include);
        if (Object.keys(plan.native).length) {
          const result = await window.desktopAPI.configure(plan.native);
          syncNative(result.settings);
          $('desktop-settings-status').textContent = result.warning || '桌面偏好已還原';
        }
        update(plan.renderer,{skipNative:true});
        if (['all','workspace'].includes(resetScope)) window.fileTools?.resetPreferences?.();
        window.settingsCenter?.resetLayout?.(resetScope);
        resetDialog.close();
        workbench.clear();
      } catch(error) {
        callbacks.showFailure('無法還原偏好',error);
      } finally {
        confirmReset.disabled = cancelReset.disabled = false;
        $('settings-reset-optional').disabled = false;
      }
    });
    $('btn-settings-export').addEventListener('click',async()=>{
      if(callbacks.isBusy())return;const button=$('btn-settings-export');button.disabled=true;
      try{const configuration=callbacks.getConfiguration();const result=await window.renameAPI.exportSettings({settings:{...settings},shortcuts:window.studioShortcuts.getBindings(),rules:configuration.rules,presets:configuration.presets});
        $('settings-export-status').textContent=result.canceled?'已取消匯出':'已匯出：'+result.path;
      }catch(e){callbacks.showFailure('無法匯出設定',e);}finally{button.disabled=false;}
    });
    $('btn-settings-open-data').addEventListener('click',async()=>{
      try {await window.renameAPI.openDataLocation();}catch(e){callbacks.showFailure('無法開啟資料位置',e);}
    });
    refreshInfo();
  }
  window.settingsUI=Object.freeze({openCategory:group=>{if(!tabs.includes(group)||callbacks?.isBusy()||window.notesUI&&!window.notesUI.canLeave())return false;workbench?.clear();update({settingsTab:group});if(group==='stickers')void window.stickerSettingsUI?.refresh();return window.favoritesUI.show('settings');},get:()=>({...settings}),init,update,refreshInfo,hasOpenDialog:()=>$('settings-reset-dialog').open});
})();
