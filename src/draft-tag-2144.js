'use strict';

// Scoped tag catalogue
const newTagState44=()=>({scope:'all',q:'',sort:'use',ids:new Set(),lead:null,current:'',open:innerWidth>840,from:null,undo:null,split:false})
let t44=newTagState44()
const scope44={all:'全部標籤',...scopes43,pinned:'常用標籤',unused:'未使用標籤'}
const ts44={all:'Tags',global:'Layers',draft:'NotebookPen',workspace:'Stack',fav:'Star',track:'Search',pinned:'Pin',unused:'Inbox44'}
const linkedName44=r=>r.name||r.title||title(r)||'未命名'
const visibleTags44=()=>state.tags43.filter(t=>t44.scope==='all'||t.scope===t44.scope||t44.scope==='pinned'&&t.pin||t44.scope==='unused'&&!uses(t).length).filter(t=>[t.name,scopes43[t.scope],...uses(t).map(r=>linkedName44(r.item))].join(' ').toLowerCase().includes(t44.q.trim().toLowerCase())).sort((a,b)=>t44.sort==='name'?a.name.localeCompare(b.name,'zh-Hant'):t44.sort==='time'?(b.last||0)-(a.last||0):t44.sort==='scope'?a.scope.localeCompare(b.scope):uses(b).length-uses(a).length)
function tagLibrary(reset=true){
 if(surface==='draft'&&conflict)return showConflict()
 if(surface!=='tags'){
 returnTag44={page:surface,win:p.win43,paper:$('paper').scrollTop,top:$('cards43')?.scrollTop||0,focus:lastCursor}
 if(reset){t44.open=innerWidth>900;t44.scope='all';t44.q='';t44.ids.clear();t44.current=''}
 }
 closeDialog();floatM?.remove();tagEnsure();surface='tags';p.win43=false;wsFiles=null;showTags44()
}
function backTag44(){
 let back=returnTag44
 if(!scene&&back?.page==='ws'){navigateNative43('ws');return}
 if(scene&&back?.page&&!['ws','draft','tags'].includes(back.page))page45(back.page);else if(back?.page==='ws'){showWorkspace();$('cards43').scrollTop=back.top}
 else{nav44(back?.win?'win':'draft');if(back){$('paper').scrollTop=back.paper;back.focus?.isConnected&&back.focus.focus({preventScroll:true})}}
 if(chosen44){let t=chosen44;chosen44=null;assignTag(t.item,t.scope);$('tagInput').value=t.entry;tagPick.ids=t.ids.filter(id=>!!byTag(id));qa('#dc [data-a^="pick43:"]').forEach(b=>{let ok=tagPick.ids.includes(b.dataset.a.slice(7));b.classList.toggle('on',ok);b.classList.toggle('outline',!ok)});modeGuard=true}
}
function split44(id,root,key,lo,hi,right,df){
 let bar=$(id),panel=$(root),side=right?-1:1,init=p[key]||df
 function set(n){n=clamp(n,lo,hi);p[key]=n;panel.style.setProperty(right?'--tr':'--tl',n+'px');bar.setAttribute('aria-valuenow',n)}
 set(init);bar.setAttribute('aria-valuemin',lo);bar.setAttribute('aria-valuemax',hi)
 bar.ondblclick=()=>{set(df);save()};bar.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','Enter','End'].includes(e.key)){e.preventDefault();set(e.key==='End'?hi:e.key==='Home'||e.key==='Enter'?df:p[key]+side*(e.key==='ArrowRight'?12:-12));save()}}
 bar.onpointerdown=e=>{if(e.button)return;let x=p[key];bar.setPointerCapture(e.pointerId);bar.classList.add('drag');bar.onpointermove=ev=>set(x+side*(ev.clientX-e.clientX));bar.onlostpointercapture=()=>{bar.onpointermove=null;bar.classList.remove('drag');save()}}
}
const divider44=(id,txt)=>'<div class="line" id="'+id+'" role="separator" aria-label="調整'+txt+'寬度" aria-orientation="vertical" tabindex="0" title="拖曳調整，方向鍵微調，按兩下還原"></div>'
function showTags44(){hide('hub45');
 let old=$('tagList44')?.scrollTop||0;hide('frame');hide('ws43');hide('tagPage44',false)
 topbar();status()
 html('tagPage44','<aside id="tagRail44" class="scroll"><div class="title44"><h2>標籤管理</h2>'+B('tCollapse44','PanelLeft','','sm','收合範圍側欄')+'</div><div id="tScopes44"></div><div class="grow"></div>'+B('backTag44','ArrowLeft','返回'+(pages44[returnTag44?.page]?.[1]||'草稿筆記'),'muted return44')+'</aside>'+divider44('tl44','範圍側欄')+
 '<main id="tCenter44"><div class="title44">'+B('tScopes44','PanelLeft','','showScope44','選擇標籤範圍')+'<h2 id="tTitle44"></h2><span id="tCount44" class="badge"></span><span class="grow"></span>'+B('merge43','ArrowRightLeft','<span>合併標籤</span>','merge44','合併標籤')+B('tagView44','Settings2','','','標籤檢視設定')+B('newTag43','Plus','新增標籤','primary')+'</div>'+
 '<div class="finder44"><div class="searchbox grow">'+I('Search')+T('tagsQ',t44.q,'搜尋標籤或關聯內容','aria-label="搜尋標籤或關聯內容"')+B('tClear44','X','','tiny','清除搜尋','id="tClear44"')+'</div>'+S('scope43',scope44,t44.scope,'aria-label="適用範圍"')+S('tSort44',{use:'使用次數 ↓',time:'最近使用',name:'標籤名稱',scope:'適用範圍'},t44.sort,'aria-label="排序"')+'</div><div id="tBulk44"></div><div id="tagList44" class="scroll"></div></main>'+
 '<button aria-label="關閉標籤總覽" data-a="tClose44" id="tBackdrop44" tabindex="-1"></button>'+divider44('tr44','標籤總覽')+'<aside id="tRight44" class="scroll"></aside>')
 $('tagsQ').oninput=()=>{t44.q=val('tagsQ');t44.ids.clear();t44.lead=null;tagDraw44()}
 $('scope43').onchange=()=>act('ts44:'+val('scope43'))
 $('tSort44').onchange=()=>{t44.sort=p.tagSort44=val('tSort44');save();tagDraw44()}
 split44('tl44','tagPage44','tagL44',166,316,false,224);split44('tr44','tagPage44','tagR44',288,472,true,338)
 tagDraw44();$('tagList44').scrollTop=old;resizeTag44()
}
function resizeTag44(){
 let page=$('tagPage44');if(!page||!$('tl44'))return
 page.classList.toggle('noRail44',innerWidth<1050||!!p.hideTL44)
 page.classList.toggle('overlay44',innerWidth<Math.max(860,(p.hideTL44||innerWidth<1050?0:p.tagL44)+p.tagR44+510))
 page.classList.toggle('tOpen44',!!t44.open)
}
function tagDraw44(){
 if(surface!=='tags')return
 let tags=visibleTags44(),all=state.tags43
 if(!tags.some(t=>t.id===t44.current))t44.current=tags[0]?.id
 html('tScopes44',Object.keys(scope44).map(k=>(k==='global'?'<small>適用範圍</small>':k==='pinned'?'<hr>':'')+B('ts44:'+k,ts44[k],'<span class="grow ellipsis">'+scope44[k]+'</span><small>'+all.filter(t=>k==='all'||t.scope===k||k==='pinned'&&t.pin||k==='unused'&&!uses(t).length).length+'</small>',t44.scope===k?'on':'','','aria-pressed="'+(t44.scope===k)+'"')).join(''))
 html('tTitle44',scope44[t44.scope]);html('tCount44',tags.length+' 個');hide('tClear44',!t44.q)
 let cb=(id,lab,check)=>'<input type="checkbox" aria-label="'+E(lab)+'" data-a="'+id+'" '+(check?'checked':'')+'>'
 let header='<div class="tRow44 tHeader44">'+cb('allTag44','選取目前結果',!!tags.length&&tags.every(t=>t44.ids.has(t.id)))+'<span>標籤名稱</span><span>適用範圍</span><span>使用次數</span><span class="tWhen44">最後使用</span><span></span></div>'
 let list=tags.map(t=>{
 let cnt=uses(t).length,sel=t44.ids.has(t.id)
 return '<div data-tid="'+t.id+'" data-a="showTag44:'+t.id+'" class="tRow44 '+(t44.open&&t.id===t44.current?'view44 ':'')+(sel?'marked44':'')+'">'+cb('pickT44:'+t.id,'選取 '+t.name+'（'+scopes43[t.scope]+'）',sel)+B('showTag44:'+t.id,'',tag(t.name,t.color)+(t.pin?I('Pin',13):''),'name44',t.name+' · '+scopes43[t.scope])+'<span class="ellipsis">'+scopes43[t.scope]+'</span>'+B('usage43:'+t.id,'',cnt+' 筆'+I('ChevronRight',13),'sm '+(cnt?'accent':'muted'),'查看 '+cnt+' 筆關聯')+'<small class="tWhen44">'+(cnt&&t.last?dt(t.last):'—')+'</small>'+B('tMore44:'+t.id,'Ellipsis','','sm','更多操作 · '+t.name)+'</div>'}).join('')
 html('tagList44',header+list+(tags.length?'':empty('SearchX','找不到相符的標籤','可清除搜尋或切換範圍。',B('ts44:all','RotateCcw','顯示全部','sm on'))))
 let n=t44.ids.size,sel=q('[data-a=allTag44]');sel.indeterminate=n>0&&n<tags.length;sel.disabled=!tags.length
 html('tBulk44',n?'<div class="tagBatch44"><b>已選 '+n+' 項</b>'+B('tBatch44:color','Palette','顏色','sm')+B('tBatch44:star','Pin','固定','sm')+B('tBatch44:unstar','PinOff','取消固定','sm')+B('tBatch44:merge','ArrowRightLeft','合併','sm','',''+(n!==2?'disabled title="選取兩個標籤以合併"':''))+B('tBatch44:delete','Trash2','刪除','sm danger')+'<span class="grow"></span>'+B('noneT44','X','','sm','取消多選')+'</div>':'')
 tagSide44()
}
function tagSide44(){
 let t=byTag(t44.current),area=$('tRight44')
 hide('tRight44',!t44.open||!t);hide('tr44',!t44.open||!t)
 resizeTag44()
 if(!t)return
 let rows=uses(t),btn=B('tPin44:'+t.id,t.pin?'PinOff':'Pin','','sm '+(t.pin?'on':''),t.pin?'取消固定':'固定為常用標籤')
 let parts=Object.keys(scopes43).map(k=>{
 let list=rows.filter(x=>x.scope===k)
 return list.length?'<section><div class="scopeHead44">'+I(ts44[k],15)+'<b>'+scopes43[k]+'</b><small>'+list.length+'</small></div>'+list.map(o=>B('openRef44:'+k+':'+o.item.id,'','<span class="grow ellipsis">'+E(linkedName44(o.item))+'</span>'+I('ChevronRight',14),'link44',linkedName44(o.item))).join('')+'</section>':''
 }).join('')
 html('tRight44','<div class="title44"><strong>標籤總覽</strong><span class="grow"></span>'+btn+X('tClose44')+'</div><div class="detail44"><div class="row">'+tag(t.name,t.color)+'<span class="grow"></span>'+B('editTag43:'+t.id,'Pencil','編輯','sm')+B('tMore44:'+t.id,'Ellipsis','','sm','更多標籤操作')+'</div>'+meta([['適用範圍',scopes43[t.scope]],['使用次數',rows.length+' 筆'],['最後使用',rows.length&&t.last?dt(t.last,true):'—']])+'<hr><strong>關聯內容</strong>'+(parts||hint('目前沒有關聯內容。'))+'</div>')
}
function tagView44(){
 dialog('標籤檢視設定','<div class="stack">'+F('預設排序',S('tDefault44',{use:'使用次數',time:'最近使用',name:'標籤名稱',scope:'適用範圍'},t44.sort))+C('leftOn44','顯示範圍側欄',!p.hideTL44)+C('tagNav44','固定標籤管理於快捷導覽',p.pinTags44)+C('resetT44','還原兩側面板寬度',false)+'</div>',cancel()+primary('tagOptions44','套用','Check'),420,'Settings2')
}
function assignTag(item,scope){
 base44_assignTag(item,scope)
 const allowed=state.tags43.filter(t=>['global',scope].includes(t.scope)),recent=allowed.filter(t=>t.last&&uses(t).length).sort((a,b)=>b.last-a.last).slice(0,4)
 let add=(title,arr)=>arr.length?'<div class="chipGroup44"><small>'+title+'</small><div class="quick">'+arr.map(t=>B('pick43:'+t.id,'',E(t.name),'sm '+(tagPick.ids.includes(t.id)?'on':'outline'),scopes43[t.scope]+' · '+t.name)).join('')+'</div></div>':''
 let group=q('#dc .stack'),field=group.firstElementChild
 group.innerHTML='<div class="searchbox">'+I('Search')+T('findT44','','搜尋現有標籤','aria-label="搜尋現有標籤"')+'</div>'+add('常用',allowed.filter(t=>t.pin))+add('最近使用',recent)+['global',scope].map(k=>add(scopes43[k],allowed.filter(t=>t.scope===k))).join('')+'<small id="noTags44" hidden>沒有相符項目，可在下方新增標籤。</small>'
 group.append(field);let a=q('#df [data-a=library43]');a.innerHTML=I('Tags')+'管理所有標籤'
 $('noTags44').insertAdjacentHTML('afterend',B('newQuick44','Plus','加入新標籤','sm accent','加入後按完成即可儲存','id="newQuick44" hidden'))
 $('findT44').oninput=()=>{let v=val('findT44').trim().toLowerCase(),n=0
 for(let el of qa('.chipGroup44')){for(let b of qa('button',el)){b.hidden=!b.textContent.toLowerCase().includes(v);if(!b.hidden)n++}el.hidden=!q('button:not([hidden])',el)}
 let candidate=val('findT44').trim().replace(/^#/,'')
 let valid=!!candidate&&candidate.length<=32&&!/[,，、]/.test(candidate)&&!allowed.some(t=>t.name.toLowerCase()===candidate.toLowerCase())&&!tagInput().includes(candidate)
 hide('noTags44',n>0||valid);hide('newQuick44',!valid)
 if(valid)$('newQuick44').innerHTML=I('Plus',15)+'<span class="ellipsis">'+E('新增「'+candidate+'」至'+scopes43[scope])+'</span>'}
 $('findT44').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!$('newQuick44').hidden){e.preventDefault();e.stopPropagation();act('newQuick44')}}
 $('tagInput').focus()
}
function showLinked44(scope,id){
 let list=state.other43.filter(r=>r.scope===scope),row=list.find(x=>x.id===id)
 dialog(scopes43[scope]+' <small>· 關聯內容</small>','<div class="stack">'+(row?'<h3>'+E(row.name)+'</h3><p>'+E(row.body)+'</p><div class="quick">'+row.tags.map(n=>tag(n,tagFor(n,scope,row)?.color)).join('')+'</div>'+B('applyLink44:'+scope+':'+id,'Tags','編輯標籤','outline'):list.map(r=>option('linked44:'+scope+':'+r.id,ts44[scope],E(r.name),E(r.body))).join(''))+'</div>',B('library43','Tags','標籤管理','accent')+primary('close','完成'),510,ts44[scope])
}


