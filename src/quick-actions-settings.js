'use strict';
(() => {
 const $=id=>document.getElementById(id),M=window.quickActionsModel;
 let openFavorite;
 function init({showFailure}){
  let actions=[],choices={sheets:[],masters:[]},editing=null,saving=false,dropTarget='',dropMode='favorites',formRows=[],tagChecks=[];
  const node=(tag,text)=>{const item=document.createElement(tag);if(text!==undefined)item.textContent=text;return item;};
  function appendOptions(root,options){
   for(const [key,label] of options){const option=node('option',label);option.value=key;root.append(option);}
  }
  window.shortcutControls.bind($('quick-action-shortcut'));
  const menuChecks={};for(const [key,label] of Object.entries(M.MENU_ITEMS)){const wrap=node('label'),input=node('input');wrap.className='check-row';input.type='checkbox';input.checked=true;input.id='quick-menu-'+key;menuChecks[key]=input;wrap.append(input,node('span',label));$('quick-action-menu-checks').append(wrap);}
  const iconSelect=$('quick-action-icon');
  for(const [label,icons] of M.ICON_GROUPS){
   const group=node('optgroup');group.label=label;
   appendOptions(group,icons.map(([icon,name])=>[icon,icon+' '+name]));
   iconSelect.append(group);
  }
  const typeSelect=$('quick-action-type');
  for(const [label,types] of M.TYPE_GROUPS){
   const group=node('optgroup');group.label=label;
   appendOptions(group,types.map(type=>[type,type==='open-tag-menu'&&window.favoritesQuickSettings?'開啟標籤收藏清單（快速面板／原生選單）':M.TYPES[type]]));
   typeSelect.append(group);
  }
  appendOptions($('quick-action-page'),Object.entries(M.PAGES));
  const sheet=()=>choices.sheets.find(item=>item.id===$('quick-action-sheet').value);
  function masters(value=''){
   const select=$('quick-action-master');select.replaceChildren();const empty=node('option','不預設，在新增表單選擇');empty.value='';select.append(empty);
   for(const item of choices.masters.filter(item=>item.sheetId===sheet()?.parentSheetId)){const option=node('option',item.title);option.value=item.id;select.append(option);}select.value=value;
   $('quick-action-master-field').hidden=$('quick-action-type').value!=='new-record'||!sheet()?.parentSheetId;
  }
  function formFields(form={}){const root=$('quick-form-fields');root.replaceChildren();formRows=[];const all=sheet()?.fields||[],order=[...(form.fieldOrder||[]).map(id=>all.find(field=>field.id===id)).filter(Boolean),...all.filter(field=>!form.fieldOrder?.includes(field.id))];for(const item of order){const row=node('div');row.className='quick-form-row';const visible=node('input');visible.type='checkbox';visible.checked=!form.hiddenFields?.includes(item.id);const label=node('span',item.label),value=node('input');value.type=item.type==='checkbox'?'checkbox':item.type==='number'?'number':item.type==='date'?'date':'text';if(item.type==='number')value.step='any';const initial=form.defaults?.[item.id];if(item.type==='checkbox')value.checked=initial===true;else value.value=Array.isArray(initial)?initial.join(', '):initial??'';value.placeholder=item.type==='multiselect'?'預設值，以逗號分隔':item.type==='relation'?'由所屬主紀錄設定預設':'預設值（選填）';value.disabled=item.type==='relation'||window.notesModel.structured.isType(item.type);if(window.notesModel.structured.isType(item.type))value.placeholder='請在新增紀錄時輸入';value.setAttribute('aria-label',item.label+'預設值');const up=node('button','↑'),down=node('button','↓');up.type=down.type='button';const move=delta=>{const rows=[...root.children],index=rows.indexOf(row),next=index+delta;if(next<0||next>=rows.length)return;[rows[index],rows[next]]=[rows[next],rows[index]];root.replaceChildren(...rows);};up.addEventListener('click',()=>move(-1));down.addEventListener('click',()=>move(1));row.append(visible,label,value,up,down);root.append(row);formRows.push({id:item.id,type:item.type,options:item.options||[],row,visible,value});}}
  function displayFields(type){
   const select=$('quick-action-display'),value=select.value,options=type==='open-snippets'&&$('quick-action-snippet-action').value==='paste'?[['menu','外部分類選擇窗（保留目標焦點）']]:M.displayOptions(type).filter(([key])=>type!=='open-snippets'||key!=='overlay');
   select.replaceChildren();
   for(const [key,label] of options){const option=node('option',label);option.value=key;select.append(option);}
   select.value=options.some(([key])=>key===value)?value:options[0]?.[0]||'';
   $('quick-action-display-field').hidden=!options.length;
  }
  function fields(){ $('quick-action-tracking-fields').hidden=$('quick-action-type').value!=='everything-tracking';$('quick-action-tag-choices').hidden=!['open-tag-menu','copy-tag-paths'].includes($('quick-action-type').value)||$('quick-action-tag').value!=='selected';const imports=$('quick-action-type').value==='import-paths';const type=$('quick-action-type').value;$('quick-action-snippet-action-field').hidden=type!=='open-snippets';$('quick-action-snippet-field').hidden=type!=='paste-snippet';$('quick-action-menu-items').hidden=type!=='open-tag-menu';$('quick-action-tag-field').hidden=!['open-tag-menu','copy-tag-paths'].includes(type);$('quick-action-query-field').hidden=!['open-tag-menu','copy-tag-paths','open-search','view-logs'].includes(type);const table=['new-record','open-sheet','view-logs'].includes(type);displayFields(type);$('quick-action-scope-field').hidden=type!=='view-logs';$('quick-action-page-field').hidden=type!=='open-page';const toolSelect=$('quick-action-tool');
   const dedicated=type==='open-tag-menu'&&favoriteEditor;
   if(dedicated)for(const key of ['menu-items','tag-field','tag-choices','query-field'])$('quick-action-'+key).hidden=true;
   $('quick-action-save').textContent=dedicated?'編輯收藏設定…':'儲存快捷動作';
   const tools=type==='open-tool'?M.TOOLS:type==='open-floating-tool'?M.FLOATING_TOOLS:null;
   $('quick-action-tool-field').hidden=!tools;
   if(tools){const previous=toolSelect.value;toolSelect.replaceChildren();appendOptions(toolSelect,Object.entries(tools));toolSelect.value=Object.hasOwn(tools,previous)?previous:Object.keys(tools)[0];}$('quick-action-form-config').hidden=type!=='new-record';$('quick-action-table-fields').hidden=!table;$('quick-action-import-fields').hidden=!imports;masters();formFields();}
  const actionPending=dirty=>window.settingsCenter?.pending('quick-action-save',dirty);
  $('quick-action-editor').addEventListener('input',()=>actionPending(true));
  // The generic editor still owns type changes. Tag actions have a dedicated editor and live preview.
  const favoriteEditor=window.favoritesQuickSettings;
  openFavorite=async(id,fromGeneric=false,tab='basic')=>{
   if(saving||!favoriteEditor)return;
   try{
    const settings=await window.desktopAPI.get();
    const previous=id?settings.floatingQuickActions.find(item=>item.id===id):null;
    if(id&&(!previous||(!fromGeneric&&previous.type!=='open-tag-menu')))throw Error('快捷動作已變更，請重新選擇。');
    const seed=fromGeneric?{
     label:$('quick-action-label').value||'我的收藏',shortcut:window.shortcutControls.get($('quick-action-shortcut')),
     enabled:previous?.enabled!==false,icon:$('quick-action-icon').value==='▤'&&!previous?'★':$('quick-action-icon').value,
     buttonDisplay:$('quick-action-button-display').value
    }:undefined;
    await favoriteEditor.open({previous,seed,tab,
     otherType:()=>{
      if(!fromGeneric){
       if(window.settingsUI?.openCategory('floating')===false)return;
       edit(previous,true);
       window.settingsCenter?.reveal(typeSelect);
      }
      typeSelect.focus();
     },
     complete:(result,error)=>{
      if(error){showFailure('試用收藏快捷動作',error);return;}
      if(fromGeneric||(id&&editing===id)){actionPending(false);$('quick-action-editor').open=false;editing=null;}
      actions=result.settings.floatingQuickActions;render();
      $('quick-action-status').textContent=result.warning||'收藏快捷動作已儲存。';
     }
    });
   }catch(error){showFailure('無法編輯收藏快捷動作',error);}
  };
  window.favoritePanelsManager?.init({showFailure});
  $('quick-favorites-add').addEventListener('click',()=>openFavorite(null));
  function edit(action,generic=false){
   if(!generic&&favoriteEditor&&action?.type==='open-tag-menu')return openFavorite(action.id);
   actionPending(false);
   const tracking=$('quick-action-tracking');if(action?.trackingId&&!Array.from(tracking.children).some(option=>option.value===action.trackingId)){const missing=node('option','原追蹤已移除，請重新選擇');missing.value=action.trackingId;tracking.append(missing);}tracking.value=action?.trackingId||'';$('quick-action-tracking-action').value=action?.trackingAction||'open';
   for(const [key,input] of Object.entries(menuChecks))input.checked=action?.menuItems?.[key]!==false;
   $('quick-action-snippet-action').value=action?.snippetAction||'copy';
   $('quick-action-snippet').value=action?.snippetId||choices.snippets?.[0]?.id||'';
   editing=action?.id||null;window.shortcutControls.set($('quick-action-shortcut'),action?.shortcut);$('quick-action-icon').value=action?.icon||'▤';$('quick-action-button-display').value=action?.buttonDisplay||'both';$('quick-action-scope').value=action?.scope||'all';$('quick-action-tag').value=action?.tagKeys?'selected':JSON.stringify(action?.tag??null);renderTagChecks(action?.tagKeys||[]);$('quick-action-query').value=action?.query||'';$('quick-action-label').value=action?.label||'';$('quick-action-type').value=action?.type||'new-record';$('quick-action-sheet').value=action?.sheetId||choices.sheets[0]?.id||'';
   $('quick-action-tags').value=(action?.tags||[]).join(', ');$('quick-action-clipboard').checked=action?.useClipboard===true;fields();$('quick-action-display').value=action?.display||'overlay';masters(action?.masterId||'');$('quick-action-page').value=action?.page||'home';if(action?.tool)$('quick-action-tool').value=action.tool;$('quick-form-tags').value=(action?.tags||[]).join(', ');$('quick-form-columns').value=String(action?.form?.columns||2);$('quick-form-width').value=String(action?.form?.width||480);$('quick-form-height').value=String(action?.form?.height||650);formFields(action?.form||{});$('quick-action-editor').open=true;$('quick-action-label').focus();
  }
  async function persist(next){
   if(saving)return false;saving=true;render();try{const result=await window.desktopAPI.configure({floatingQuickActions:M.normalize(next,true)});actions=result.settings.floatingQuickActions||[];return true;}
   catch(error){showFailure('無法儲存浮動快捷動作',error);return false;}finally{saving=false;render();}
  }
  function actionButton(text,run){const button=node('button',text);button.type='button';button.className='btn btn-ghost';button.disabled=saving;button.addEventListener('click',run);return button;}
  function dropOptions(){
   const select=$('quick-action-drop-target');select.replaceChildren();const empty=node('option',dropMode==='records'?'請選擇新增紀錄快捷動作':'使用拖放收藏標籤');empty.value='';select.append(empty);
   const allowed=actions.filter(item=>['new-record','import-paths'].includes(item.type)&&(dropMode!=='records'||item.type==='new-record')&&(dropMode!=='import'||item.type==='import-paths'));for(const item of allowed){const option=node('option',item.label+' · '+M.TYPES[item.type]);option.value=item.id;select.append(option);}
   if(dropTarget&&!allowed.some(item=>item.id===dropTarget)){const missing=node('option','原動作已移除或與用途不符，請重新選擇');missing.value=dropTarget;select.append(missing);}select.value=dropTarget;select.disabled=saving||['favorites','ask'].includes(dropMode);
  }
  const query=$('desktop-action-query');
  let showButtons=true;
  const displayName=item=>item.type==='open-tag-menu'?(item.favoriteView==='panel'?'我的收藏 · 獨立快速面板':'我的收藏 · 原生選單'):M.TYPES[item.type];
  function filterActions(){
   const key=query.value?.toLocaleLowerCase().trim()||'';
   let count=0;
   for(const [index,item]of actions.entries()){
    const row=$('quick-action-list').children[index];
    row.hidden=!([item.label,item.icon,M.TYPES[item.type],displayName(item),item.shortcut].join(' ').toLocaleLowerCase().includes(key));
    if(!row.hidden)count++;
   }
   const enabled=actions.filter(item=>item.enabled);
   $('desktop-action-count').textContent=(key?'符合 '+count+' / '+actions.length+' 項':'共 '+actions.length+' 項')+' · 工具列顯示 '+enabled.length+' 項';
   const strip=$('quick-layout-demo');
   strip.replaceChildren();
   if(!showButtons||!enabled.length){
    strip.append(node('small',showButtons?'勾選動作後，在這裡預覽按鈕順序。':'目前已關閉自訂快捷按鈕。'));
    return;
   }
   for(const item of enabled){
    const example=node('span',item.buttonDisplay==='icon'?item.icon||item.label:item.buttonDisplay==='text'?item.label:[item.icon,item.label].filter(Boolean).join(' '));
    example.title=item.label;
    strip.append(example);
   }
  }
  query.addEventListener('input',filterActions);
  function render(){dropOptions();
   const root=$('quick-action-list');root.replaceChildren();for(const [index,item] of actions.entries()){
    const row=node('div');row.className='quick-action-row';const visible=node('input');visible.type='checkbox';visible.checked=item.enabled;visible.disabled=saving;visible.title='在浮動工具列顯示按鈕';visible.setAttribute('aria-label','顯示 '+item.label+' 按鈕');visible.addEventListener('change',()=>{
     if(item.type==='open-tag-menu'&&!visible.checked&&!item.shortcut){
      visible.checked=true;$('quick-action-status').textContent='請先設定快捷鍵，再隱藏收藏按鈕。';return;
     }
     return persist(actions.map(value=>value.id===item.id?{...value,enabled:visible.checked}:value));
    });
    const label=node('div'),name=node('strong',item.label),target=choices.sheets.find(sheet=>sheet.id===item.sheetId);label.append(name,node('small',displayName(item)+' · '+(item.type==='everything-tracking'?({'open':'開啟追蹤','copy':'複製完整搜尋式','refresh':'立即更新','menu':'追蹤選單'}[item.trackingAction]+' ／ '+(item.trackingId?(choices.trackingQueries||[]).find(row=>row.id===item.trackingId)?.name||'追蹤已移除':'全部追蹤')):item.type==='import-paths'?(item.tags.join('、')||'不預設標籤'):(['open-tag-menu','copy-tag-paths'].includes(item.type)?(item.tagKeys?item.tagKeys.map(key=>key||'未分類').join('、'):item.tag===null?'全部收藏':item.tag||'未分類')+ (item.query?' · '+item.query:''):item.type==='paste-snippet'?((choices.snippets||[]).find(row=>row.id===item.snippetId)?.name||'片段已移除，請重新選擇'):item.type==='open-search'?(item.query||'空白搜尋'):item.type==='open-reminders'?'主視窗全部排程':item.type==='quick-capture'?'選擇表格後開啟表單':item.type==='new-master'?'從群組選擇主表':item.type==='open-drafts'?'草稿視窗':item.type==='open-prompt-builder'?'獨立提示詞視窗':item.type==='sticker-controls'?'顯示／隱藏、展開／收合全部':item.type==='open-share'?'主視窗共享管理':['view-logs','open-planning','open-snippets'].includes(item.type)?[M.displayOptions(item.type).find(([key])=>key===item.display)?.[1],target?.name,item.type==='view-logs'?(item.scope==='master'?'按主紀錄':'全部紀錄'):null].filter(Boolean).join(' ／ '):item.type==='open-page'?M.PAGES[item.page]:['open-tool','open-floating-tool'].includes(item.type)?(item.type==='open-floating-tool'?M.FLOATING_TOOLS:M.TOOLS)[item.tool]:['share-check','share-publish'].includes(item.type)?'依共享設定範圍':target?target.area+' ／ '+target.name:'表格已移除，請重新選擇'))));
    const up=actionButton('↑',()=>{if(index===0)return;const next=[...actions];[next[index-1],next[index]]=[next[index],next[index-1]];return persist(next);});up.disabled=saving||index===0;up.setAttribute('aria-label','上移 '+item.label);
    const down=actionButton('↓',()=>{if(index===actions.length-1)return;const next=[...actions];[next[index+1],next[index]]=[next[index],next[index+1]];return persist(next);});down.disabled=saving||index===actions.length-1;down.setAttribute('aria-label','下移 '+item.label);
    row.append(visible,label,actionButton('編輯',()=>edit(item)),up,down,actionButton('移除',()=>persist(actions.filter(value=>value.id!==item.id))));root.append(row);
   }
   filterActions();
   if(!actions.length)root.append(node('p','尚無快捷動作。勾選要在浮動工具列顯示的按鈕。'));
   $('quick-favorites-add').disabled=$('quick-action-add').disabled=saving||actions.length>=M.LIMIT;$('quick-action-save').disabled=saving;$('quick-action-refresh').disabled=saving;
  }
  function renderTagChecks(selected){const root=$('quick-action-tag-checks');root.replaceChildren();tagChecks=[];const tags=[{key:'',name:'未分類'},...(choices.tags||[])];for(const key of selected)if(!tags.some(tag=>tag.key===key))tags.push({key,name:key+'（目前不存在）'});for(const tag of tags){const label=node('label'),check=node('input');label.className='check-row';check.type='checkbox';check.checked=selected.includes(tag.key);label.append(check,node('span',tag.name));root.append(label);tagChecks.push({key:tag.key,check});}}
  $('quick-action-snippet-action').addEventListener('change',fields);
  $('quick-action-tag').addEventListener('change',()=>{$('quick-action-tag-choices').hidden=$('quick-action-tag').value!=='selected';});
  async function refresh(){
   try{const [settings,data]=await Promise.all([window.desktopAPI.get(),window.desktopAPI.quickActionOptions()]);showButtons=settings.floatingShowQuickActions!==false;actions=settings.floatingQuickActions||[];dropTarget=settings.floatingDropActionId||'';dropMode=settings.floatingDropMode||'favorites';choices=data;const tracking=$('quick-action-tracking'),trackingValue=tracking.value;tracking.replaceChildren();appendOptions(tracking,[['','全部追蹤（僅開啟／選單）'],...(data.trackingQueries||[]).map(item=>[item.id,item.name+(item.enabled?'':'（已暫停）')])]);if(trackingValue&&!data.trackingQueries?.some(item=>item.id===trackingValue)){const missing=node('option','原追蹤已移除，請重新選擇');missing.value=trackingValue;tracking.append(missing);}tracking.value=trackingValue||'';$('quick-action-snippet').replaceChildren();appendOptions($('quick-action-snippet'),(data.snippets||[]).map(item=>[item.id,(item.category?item.category+' ／ ':'')+item.name]));const tagSelect=$('quick-action-tag'),oldTag=tagSelect.value;tagSelect.replaceChildren();for(const item of [{key:null,name:'全部收藏'},{key:'',name:'未分類'},...(choices.tags||[])]){const option=node('option',item.name);option.value=JSON.stringify(item.key);tagSelect.append(option);}const multiple=node('option','勾選多個標籤…');multiple.value='selected';tagSelect.append(multiple);renderTagChecks(tagChecks.filter(item=>item.check.checked).map(item=>item.key));for(const action of actions)if(['open-tag-menu','copy-tag-paths'].includes(action.type)&&!Array.from(tagSelect.children).some(option=>option.value===JSON.stringify(action.tag))){const option=node('option',action.tag+'（目前不存在）');option.value=JSON.stringify(action.tag);tagSelect.append(option);}tagSelect.value=oldTag||'null';const selected=$('quick-action-sheet').value;const select=$('quick-action-sheet');select.replaceChildren();for(const item of choices.sheets){const option=node('option',item.area+' ／ '+item.name);option.value=item.id;select.append(option);}select.value=choices.sheets.some(item=>item.id===selected)?selected:choices.sheets[0]?.id||'';masters();render();}
   catch(error){$('quick-action-status').textContent=String(error.message||error);}
  }
  $('quick-action-drop-target').addEventListener('change',async()=>{if(saving)return;try{const result=await window.desktopAPI.configure({floatingDropActionId:$('quick-action-drop-target').value});dropTarget=result.settings.floatingDropActionId||'';$('quick-action-drop-status').textContent='拖放目標已儲存。';dropOptions();}catch(error){showFailure('拖放設定未完成',error);dropOptions();}});
  $('quick-action-add').addEventListener('click',()=>edit());$('quick-action-type').addEventListener('change',()=>{
   fields();if(favoriteEditor&&typeSelect.value==='open-tag-menu')void openFavorite(editing,true);
  });$('quick-action-sheet').addEventListener('change',()=>{masters();formFields();});$('quick-action-refresh').addEventListener('click',refresh);
  $('quick-action-save').addEventListener('click',async()=>{
   if(saving)return;const type=$('quick-action-type').value,input={id:editing||crypto.randomUUID(),label:$('quick-action-label').value,shortcut:window.shortcutControls.get($('quick-action-shortcut')),icon:$('quick-action-icon').value,buttonDisplay:$('quick-action-button-display').value,type,enabled:actions.find(item=>item.id===editing)?.enabled!==false};
   if(favoriteEditor&&type==='open-tag-menu')return openFavorite(editing,true);
   if(type==='everything-tracking'){input.trackingId=$('quick-action-tracking').value||null;input.trackingAction=$('quick-action-tracking-action').value;}
   if(type==='open-snippets')input.snippetAction=$('quick-action-snippet-action').value;
   if(type==='paste-snippet')input.snippetId=$('quick-action-snippet').value;
   if(type==='open-tag-menu')input.menuItems=Object.fromEntries(Object.entries(menuChecks).map(([key,input])=>[key,input.checked]));
   if(M.displayOptions(type).length){
    input.display=$('quick-action-display').value;
    if(type==='view-logs'){input.sheetId=$('quick-action-sheet').value;input.scope=$('quick-action-scope').value;input.query=$('quick-action-query').value;}
   }else if(type==='import-paths'){input.tags=$('quick-action-tags').value.split(/[,，\n]/).map(value=>value.trim()).filter(Boolean);input.useClipboard=$('quick-action-clipboard').checked;}
   else if(['open-tag-menu','copy-tag-paths','open-search'].includes(type)){input.query=$('quick-action-query').value;if(type!=='open-search'){if($('quick-action-tag').value==='selected'){input.tag=null;input.tagKeys=tagChecks.filter(item=>item.check.checked).map(item=>item.key);}else input.tag=JSON.parse($('quick-action-tag').value||'null');}}else if(type==='open-page')input.page=$('quick-action-page').value;else if(['open-tool','open-floating-tool'].includes(type))input.tool=$('quick-action-tool').value;else if(['new-record','open-sheet'].includes(type)){input.sheetId=$('quick-action-sheet').value;if(type==='new-record'&&sheet()?.parentSheetId&&$('quick-action-master').value)input.masterId=$('quick-action-master').value;}
   if(type==='new-record'){const defaults={};for(const item of formRows){if(item.value.disabled)continue;const value=item.type==='checkbox'?item.value.checked:item.type==='number'?(item.value.value===''?'':Number(item.value.value)):item.type==='multiselect'?item.value.value.split(/[,，]/).map(text=>text.trim()).filter(Boolean):item.value.value;if(item.type==='select'&&value!==''&&!item.options.includes(value)||item.type==='multiselect'&&value.some(option=>!item.options.includes(option))){showFailure('預設值無效','請使用欄位已有的選項');return;}if(value!==''&&(!Array.isArray(value)||value.length))defaults[item.id]=value;}input.form={columns:Number($('quick-form-columns').value),width:Number($('quick-form-width').value),height:Number($('quick-form-height').value),fieldOrder:[...$('quick-form-fields').children].map(row=>formRows.find(item=>item.row===row).id),hiddenFields:formRows.filter(item=>!item.visible.checked).map(item=>item.id),defaults};input.tags=$('quick-form-tags').value.split(/[,，]/).map(tag=>tag.trim()).filter(Boolean);}
   try{const clean=M.normalize([input],true)[0],next=editing?actions.map(item=>item.id===editing?clean:item):[...actions,clean];if(editing&&!next.some(item=>item.id===editing))next.push(clean);if(await persist(next)){actionPending(false);$('quick-action-editor').open=false;editing=null;$('quick-action-status').textContent='快捷動作已儲存，浮動工具同步更新。';}}
   catch(error){showFailure('快捷動作設定未完成',error);}
  });
  window.everythingAPI?.onTrackingChanged(()=>{if(!$('quick-action-editor').open)void refresh();});
  window.desktopAPI.onChanged(payload=>{if(payload.settings){showButtons=payload.settings.floatingShowQuickActions!==false;actions=payload.settings.floatingQuickActions||[];dropTarget=payload.settings.floatingDropActionId||'';dropMode=payload.settings.floatingDropMode||'favorites';render();}});render();refresh();
 }
 window.quickActionsSettingsUI=Object.freeze({init,openFavorite:(id,tab)=>openFavorite?.(id,false,tab)});
})();
