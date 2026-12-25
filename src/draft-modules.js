'use strict';

const wsRows=()=>[...state.records,...state.library43],sheetRows=()=>wsRows().filter(r=>r.sheet===wsSheet),wsCurrent=()=>sheetRows().find(r=>r.id===wsItem)||sheetRows()[0]
function showWorkspace(id){if(!scene)return navigateNative43('ws',id);
 if(surface==='draft'&&conflict)return showConflict()
 if(id){let r=wsRows().find(x=>x.id===id);if(r){wsSheet=r.sheet;wsItem=id;wsDetails=true;wsQuery='';wsTab='all'}}
 surface='ws';p.win43=false;overlay='';wsFiles=null;floatM?.remove();hide('frame');hide('ws43',false);topbar();wsDraw()
}
function wsDraw(){if(!scene)return;
 wsFiles=null;status()
 let row=wsCurrent();if(row)wsItem=row.id
 let rows=sheetRows(),media=row?.media||[],cnt=media.filter(isImg).length
 let nav=Object.entries(tables).map(([id,o])=>B('sheet43:'+id,id==='travel'?'Camera':id==='simple'?'Archive':'Table2','<span class="grow ellipsis">'+E(o.name.split('／').at(-1).trim())+'</span><small class="badge">'+wsRows().filter(x=>x.sheet===id).length+'</small>',wsSheet===id?'on':'')).join('')
 let tools=B('sort43',wsSort?'ArrowUp':'ArrowDown','更新時間','sm outline')+B('wsDisplay43:cards','LayoutGrid','','sm '+(p.card43!==false?'on':''),'卡片')+B('wsDisplay43:list','List','','sm '+(p.card43===false?'on':''),'清單')
 html('ws43','<aside id="railWs"><h2>資料表</h2>'+nav+'<div class="grow"></div>'+B('library43','Tags','標籤管理','')+B('tool43','SlidersHorizontal','共用預覽偏好','')+'</aside><div class="line" id="lw43" role="separator" aria-label="調整資料表寬度" aria-orientation="vertical" tabindex="0"></div><main id="wsMain"><div class="wsHead">'+B('wsSheets43','Table2','<span class="ellipsis">'+E(tables[wsSheet].name)+'</span>'+I('ChevronDown',14),'sm accent')+'<small class="badge">'+rows.length+'</small><span class="grow"></span>'+B('nav43:draft','NotebookPen','<span class="hideS">返回草稿</span>','sm','返回草稿筆記')+'</div><div class="wsFilter"><div class="searchbox grow">'+I('Search')+T('wsSearch',wsQuery,'搜尋紀錄或標籤','aria-label="搜尋紀錄或標籤"')+'</div>'+tools+'</div><div id="cards43" class="scroll"></div></main><div id="rw43" class="line" role="separator" tabindex="0" aria-label="調整紀錄總覽寬度" aria-orientation="vertical"></div><aside id="overview43" class="scroll"></aside>')
 if(!wsDetails||!row){hide('rw43');hide('overview43')}
 else{
 let f=media.map((x,i)=>[x,i]).filter(([x])=>wsTab==='all'||(wsTab==='img')===isImg(x))
 let gallery=f.map(([item,i])=>'<div class="wfile">'+B('wview43:'+i,'',(isImg(item)?'<img src="'+getSrc(item)+'" alt="">':'<span class="fileLogo">'+I(folder(item)?'Folder':'FileText',28)+'</span>')+'<span class="ellipsis">'+E(photoName(item))+'</span>','',isImg(item)?'預覽 '+photoName(item):item.name)+B('winfo43:'+i,'Ellipsis','','tiny',item.name+' · 檔案資訊')+'</div>').join('')
 html('overview43','<div class="wsHead"><strong>紀錄總覽</strong><div class="grow"></div>'+B('wsTag43','Tags','','sm','設定紀錄標籤')+X('wsClose43')+'</div><div class="wdStack"><h2>'+E(row.title)+'</h2><div class="row">'+(row.tags||[]).map(t=>tag(t,tagFor(t,'workspace',row)?.color||0)).join('')+'<small>'+dt(row.when)+'</small></div>'+meta(Object.entries(row.values).map(([k,v])=>[E(k),E(v)]))+'<div class="wnote"><strong>筆記</strong><p>'+E(row.body||'尚無內容')+'</p></div><div class="between"><strong>'+I('Paperclip',16)+' 附件　'+media.length+'</strong><div>'+B('wlay43:grid','LayoutGrid','','tiny '+(wsLayout==='grid'?'on':''),'縮圖')+B('wlay43:list','List','','tiny '+(wsLayout==='list'?'on':''),'清單')+B('tool43','SlidersHorizontal','','tiny','預覽偏好')+'</div></div>'+tabs('wtab43',{all:'全部',img:'圖片 '+cnt,file:'檔案與資料夾 '+(media.length-cnt)},wsTab)+(gallery?'<div class="wfiles '+wsLayout+'">'+gallery+'</div>':hint('此分類沒有附件。'))+(cnt?B('wsOCR43','ScanText','文字辨識','sm accent'):'')+'</div>')
 }
 $('wsSearch').oninput=()=>{wsQuery=val('wsSearch');wsCards()};wsCards();wsSplit('lw43','wl',222,168,300);wsSplit('rw43','wr',350,294,490)
}
function wsSplit(id,k,df,lo,hi){
 let el=$(id)
 function set(x){x=clamp(x,lo,hi);$('ws43').style.setProperty('--'+k,x+'px');el.setAttribute('aria-valuenow',x);return x}
 el.setAttribute('aria-valuemin',lo);el.setAttribute('aria-valuemax',hi);set(p[k]||df)
 el.ondblclick=()=>{p[k]=set(df);save()}
 el.onkeydown=e=>{if(['Enter','Home'].includes(e.key))el.ondblclick();if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();p[k]=set((p[k]||df)+(k==='wl'?1:-1)*(e.key==='ArrowRight'?12:-12));save()}}
 el.onpointerdown=e=>{if(e.button)return;el.setPointerCapture(e.pointerId);let before=p[k]||df;el.classList.add('drag');el.onpointermove=ev=>p[k]=set(before+(ev.clientX-e.clientX)*(k==='wl'?1:-1));el.onlostpointercapture=()=>{el.onpointermove=null;el.classList.remove('drag');save()}}
}
function wsCards(){
 let parent=$('cards43');parent.classList.toggle('list',p.card43===false)
 let rows=sheetRows().filter(r=>[r.title,r.body,...(r.tags||[]),...Object.values(r.values)].join(' ').toLowerCase().includes(wsQuery.trim().toLowerCase())).sort((a,b)=>(a.when-b.when)*(wsSort?1:-1))
 parent.innerHTML=rows.map(r=>{
 let img=r.media?.filter(isImg)[0]
 return B('visit43:'+r.id,'',(img?'<img src="'+getSrc(img)+'" alt="">':'<div class="leadWs">'+I('FileText',32)+'</div>')+'<span class="innerCard"><strong class="ellipsis">'+E(r.title)+'</strong><span class="ellipsis muted">'+E(r.body||Object.values(r.values)[0]||'尚無紀錄筆記')+'</span><span class="row">'+(r.tags||[]).slice(0,2).map(t=>tag(t,tagFor(t,'workspace',r)?.color||0)).join('')+'<span class="grow"></span><small>'+I('Paperclip',14)+' '+(r.media?.length||0)+'</small></span></span>','wsCard '+(wsDetails&&r.id===wsItem?'current':''))}).join('')||empty('Folder',wsQuery?'找不到相符紀錄':'這張資料表還沒有紀錄',wsQuery?'換個搜尋條件試試。':'從草稿送往工作區，可在這裡查看預覽結果。',B(wsQuery?'clearWS43':'nav43:draft',wsQuery?'RotateCcw':'NotebookPen',wsQuery?'清除搜尋':'開啟草稿筆記','sm on'))
}
function wView(i){
 wsFiles=wsCurrent().media;let f=wsFiles[i];if(!f)return
 if(f.lost||folder(f))return wInfo(i)
 if(isImg(f)||f.demo==='file'||f.text!==undefined){preview(f,'inline',true);if(!isImg(f))qa('#df [data-a^="system:"],#df [data-a^="toCode:"]').forEach(el=>el.remove())}
 else wInfo(i)
}
function wInfo(i){
 let f=wsCurrent().media[i];if(!f)return
 let path=wsCurrent().files?.[i]?.path||f.path
 dialog('附件資訊','<div class="stack"><strong>'+E(photoName(f))+'</strong>'+meta([['實際檔名',E(f.name)],['儲存位置',E(path)],['大小',folder(f)?'資料夾':mb(f.size)]])+hint('原型只顯示位置，不會開啟系統資料夾。')+'</div>',B('path43:'+i,'Copy','複製位置','outline')+primary('close','完成'),520,'Paperclip','readOnly')
}
const scopes43={global:'全域',draft:'草稿筆記',workspace:'資料工作區',fav:'我的收藏',track:'Everything 追蹤'}
function tagTargets(){return [...docs().map(item=>({scope:'draft',item})),...wsRows().map(item=>({scope:'workspace',item})),...state.other43.map(item=>({scope:item.scope,item}))]}
function tagFor(name,scope,who){
 let matches=state.tags43.filter(z=>z.name===name&&[scope,'global'].includes(z.scope))
 return matches.find(z=>who?.tagRefs?.includes(z.id))||matches.find(z=>z.scope==='global')||matches[0]
}
function tagEnsure(){
 for(let {scope,item} of tagTargets())for(let name of item.tags||[])if(!tagFor(name,scope,item))state.tags43.push({id:uid(),name,scope,color:0})
}
function uses(t){return tagTargets().filter(o=>(o.item.tags||[]).some(name=>tagFor(name,o.scope,o.item)?.id===t.id))}
function tagLibrary(reset=true){
 tagEnsure();if(reset){tagScope='all';tagQuery=''}
 dialog('標籤管理','<div class="stack"><div class="row"><div class="searchbox grow">'+I('Search')+T('tagsQ',tagQuery,'搜尋標籤或關聯內容','aria-label="跨模組搜尋"')+'</div>'+S('scope43',{all:'所有範圍',...scopes43},tagScope,'aria-label="適用範圍"')+'</div><div class="tagTbl" id="tagsTbl"></div><small>同名標籤依範圍各自保留。點使用次數查看關聯內容。</small></div>',B('merge43','ArrowRightLeft','合併標籤','sm')+'<span class="grow"></span>'+cancel('close','關閉')+primary('newTag43','新增標籤','Plus'),770,'Tags','library43')
 $('tagsQ').oninput=()=>{tagQuery=val('tagsQ');tagDraw()};$('scope43').onchange=()=>{tagScope=val('scope43');tagDraw()};tagDraw()
}
function tagDraw(){
 let h=state.tags43.filter(t=>(tagScope==='all'||t.scope===tagScope)&&[t.name,scopes43[t.scope],...uses(t).map(({item})=>item.name||item.title)].join(' ').toLowerCase().includes(tagQuery.toLowerCase()))
 html('tagsTbl',h.length?'<div class="tagLine tagHead"><span>標籤</span><span>適用範圍</span><span>使用次數</span><span></span></div>'+h.map(t=>'<div class="tagLine"><span>'+tag(t.name,t.color)+'</span><span>'+scopes43[t.scope]+'</span>'+B('usage43:'+t.id,'',uses(t).length+' 筆 '+I('ChevronRight',13),'sm accent')+B('editTag43:'+t.id,'Pencil','','tiny','編輯標籤 '+t.name)+'</div>').join(''):empty('Search','找不到標籤','可建立新標籤或改用其他搜尋詞。'))
}
function tagEditor(){
 tagEnsure();assignTag(doc,'draft')
}
function assignTag(item,scope){
 tagPick={item,scope,ids:(item.tags||[]).map(n=>tagFor(n,scope,item)?.id).filter(Boolean)}
 let choices=state.tags43.filter(t=>[scope,'global'].includes(t.scope))
 dialog('管理標籤','<div class="stack">'+F('標籤',T('tagInput',(item.tags||[]).join('，'),'旅行，攝影','maxlength="240"'),'以逗號分隔。新標籤預設只用於'+scopes43[scope]+'。')+['global',scope].map(group=>'<strong>'+scopes43[group]+'</strong><div class="quick">'+choices.filter(t=>t.scope===group).map(t=>B('pick43:'+t.id,'',E(t.name),'sm '+(tagPick.ids.includes(t.id)?'on':'outline'))).join('')+'</div>').join('')+'</div>',B('library43','Tags','標籤管理','sm accent')+'<span class="grow"></span>'+cancel()+primary('saveTags','完成','Check'),490,'Tags')
 $('tagInput').focus()
}
function tagForm(t=null){
 tagFocus=t
 dialog(t?'編輯標籤':'新增標籤','<div class="stack">'+F('標籤名稱',T('tagName43',t?.name||'','','maxlength="32"'))+F('適用範圍',S('tagRange43',scopes43,t?.scope||(tagScope==='all'?'global':tagScope),t&&uses(t).length?'disabled':''),t&&uses(t).length?'使用中的標籤可透過合併調整範圍。':'全域標籤可由不同模組選用。')+'<strong>顏色</strong><div class="quick">'+['紫藤','青綠','海藍','琥珀','珊瑚'].map((n,i)=>B('tagColor43:'+i,'',n,'sm tag tone'+i+(i===(t?.color||0)?' colorPick':''))).join('')+'</div><div id="tagErr" class="err"></div></div>',cancel()+primary('tagSave43','儲存','Check'),460,'Tags','',()=>tagLibrary(false))
}
function mergeTags(){if(state.tags43.length<2)return toast('至少要有兩個標籤才能合併。','Info');
 let sel=Object.fromEntries(state.tags43.map(t=>[t.id,t.name+' · '+scopes43[t.scope]]))
 dialog('合併標籤','<div class="stack">'+F('來源標籤',S('from43',sel,state.tags43.at(-2)?.id))+F('合併至',S('to43',sel,state.tags43[0].id))+'<div id="mergeSummary"></div></div>',cancel()+primary('mergeNow43','確認合併','ArrowRightLeft'),480,'Tags','',()=>tagLibrary(false))
 $('from43').onchange=$('to43').onchange=checkMerge;checkMerge()
}
const byTag=id=>state.tags43.find(t=>t.id===id)
function checkMerge(){
 let a=byTag(val('from43')),b=byTag(val('to43')),bad=a===b||b.scope!=='global'&&b.scope!==a.scope
 html('mergeSummary',hint(bad?'請選擇另一個同範圍或全域標籤。':'將更新 '+uses(a).length+' 筆關聯，移除來源標籤並保留「'+E(b.name)+'」的顏色及範圍。',bad?'warn':''))
 q('[data-a=mergeNow43]').disabled=bad;return !bad
}
function tagUses(t){
 let list=uses(t)
 dialog('使用「'+E(t.name)+'」的內容','<div class="stack">'+(list.map(({scope,item})=>B('use43:'+scope+':'+(item.id||scope),'',tag(scopes43[scope],t.color)+'<span class="grow ellipsis">'+E(item.name||item.title||'未命名草稿')+'</span>'+I('ChevronRight'),'option')).join('')||hint('這個標籤尚未使用。'))+'</div>',primary('close','返回'),520,'Tags','',()=>tagLibrary(false))
}
function tagFinish(){if(!scene)commitTagEdits43();wsFiles=null;save();render(true);if(surface==='ws')wsDraw();tagLibrary(false)}
function workspaceAction(k,v,a,f){
 let item=wsCurrent(),t=byTag(v)
 if(surface==='ws'){
 if(k==='am'||k==='rightClick'){menu(a,'附件操作',[['winfo43:'+wsFiles.indexOf(f),'Info','附件資訊'],['path43:'+wsFiles.indexOf(f),'Copy','複製位置'],isImg(f)&&['ocr:'+v,'ScanText','文字辨識']]);return true}
 if(k==='ocr'||k==='ocrIn'){runOCR(f,false);qa('#dialog [data-a=ocrInsert],#dialog [data-a=insertSelection]').forEach(el=>el.remove());return true}
 if(k==='focus'){wsDetails=!wsDetails;wsDraw();return true}
 if(['insertSelection','ocrInsert','remove','insert','delete','toCode'].includes(k))return true
 }
 switch(k){
 case 'clearWS43':wsQuery='';wsDraw();break
 case 'wsSheets43':menuFor(a,Object.fromEntries(Object.entries(tables).map(([id,o])=>[id,o.name])),wsSheet,'sheet43','切換資料表');break
 case 'sheet43':wsSheet=v;wsDetails=innerWidth>820;wsQuery='';wsTab='all';wsDraw();break
 case 'wsDisplay43':p.card43=v==='cards';wsCards();save();break
 case 'wsClose43':wsDetails=false;wsDraw();break
 case 'sort43':wsSort=!wsSort;wsCards();break
 case 'visit43':closeDialog();showWorkspace(v);break
 case 'wlay43':wsLayout=v;wsDraw();break
 case 'wtab43':wsTab=v;wsDraw();break
 case 'wview43':wView(+v);break
 case 'winfo43':wInfo(+v);break
 case 'path43':clipboard(item.files?.[+v]?.path||item.media[+v].path);break
 case 'wsTag43':tagEnsure();assignTag(item,'workspace');break
 case 'wsOCR43':wsFiles=item.media;menu(a,'選擇辨識圖片',wsFiles.filter(isImg).map(f=>['ocr:'+f.id,'ScanText',photoName(f)]));break
 case 'library43':tagLibrary();break
 case 'newTag43':tagForm();break
 case 'editTag43':tagForm(t);break
 case 'usage43':tagUses(t);break
 case 'use43':{let [type,id]=v.split(':');if(type==='draft'){closeDialog();act('nav43:draft');switchDraft(id,true)}else if(type==='workspace')act('visit43:'+id);else{let data=state.other43.find(z=>z.scope===type);dialog(scopes43[type],'<div class="stack"><strong>'+E(data.name)+'</strong><div class="row">'+data.tags.map(t=>tag(t)).join('')+'</div>'+hint('原型只顯示此模組的標籤關聯。')+'</div>',primary('close','返回'),425,'Tags','',()=>tagLibrary(false))}break}
 case 'tagColor43':qa('#dc .quick button').forEach((b,j)=>b.classList.toggle('colorPick',j===+v));modeGuard=true;break
 case 'tagSave43':{
 let name=val('tagName43').trim(),scope=val('tagRange43'),color=qa('#dc .quick button').findIndex(b=>b.classList.contains('colorPick'))
 if(!name||/[,，、]/.test(name)||state.tags43.some(z=>z!==tagFocus&&z.scope===scope&&z.name===name)){html('tagErr','請填寫單一名稱，避免同範圍重複。');break}
 if(tagFocus){for(let {item} of uses(tagFocus))item.tags=[...new Set(item.tags.map(n=>n===tagFocus.name?name:n))];Object.assign(tagFocus,{name,scope,color})}
 else state.tags43.push({name,scope,color,id:uid()})
 tagQuery='';tagScope='all';tagFinish();break}
 case 'merge43':mergeTags();break
 case 'mergeNow43':if(checkMerge()){
 let x=byTag(val('from43')),y=byTag(val('to43'));for(let {item} of uses(x)){item.tags=[...new Set(item.tags.map(n=>n===x.name?y.name:n))];item.tagRefs=[...(item.tagRefs||[]).filter(i=>i!==x.id),y.id]}
 state.tags43=state.tags43.filter(z=>z!==x);tagFinish()
 }break
 case 'pick43':{let names=tagInput(),on=tagPick.ids.includes(t.id)&&names.includes(t.name)
 tagPick.ids=tagPick.ids.filter(id=>byTag(id)?.name!==t.name)
 if(!on)tagPick.ids.push(t.id);$('tagInput').value=[...names.filter(n=>n!==t.name),...(!on?[t.name]:[])].join('，')
 qa('[data-a^="pick43:"]').forEach(b=>b.className='sm '+(tagPick.ids.includes(b.dataset.a.split(':')[1])?'on':'outline'));modeGuard=true;break}
 case 'saveTags':{let names=tagInput(),obj=tagPick.item;if(names.some(n=>n.length>32)){toast('標籤名稱最多 32 字。','Info');break}
 if(obj===doc)checkpoint();obj.tags=names;obj.tagRefs=tagPick.ids;tagEnsure();obj.tagRefs=names.map(n=>tagFor(n,tagPick.scope,obj)?.id)
 if(obj===doc)changed();else save();closeDialog();if(surface==='ws')wsDraw();else render(true);break}
 default:return false
 }return true
}