function tagForm(t=null){
 tagScope=['unused','all','pinned'].includes(t44.scope)?'global':t44.scope
 if(scene?.id==='TG04')tagScope='draft'
 base44_tagForm(t);$('tagName43').focus()
 if(t&&uses(t).length)q('#dc .stack').insertAdjacentHTML('beforeend',hint('更名會一併更新 '+uses(t).length+' 筆關聯內容。'))
}
function mergeTags(src,dst){
 if(state.tags43.length<2)return toast('至少需要兩個標籤才能合併。','Info')
 base44_mergeTags()
 let from=byTag(src)||state.tags43.find(t=>t.scope!=='global'&&state.tags43.some(b=>b.scope==='global'&&b.name===t.name))||state.tags43[1]
 let to=byTag(dst)||state.tags43.find(t=>t!==from&&t.scope==='global'&&t.name===from.name)||state.tags43.find(t=>t!==from&&(t.scope===from.scope||t.scope==='global'))||state.tags43.find(t=>t!==from)
 $('from43').value=from.id;$('to43').value=to.id;checkMerge()
}
function impact44(list){
 let ids=new Set(list.map(t=>t.id)),rows=tagTargets().filter(({scope,item})=>item.tags?.some(n=>ids.has(tagFor(n,scope,item)?.id)))
 let groups=Object.keys(scopes43).flatMap(k=>{let num=rows.filter(o=>o.scope===k).length;return num?[[scopes43[k],num+' 筆']]:[]})
 return '<div class="box stack"><strong>影響 '+rows.length+' 筆內容</strong>'+meta(groups)+(rows.length?'<small>'+rows.slice(0,5).map(o=>E(linkedName44(o.item))).join('、')+(rows.length>5?' 等':'')+'</small>':'')+'</div>'
}
function checkMerge(){
 if(!base44_checkMerge())return false
 let a=byTag(val('from43')),b=byTag(val('to43'))
 $('mergeSummary').insertAdjacentHTML('beforeend',impact44([a])+'<small>同一筆內容已有「'+E(b.name)+'」時，只保留一份關聯。</small>');return true
}
function saveRel44(){
 let tags=copy(state.tags43),items=tagTargets().map(({item})=>({item,tags:copy(item.tags||[]),refs:copy(item.tagRefs||[])}))
 t44.undo={tags,items}
}
function updateTags44(msg,focus){
 closeDialog();t44.ids.clear();t44.lead=null;if(focus)t44.current=focus
 if(!scene)commitTagEdits43()
 save();render(true);tagLibrary(false);toast(msg,'Check',B('undoTag44','Undo2','復原','tiny'),5800)
}
function rewrite44(list,target=null,rename=''){
 let ids=new Set(list.map(t=>t.id))
 for(let {item,scope} of tagTargets()){
 let names=[],refs=[]
 for(let n of item.tags||[]){
 let t=tagFor(n,scope,item)
 if(ids.has(t?.id)){if(!target)continue;t=target;n=rename||target.name}
 if(!names.includes(n)){names.push(n);if(t)refs.push(t.id)}
 }
 item.tags=names;item.tagRefs=refs
 }
 if(!rename)state.tags43=state.tags43.filter(t=>!ids.has(t.id))
}
function deleteTags44(items){
 if(!items.length)return
 ask('刪除 '+items.length+' 個標籤？','<div class="quick">'+items.map(t=>tag(t.name,t.color)).join('')+'</div>'+impact44(items)+hint('將移除這些標籤與關聯。草稿、紀錄、收藏及追蹤內容都會保留。','warn'),'刪除標籤',()=>{
 saveRel44();rewrite44(items);updateTags44('已刪除 '+items.length+' 個標籤')
 },true)
}
function tags44(k,v,a){
 let t=byTag(v),sel=[...t44.ids].map(byTag).filter(Boolean)
 switch(k){
 case 'ts44':t44.scope=v;t44.q='';t44.ids.clear();t44.current=null;t44.open=innerWidth>900;showTags44();break
 case 'tCollapse44':p.hideTL44=true;save();resizeTag44();break
 case 'tScopes44':if(innerWidth<1050)menuFor(a,scope44,t44.scope,'ts44','切換標籤範圍');else{p.hideTL44=false;save();resizeTag44()}break
 case 'showTag44':case 'usage43':
 if(mod44&&k==='showTag44')return tags44('pickT44',v,a)
 t44.current=v;t44.open=true;tagDraw44();$('tRight44').scrollTop=0;break
 case 'tClose44':t44.open=false;tagDraw44();break
 case 'tClear44':t44.lead=null;t44.q='';$('tagsQ').value='';t44.ids.clear();tagDraw44();$('tagsQ').focus();break
 case 'noneT44':t44.lead=null;t44.ids.clear();tagDraw44();break
 case 'allTag44':t44.ids=t44.ids.size===visibleTags44().length?new Set():new Set(visibleTags44().map(z=>z.id));tagDraw44();break
 case 'pickT44':{
 let order=visibleTags44().map(t=>t.id),l=order.indexOf(t44.lead),r=order.indexOf(v)
 if(mod44==='shift'&&l>=0)t44.ids=new Set(order.slice(Math.min(l,r),Math.max(l,r)+1))
 else{t44.ids.has(v)?t44.ids.delete(v):t44.ids.add(v);t44.lead=v}
 tagDraw44();q('[data-a="pickT44:'+v+'"]')?.focus({preventScroll:true});break}
 case 'tagView44':tagView44();break
 case 'tagOptions44':p.tagSort44=t44.sort=val('tDefault44');p.hideTL44=!checked('leftOn44');p.pinTags44=checked('tagNav44');if(checked('resetT44'))Object.assign(p,{tagL44:224,tagR44:338,hideTL44:false,tagSort44:'use'});closeDialog();save();showTags44();break
 case 'backTag44':backTag44();break
 case 'tMore44':menu(a,t.name,[['editTag43:'+v,'Pencil','名稱與顏色'],['tPin44:'+v,t.pin?'PinOff':'Pin',t.pin?'取消固定':'固定為常用'],['tMerge44:'+v,'ArrowRightLeft','合併至其他標籤'],'-',['tDel44:'+v,'Trash2','刪除標籤','','danger']]);break
 case 'tPin44':t.pin=!t.pin;save();tagDraw44();break
 case 'tDel44':deleteTags44([t]);break
 case 'tMerge44':mergeTags(v);break
 case 'tBatch44':
 if(v==='delete')deleteTags44(sel)
 if(v==='merge'&&sel.length===2)mergeTags(sel[0].id,sel[1].id)
 if(v==='color')dialog('調整 '+sel.length+' 個標籤的顏色','<div class="stack"><div class="quick">'+sel.map(t=>tag(t.name,t.color)).join('')+'</div><div class="quick">'+['紫藤','青綠','海藍','琥珀','珊瑚'].map((s,i)=>B('batchTone44:'+i,'',s,'tag tone'+i)).join('')+'</div></div>',cancel(),440,'Palette')
 if(v==='star'||v==='unstar'){saveRel44();sel.forEach(t=>t.pin=v==='star');updateTags44('已更新常用標籤')}
 break
 case 'batchTone44':saveRel44();sel.forEach(t=>t.color=+v);updateTags44('已修改 '+sel.length+' 個標籤的顏色');break
 case 'undoTag44':{let u=t44.undo;if(!u)break;state.tags43=u.tags;for(let x of u.items){x.item.tags=x.tags;x.item.tagRefs=x.refs}t44.undo=null;if(!scene)commitTagEdits43();save();render(true);showTags44();toast('已復原標籤變更');break}
 case 'library43':
 if($('tagInput')){chosen44={...tagPick,entry:val('tagInput')}}
 tagLibrary();break
 case 'tagSave43':{
 let name=val('tagName43').trim(),scope=val('tagRange43'),color=qa('#dc .quick button').findIndex(b=>b.classList.contains('colorPick'))
 if(!name||/[,，、]/.test(name)||state.tags43.some(z=>z!==tagFocus&&z.scope===scope&&z.name===name)){html('tagErr','請填寫單一名稱，避免同範圍重複。');$('tagName43').focus();break}
 let target=tagFocus||{id:uid(),pin:false},fresh=!tagFocus
 if(!fresh&&name!==target.name&&uses(target).some(r=>r.item.tags.includes(name))){html('tagErr','部分內容已有這個名稱，請使用合併標籤。');break}
 saveRel44()
 if(fresh)state.tags43.push(target);else rewrite44([target],target,name)
 Object.assign(target,{name,scope,color});t44.q='';t44.scope='all';t44.open=true
 updateTags44(fresh?'已新增標籤':'已修改標籤',target.id);q('[data-tid="'+target.id+'"]')?.scrollIntoView({block:'nearest'});break}
 case 'mergeNow43':if(checkMerge()){
 let x=byTag(val('from43')),y=byTag(val('to43'));saveRel44();rewrite44([x],y);y.last=Math.max(x.last||0,y.last||0);t44.scope='all';t44.q='';updateTags44('已合併並保留關聯內容',y.id)
 }break
 case 'newQuick44':{
 let s=val('findT44').trim().replace(/^#/,'')
 if(s&&!$('newQuick44').hidden){$('tagInput').value=[...tagInput(),s].join('，');$('findT44').value='';$('findT44').oninput();$('findT44').focus();modeGuard=true}break}
 case 'saveTags':{
 let names=tagInput(),{item,scope,ids}=tagPick
 t44.undo=null
 if(names.some(n=>n.length>32)||names.length>20){toast('最多 20 個標籤，每個上限 32 字。','Info');break}
 if(item===doc)checkpoint()
 item.tags=names;item.tagRefs=ids;tagEnsure()
 item.tagRefs=names.map(n=>{let t=tagFor(n,scope,item);t.last=Date.now();return t.id})
 if(item===doc)changed();else{if(!scene)commitTagEdits43();save()}closeDialog();if(surface==='ws')wsDraw();else if(surface==='tags')showTags44();else render(true)
 break}
 case 'applyLink44':{let [sc,id]=v.split(':');assignTag(state.other43.find(r=>r.id===id),sc);break}
 case 'openRef44':{
 let [sc,id]=v.split(':')
 if(!scene&&sc!=='draft'){navigateNative43(sc==='workspace'?'ws':sc,id);break}
 if(sc==='draft'||sc==='workspace'){back44={id:t44.current,top:$('tagList44').scrollTop};if(sc==='draft'){nav44('draft');switchDraft(id,true)}else showWorkspace(id);topbar()}
 else showLinked44(sc,id)
 break}
 case 'restoreTags44':{let b=back44;back44=null;surface='tags';showTags44();$('tagList44').scrollTop=b.top;break}
 default:return false
 }return true
}
let mod44=''
document.addEventListener('click',e=>{mod44=e.shiftKey?'shift':e.ctrlKey||e.metaKey?'ctrl':'';setTimeout(()=>mod44='',0)},true)
