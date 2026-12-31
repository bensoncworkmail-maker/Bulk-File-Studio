'use strict';

(() => {
 const $=id=>document.getElementById(id),api=window.stickersAPI;
 if(!api)return;
 const sources=['workspace','tracking','favorites','draft'];
 const dimensions=['width','height','collapsedWidth','collapsedHeight'];
 const checks={'draft-count':'showCount',grip:'showGrip','attachment-hint':'showAttachmentHint',
  'favorite-attachment-label':'favoriteAttachmentLabel','attachment-name':'showAttachmentName','attachment-location':'showAttachmentLocation'};
 let saved,draft,tables=[],pending=false,request=0,visibilityAction='show';
 const status=text=>{$('sticker-settings-status').textContent=text;};
 function enabled(source){return saved?.sources[source]!==false;}
 function pin(source,input){return api.pin(source,input);}
 async function pinTag(scope,tag,callbacks){
  try{
   await pin(scope==='tracking'?'tracking':'favorites',{kind:'tag',scope,tag});
   callbacks.showToast('已釘選標籤便條');
  }catch(error){callbacks.showFailure('無法釘選標籤便條',error);}
 }
 function choices(select,items,value){
  select.replaceChildren();
  for(const {id,label} of items){
   const option=document.createElement('option');
   option.value=id;option.textContent=label;select.append(option);
  }
  select.value=items.some(item=>item.id===value)?value:items[0]?.id||'';
 }
 function renderHeader(){
  const table=tables.find(item=>item.id===$('sticker-settings-table').value);
  const master=$('sticker-settings-master'),item=$('sticker-settings-item');
  const rule=draft?.headers[table?.id]||{master:'title',item:'title'};
  choices(master,[{id:'',label:'不顯示'},...(table?.masterFields||[])],rule.master);
  choices(item,table?.itemFields||[],rule.item);
  master.disabled=!table?.masterFields.length;item.disabled=!table;
 }
 let collapsed=false;
 // Same perceived luminance threshold as desktop-sticker-model.colorText.
 function palette(node,hex){
  if(!/^#[a-f0-9]{6}$/i.test(hex))return;
  const [r,g,b]=hex.slice(1).match(/../g).map(pair=>{
   const c=parseInt(pair,16)/255;
   return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
  });
  node.style.backgroundColor=hex;
  node.style.color=r*.2126+g*.7152+b*.0722>.179?'#000':'#fff';
 }
 function preview(){
  const field=key=>$('sticker-settings-'+key),surface=$('sticker-demo-surface'),head=$('sticker-demo-heading');
  const width=Number(field(collapsed?'collapsedWidth':'width').value),height=Number(field(collapsed?'collapsedHeight':'height').value);
  const opacity=Math.min(100,Math.max(40,Number(field('opacity').value)||100));
  palette(surface,field('color').value);palette(head,field('header-color').value);
  surface.style.width=Math.min(1200,Math.max(120,width))+'px';
  surface.style.opacity=String(opacity/100);
  surface.style.borderRadius=field('radius').value+'px';
  head.style.order=field('position').value==='bottom'?'1':'0';
  const mode=field('status-mode').value,count=field('draft-count').checked;
  $('sticker-demo-status').textContent=mode==='auto'&&design()==='improved'
   ?(count?'接近上限時顯示剩餘字數':'需要處理時顯示')
   :(mode==='always'?'已自動儲存':'編輯時顯示')+(count?' · 9 字元':'');
  for(const sample of $('sticker-settings-form').querySelectorAll('[data-corner]')){
   sample.style.borderRadius=sample.dataset.corner+'px';
   sample.setAttribute('aria-pressed',String(field('radius').value===sample.dataset.corner));
  }
  head.style.minHeight=Math.min(96,Math.max(24,Number(field('collapsedHeight').value)))+'px';
  head.style.textAlign=design()==='v2211'?'start':'center';
  head.textContent=(field('grip').checked?'☰　':'')+(field('show-type').value==='type-and-name'?'紀錄 · ':'')+'工作項目';
  $('sticker-demo-content').hidden=collapsed;
  $('sticker-demo-files').textContent=[field('attachment-view').value==='table'?'附件':'▧',field('attachment-name').checked?'報價單.pdf':'',field('attachment-location').checked?'文件':''].filter(Boolean).join('　');
  $('sticker-demo-caption').textContent=(collapsed?'收合':'展開')+' '+width+' × '+height+' px · 未聚焦 '+opacity+'% · 示意尺寸，儲存後套用';
  $('sticker-demo-toggle').textContent=collapsed?'預覽展開':'預覽收合';
  $('sticker-demo-toggle').setAttribute('aria-expanded',String(!collapsed));
 }
 const design=()=>document.documentElement?.dataset?.toolDesign||'improved';
 function updateDesign(){
  const style=design(),field=$('sticker-settings-radius');
  if(!field||!draft)return;
  field.disabled=style==='legacy';
  field.value=String(style==='legacy'?0:style==='v2211'?draft.radius??8:draft.improvedRadius??0);
  const picker=$('sticker-design');
  if(picker)picker.value=style;
  for(const sample of $('sticker-settings-form').querySelectorAll('[data-corner]'))sample.disabled=field.disabled;
  preview();
 }
 function sync(prefs){
  saved=prefs;draft=structuredClone(prefs);
  window.settingsCenter?.pending('sticker-settings-save',false);
  $('sticker-settings-color').value=prefs.background;
  $('sticker-settings-header-color').value=prefs.headerBackground;
  $('sticker-settings-opacity').value=prefs.opacity;
  updateDesign();
  $('sticker-settings-position').value=prefs.headerPosition||'auto';
  $('sticker-settings-link-gesture').value=prefs.linkGesture||'double';
  $('sticker-settings-status-mode').value=prefs.statusMode||'auto';
  $('sticker-settings-startup').value=prefs.startupVisibility;
  $('sticker-settings-image-open').value=prefs.imageOpen;
  $('sticker-settings-open-click').value=prefs.openClick;
  $('sticker-settings-location-click').value=prefs.locationClick;
  $('sticker-settings-show-type').value=prefs.showStickerType?'type-and-name':'name-only';
  $('sticker-settings-attachment-view').value=prefs.attachmentView;
  for(const [id,key] of Object.entries(checks))$('sticker-settings-'+id).checked=prefs[key];
  for(const [action,enabled] of Object.entries(prefs.attachmentMenu))$('sticker-settings-menu-'+action).checked=enabled;
  for(const key of dimensions)$('sticker-settings-'+key).value=prefs.size[key];
  for(const key of sources)$('sticker-settings-'+key).checked=prefs.sources[key];
  for(const kind of ['favorite','tracking'])for(const key of ['prefix','title'])$('sticker-settings-'+kind+'-'+key).value=prefs[kind][key];
  renderHeader();preview();
 }
 function renderCounts(counts){
  const total=counts.records+counts.files,visibility=$('sticker-settings-visibility');
  $('sticker-settings-count').textContent='已釘選 '+total+' 張 · 桌面顯示 '+counts.visible+' 張';
  visibilityAction=counts.hidden||!counts.visible?'show':'hide';
  visibility.textContent=visibilityAction==='show'?'顯示全部':'隱藏全部';
  for(const action of ['visibility','expand','collapse','clear'])$('sticker-settings-'+action).disabled=!total;
 }
 async function refresh(){
  const id=++request;
  try{
   const state=await api.get();
   if(id!==request)return;
   const current=$('sticker-settings-table').value;
   tables=state.tables;
   choices($('sticker-settings-table'),tables.map(table=>({id:table.id,label:table.group?[table.group,table.name].join(' ／ '):table.name})),current);
   if(!saved)sync(state.preferences);else renderHeader();
   renderCounts(state.counts);
  }catch(error){if(id===request)status(error.message);}
 }
 function init(){
  const form=$('sticker-settings-form');
  $('sticker-demo-toggle').addEventListener('click',()=>{collapsed=!collapsed;preview();});
  for(const sample of $('sticker-settings-form').querySelectorAll('[data-corner]'))sample.addEventListener('click',()=>{
   const field=$('sticker-settings-radius');
   field.value=sample.dataset.corner;field.dispatchEvent(new Event('input',{bubbles:true}));
  });
  document.addEventListener?.('tool-design-change',updateDesign);
  form.addEventListener('input',e=>{
   if(draft&&e.target.id==='sticker-settings-radius'&&design()!=='legacy'){
    draft[design()==='v2211'?'radius':'improvedRadius']=Number(e.target.value);
   }
   preview();
  });
  form.addEventListener('input',e=>{if(!['sticker-settings-table','sticker-design'].includes(e.target.id))window.settingsCenter?.pending('sticker-settings-save',true);});
  $('sticker-settings-table').addEventListener('change',renderHeader);
  for(const key of ['master','item'])$('sticker-settings-'+key).addEventListener('change',()=>{
   const id=$('sticker-settings-table').value;
   if(id&&draft)draft.headers[id]={master:$('sticker-settings-master').value,item:$('sticker-settings-item').value};
  });
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   if(!draft||pending)return;
   pending=true;const save=$('sticker-settings-save');save.disabled=true;
   try{
    const preferences={...draft,background:$('sticker-settings-color').value,
     headerBackground:$('sticker-settings-header-color').value,opacity:Number($('sticker-settings-opacity').value),
     ...(design()==='legacy'?{}:{[design()==='v2211'?'radius':'improvedRadius']:Number($('sticker-settings-radius').value)}),headerPosition:$('sticker-settings-position').value,
     linkGesture:$('sticker-settings-link-gesture').value,statusMode:$('sticker-settings-status-mode').value,startupVisibility:$('sticker-settings-startup').value,
     imageOpen:$('sticker-settings-image-open').value,
     openClick:$('sticker-settings-open-click').value,locationClick:$('sticker-settings-location-click').value,
     showStickerType:$('sticker-settings-show-type').value==='type-and-name',
     attachmentView:$('sticker-settings-attachment-view').value,
     ...Object.fromEntries(Object.entries(checks).map(([id,key])=>[key,$('sticker-settings-'+id).checked])),
     attachmentMenu:Object.fromEntries(Object.keys(draft.attachmentMenu).map(action=>[action,$('sticker-settings-menu-'+action).checked])),
     size:Object.fromEntries(dimensions.map(key=>[key,Number($('sticker-settings-'+key).value)])),
     sources:Object.fromEntries(sources.map(key=>[key,$('sticker-settings-'+key).checked])),
     favorite:{prefix:$('sticker-settings-favorite-prefix').value,title:$('sticker-settings-favorite-title').value},
     tracking:{prefix:$('sticker-settings-tracking-prefix').value,title:$('sticker-settings-tracking-title').value}};
    const result=await window.desktopAPI.configure({desktopStickers:preferences});
    sync(result.settings.desktopStickers);status('已儲存桌面便條設定。');
   }catch(error){status(error.message);}
   finally{pending=false;save.disabled=false;}
  });
  for(const key of ['visibility','expand','collapse','clear'])$('sticker-settings-'+key).addEventListener('click',async()=>{
   const action=key==='visibility'?visibilityAction:key;
   if(action==='clear'&&!window.confirm('取消所有來源的桌面便條釘選？'))return;
   try{renderCounts(await api.control(action));status(action==='clear'?'已取消全部釘選。':'已更新桌面便條。');}
   catch(error){status(error.message);}
  });
  api.onChanged(()=>void refresh());
  window.desktopAPI.onChanged(({settings})=>{
   const next=settings?.desktopStickers;
   if(next&&JSON.stringify(next)!==JSON.stringify(saved))sync(next);
  });
  window.workspaceAPI.onChanged(()=>{if(!$('settings-panel-stickers').hidden)void refresh();});
  $('settings-tab-stickers').addEventListener('click',()=>void refresh());
  void refresh();
 }
 window.stickerSettingsUI=Object.freeze({init,enabled,pin,pinTag,refresh});
})();
