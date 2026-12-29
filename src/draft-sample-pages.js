'use strict';
let hub45state={}
const examples45={
 prompt:[['行程規劃','請將以下拍攝地點排成一日行程，標註交通、停留時間及備案。'],['檢閱文件','請找出說明中尚未交代的條件，依重要性列出修訂建議。']],
 rules:[['依拍攝月份分類','照片／2026-12／鼻頭角燈塔.png'],['依檔案類型分類','文件／海岸步道地圖.pdf']],
 repair:[['旅行企劃','D:\\旅行企劃\\海岸步道地圖.pdf'],['工作區附件','D:\\素材庫\\鼻頭角燈塔.png']],
 tools:[['統一檔名前綴','鼻頭角燈塔.png'],['移除檔名前綴','海岸_車票.jpg']]
}
function entries45(k){
 const noteRows=docs().map(d=>({key:d.id,headline:title(d),txt:docText(d),id:d.id,page:'draft',tag:types[d.type],icon:typeIc[d.type]}))
 const workRows=wsRows().map(r=>({key:r.id,headline:r.title,txt:r.body||r.table,id:r.id,page:'ws',tag:r.table,icon:'Stack'}))
 const other=state.other43.map(r=>({key:r.id,headline:r.name,txt:r.body,page:r.scope,tag:r.tags.join(' · '),icon:pages44[r.scope]?.[0]}))
 if(k==='home')return groups45.flatMap(([g,keys])=>keys.filter(key=>key!==k).map(key=>({key,headline:pages44[key][1],tag:g,txt:g+'　／　'+pages44[key][1],page:key,icon:pages44[key][0]})))
 if(k==='zip')return noteRows.map((x,i)=>({...x,file:pad(i+1)+'_'+x.headline.replace(/[\\/:*?"<>|]/g,'-').slice(0,55)+'.txt',tag:'純文字 · '+mb(new Blob([x.txt]).size)}))
 if(k==='search')return [...noteRows,...workRows,...other]
 if(k==='track'||k==='fav')return other.filter(x=>x.page===k)
 if(k==='boardday')return docs().flatMap(d=>d.items.map(o=>({key:o.id,headline:o.name||'未命名項目',txt:title(d)+'\n'+(o.date||'日期待定'),tag:states[o.status]||'未排程',page:'draft',id:d.id,icon:'CalendarClock'})))
 if(k==='snip')return [...(state.snippets43||[]),{title:'拍攝集合通知',text:'請於 08:40 在瑞芳車站前集合。'},{title:'行程確認',text:'已確認明日交通，記得攜帶雨具。'}].map((x,i)=>({key:''+i,headline:x.title,txt:x.text,tag:'文字片段',icon:'FileText'}))
 return (examples45[k]||[]).map(([headline,txt],i)=>({key:''+i,headline,txt,tag:'本機範例',icon:pages44[k][0]}))
}
function page45(k){
 if(!scene)return
 if(!pages44[k])return
 floatM?.remove();surface=k;p.win43=false;wsFiles=null
 hide('frame');hide('tagPage44');hide('ws43');hide('hub45',false)
 topbar();status()
 let st=hub45state[k]??={q:'',chosen:null,sel:new Set(),rev:false,extra:{}}
 let icon=pages44[k][0],heading=pages44[k][1],isZip=k==='zip'
 if(k==='compare')return compare45()
 html('hub45','<section class="module45"><div class="title45"><h2>'+I(icon,21)+heading+'</h2><span class="badge" id="found45"></span><span class="grow"></span>'+(isZip?primary('pack45','匯出 ZIP','Download'):B('custom44','SlidersHorizontal','<span class="hideXS">快捷導覽</span>','outline','自訂快捷導覽'))+'</div><div class="hubRow45"><div class="searchbox grow">'+I('Search')+T('hubQ45',st.q,k==='search'?'搜尋草稿、工作區、收藏與追蹤…':'搜尋'+heading+'…','aria-label="搜尋項目"')+B('clearQ45','X','','tiny','清除搜尋')+'</div>'+B('reverse45','ArrowDownWideNarrow',st.rev?'反向':'排序','outline sm')+(isZip?B('allPack45','SquareCheck','全選','outline sm'):'')+'</div><div class="split45"><div id="rows45" class="scroll"></div><article id="detail45" class="scroll"></article></div></section>')
 $('hubQ45').oninput=()=>{st.q=val('hubQ45');rows45()}
 rows45()
}
function rows45(){
 let st=hub45state[surface],all=entries45(surface),k=surface,isZip=k==='zip',ls=all.filter(r=>[r.headline,r.txt,r.tag,r.file].join(' ').toLowerCase().includes(st.q.toLowerCase().trim()))
 if(st.rev)ls.reverse()
 let item=ls.find(r=>r.key===st.chosen)||ls[0];st.chosen=item?.key
 $('found45').textContent=ls.length+' 項'
 q('#hub45 [data-a=clearQ45]').hidden=!st.q
 html('rows45',ls.map(r=>'<div class="toolRow45 '+(r===item?'cur45':'')+'">'+(isZip?B('chooseZip45:'+r.key,st.sel.has(r.key)?'SquareCheck':'Square','','sm '+(st.sel.has(r.key)?'accent':''),'選取 '+E(r.file),'aria-pressed="'+st.sel.has(r.key)+'"'):'')+B('detail45:'+r.key,'','<span class="ico45">'+I(r.icon)+'</span><span class="grow"><strong>'+E(r.file||r.headline)+'</strong><small>'+E(r.tag)+'</small></span>'+I('ChevronRight',15),'hit45')+'</div>').join('')||empty('SearchX','沒有相符結果','可修改關鍵字再搜尋。',B('clearQ45','X','清除搜尋','on sm')))
 if(!item){html('detail45','');return}
 let extra=st.extra[item.key]??'',prefs={rules:'加入資料夾',tools:'檔名前綴',repair:'新資料夾位置',prompt:'補充需求'}[k]
 let op=prefs?F(prefs,T('replace45',extra,{rules:'相簿',tools:'海岸_',repair:'E:\\備份',prompt:'請以表格呈現'}[k]))+'<div class="box stack tight"><small>結果預覽</small><p id="result45"></p></div>'+hint('僅更新範例預覽，原始檔案與路徑保持不變。'):''
 let extraActions=isZip?hint('已選 '+st.sel.size+' 份草稿。匯出時只打包可讀文字，保留原稿與所有附件。'):(item.page&&k!==item.page?primary('target45','開啟'+pages44[item.page][1],'ArrowRight'):B('copy45','Copy','複製內容','outline'))
 html('detail45','<div class="stack"><div class="row">'+tag(isZip?'打包草稿':E(item.tag),0)+'</div><h2>'+E(item.headline)+'</h2><p>'+E(item.txt||'（此項目沒有文字）')+'</p>'+op+'<div class="quick">'+extraActions+(!isZip&&k!=='home'?B('to45:tags','Tags','標籤管理','sm accent'):'')+'</div></div>')
 if($('replace45')){
 $('replace45').oninput=()=>{let v=st.extra[item.key]=val('replace45'),x=item.txt
 $('result45').textContent=k==='prompt'?x+'\n'+v:k==='repair'&&v?v.replace(/[\\/]$/,'')+'\\'+x.split('\\').at(-1):k==='tools'&&item.key==='1'?(v&&x.startsWith(v)?x.slice(v.length):x):k==='rules'&&v?v+'/'+x:v+x}
 $('replace45').oninput()
 }
}
function compare45(){
 const st=hub45state.compare
 const pane=(id,l,v)=>F(l,'<textarea id="'+id+'" rows="7">'+E(v)+'</textarea>')
 html('hub45','<section class="module45"><div class="title45"><h2>'+I('GitCompare',21)+'檔案比較</h2><span class="grow"></span>'+B('swap45','ArrowRightLeft','交換','outline')+'</div><div class="compare45">'+pane('oldText45','原始文字',st.a??'瑞芳 08:40\n鼻頭角 09:20\n南雅 16:30')+pane('newText45','修改後',st.b??'瑞芳 08:40\n鼻頭角 09:40\n南雅 16:30\n回程 17:15')+'</div><div class="box stack" id="diff45"></div></section>')
 $('oldText45').oninput=$('newText45').oninput=()=>{let a=(st.a=val('oldText45')).split('\n'),b=(st.b=val('newText45')).split('\n')
 let rows=Array.from({length:Math.max(a.length,b.length)},(_,i)=>a[i]===b[i]?'':'<div class="compare45"><span class="err">− '+E(a[i]||'')+'</span><span class="good">＋ '+E(b[i]||'')+'</span></div>').filter(Boolean)
 html('diff45','<strong>'+rows.length+' 行差異</strong>'+rows.join(''))};$('oldText45').oninput()
}
function pageAction45(k,v,i,a){
 let st=hub45state[surface];if(!st)return false
 let item=()=>entries45(surface).find(r=>r.key===st.chosen)
 switch(k){
 case 'clearQ45':$('hubQ45').value='';$('hubQ45').oninput();$('hubQ45').focus();break
 case 'detail45':st.chosen=v;rows45();break
 case 'reverse45':st.rev=!st.rev;page45(surface);break
 case 'target45':{let t=item();if(t.page==='draft'&&t.id){switchDraft(t.id);delete lastPos45.draft}
 if(t.page==='ws'&&t.id)showWorkspace(t.id);else route45(t.page);break}
 case 'copy45':{let t=$('result45')?.textContent||item().txt;navigator.clipboard?.writeText(t).then(()=>toast('已複製')).catch(()=>dialog('複製內容','<textarea readonly>'+E(t)+'</textarea>',primary('close','完成')));break}
 case 'swap45':[st.a,st.b]=[st.b,st.a];compare45();break
 case 'chooseZip45':if(st.sel.has(v))st.sel.delete(v);else st.sel.add(v);st.chosen=v;rows45();break
 case 'allPack45':{let keys=qa('#rows45 [data-a^="chooseZip45:"]').map(b=>b.dataset.a.split(':')[1]),del=keys.every(k=>st.sel.has(k));for(let id of keys)if(del)st.sel.delete(id);else st.sel.add(id);rows45();break}
 case 'pack45':{let entries=entries45('zip').filter(r=>st.sel.has(r.key))
 if(!entries.length){toast('請先勾選要打包的草稿。','Info');break}
 // F1 exercises the same archive writer without a filesystem save dialog.
 const current=scene
 api.sampleArchive(entries.map(({file,txt})=>({file,txt}))).then(bytes=>{
  if(scene===current)toast('已建立範例 ZIP · '+mb(bytes)+'，情境模擬不會寫入檔案。','Check')
 },nativeFailure);break}
 default:return false
 }
 return true
}
