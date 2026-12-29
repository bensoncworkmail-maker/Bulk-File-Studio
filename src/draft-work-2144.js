'use strict';

// Workspace master and related records
const newWork44=()=>({parent:'',tab:0,status:'',sel:new Set(),fold:{},q:'',rail:false,masterQ:'',pin:[],selectedChild:null})
let w44=newWork44()
const viewOpts44={cards:'卡片',list:'清單',grid:'儲存格'},colOpts44={auto:'自動排列',fixed:'固定寬度',uniform:'整齊等寬',title:'隨標題調整'}
const iconView44={cards:'LayoutGrid',list:'List',grid:'Table2'}
const parent44=()=>wsRows().find(z=>z.id===w44.parent),rel44=()=>wsSheet==='client'?['聯絡人','文件／位置','合約']:['聯絡人','文件／位置','行程安排']
const tableName44=()=>tables[wsSheet].name.split('／').at(-1).trim(),currentName44=()=>parent44()?rel44()[w44.tab]:'紀錄'
const foldId44=()=>wsSheet+'-'+(parent44()?'child':'master'),isFold44=()=>!!p.fold44?.[foldId44()]
const recordState44=r=>r.status44||r.values?.行程狀態||''
function workSeed44(s){
 let day=864e5
 s.library43.push(...[
 ['北岸影像工作室','確認冬季取景時間，安排海岸線外拍。','待跟進',['客戶','攝影'],[{name:'陳子晴',note:'專案聯絡人 · 週一至週五',tab:0},{name:'冬季外拍企劃',note:'取景參考與工作時程',tab:1},{name:'年度合作合約',note:'12 月到期',tab:2}]],
 ['清風設計','更新品牌視覺與平面設計規格。','進行中',['客戶','工作'],[{name:'李翔',note:'設計統籌',tab:0}]],
 ['光禾文化','春季展覽合作，已完成第一次會議。','已確認',['客戶'],[{name:'何昱辰',note:'展務企劃',tab:0},{name:'場地租借合約',note:'已確認',tab:2}]]
 ].map(([title,body,status44,tags,details44],i)=>({id:'client'+i,title,body,status44,tags,details44,when:Date.now()-i*day,sheet:'client',table:tables.client.name,values:{客戶代號:'C-00'+(i+1),地址:['新北市瑞芳區','台北市信義區','基隆市中正區'][i]},media:i===0?[newImage('rail','ctrain'),newImage('light','clight'),newImage('time','ctime')]:[]})))
 return s
}
demoTables.client={name:'客戶管理 ／ 客戶',fields:{topic:'客戶名稱',name:'客戶代號',summary:'備註',address:'地址'}}
function showWorkspace(id){hide('hub45');
 if(surface==='draft'&&conflict)return showConflict()
 hide('tagPage44')
 if(id){w44.parent='';w44.status='';w44.sel.clear()}
 base44_showWorkspace(id)
}
function escWs44(){
 if(w44.sel.size){w44.sel.clear();wsCards()}
 else if(wsDetails){wsDetails=false;wsDraw()}
 else if(parent44())act('upMaster44')
 else nav44('draft')
}
function wsDraw(){
 if(surface!=='ws')return
 let was=$('cards43')?.scrollTop||0
 if($('wsMain'))observer44.unobserve($('wsMain'))
 base44_wsDraw()
 let m=parent44(),head=q('#wsMain>.wsHead'),filter=q('#wsMain>.wsFilter')
 $('wsMain').classList.toggle('child44',!!m)
 const hideClass='class="lh44"',pin=(p.fixed44||[]).includes(m?.id)
 const actRow='<div class="tableAct44">'+B('wSettings44','SlidersHorizontal','<span>表格設定</span>','outline','表格設定')+B('workMore44','Ellipsis','','','更多表格操作')+B('newRec44','Plus','新增'+E(currentName44()),'primary')+'</div>'
 head.className='wsHead primary44'
 let colname=B('wsSheets43','PanelLeft','','sheetMenu44','切換資料表')+'<h2 class="ellipsis">'+E(tableName44())+'</h2><small class="badge">'+sheetRows().length+' 筆</small>'
 head.innerHTML=m?'<div class="crumb44">'+B('upMaster44','ChevronLeft',E(tableName44())+'清單','sm accent')+I('ChevronRight',13)+'<b class="ellipsis">'+E(m.title)+'</b></div><span class="grow"></span><div class="group44">'+B('pinMaster44',pin?'PinOff':'Pin','',''+(pin?'on':''),pin?'取消浮動工具釘選':'釘選至浮動工具')+B('viewMaster44','Eye','','','主檔總覽')+B('editMaster44','Pencil','','','編輯主檔')+'</div>':colname+'<span class="grow"></span>'+actRow
 if(m)head.insertAdjacentHTML('afterend','<div class="wsHead childRow44"><div class="tabs">'+rel44().map((n,i)=>B('childTab44:'+i,'',n+' <small class="badge">'+(m.details44||[]).filter(x=>x.tab===i).length+'</small>',w44.tab===i?'active':'','','aria-pressed="'+(w44.tab===i)+'"')).join('')+'</div><span class="grow"></span>'+actRow+'</div>')
 let fold=isFold44(),view=p.display44||'cards',fil=w44.status||'篩選'
 let modes='<div class="modes44">'+Object.entries(viewOpts44).map(([id,name])=>B('wsDisplay43:'+id,iconView44[id],'<span>'+name+'</span>',id===view?'on':'',name,'aria-pressed="'+(id===view)+'"')).join('')+'</div>'
 let search='<div class="searchbox grow">'+I('Search')+T('wsSearch',wsQuery,'搜尋'+currentName44()+'或標籤','aria-label="搜尋紀錄或標籤"')+B('clearWS43','X','','tiny','清除搜尋','id="clearW44"')+'<kbd>Ctrl F</kbd></div>'
 filter.innerHTML=(fold?B('wsOpen44','Search','',''+(wsQuery?'on':''),wsQuery?'搜尋 · '+wsQuery:'展開並搜尋')+'<span class="grow"></span>':search)+
 '<div class="group44 filters44">'+B('wFilter44','Filter','<span>'+E(fil)+'</span>','outline '+(w44.status?'on':''),'篩選'+(w44.status?' · '+w44.status:''))+
 (fold?'':B('sort43',wsSort?'ArrowUp':'ArrowDown','<span>修改日期</span>','outline sortBtn44','依修改日期排序'))+'</div>'+modes+sep+B('fold44',fold?'ChevronDown':'ChevronUp','','fold44',fold?'展開搜尋與操作':'收合搜尋與操作','aria-expanded="'+!fold+'"')
 filter.classList.toggle('folded44',fold)
 if(!fold)$('wsSearch').oninput=()=>{wsQuery=val('wsSearch');w44.sel.clear();wsCards()}
 filter.insertAdjacentHTML('afterend','<div class="wSub44" id="wSub44"></div>')
 $('railWs').innerHTML='<div class="title44"><h2>資料表</h2>'+B('railWork44','PanelLeft','','sm','收合資料表側欄')+'</div><div class="searchbox">'+I('Search')+T('findSheet44',w44.q,'搜尋主表名稱','aria-label="搜尋主表名稱"')+'</div><div id="sheetNav44"></div><div class="grow"></div>'+B('library43','Tags','標籤管理')+B('wSettings44','Settings2','工作區設定')
 $('findSheet44').oninput=()=>{w44.q=val('findSheet44');railWork44()};railWork44()
 if(m)wsItem=m.id
 if(wsDetails&&wsCurrent()){
 let x=wsCurrent()

 q('#overview43 .wdStack h2').insertAdjacentHTML('afterend','<div class="overviewAction44">'+B('editMaster44','Pencil','編輯','sm')+B('child44:'+x.id,'Rows3','查看明細','sm accent')+'</div>')
 }
 $('ws43').classList.toggle('noWL44',!!p.hideWork44)
 observer44.observe($("wsMain"));wsCards();$("cards43").scrollTop=was;measure44()
}
function railWork44(){
 html('sheetNav44',Object.keys(tables).filter(k=>tables[k].name.toLowerCase().includes(w44.q.toLowerCase())).map(k=>B('sheet43:'+k,k==='client'?'User44':k==='travel'?'Camera':'Table2','<span class="grow ellipsis">'+E(tables[k].name.split('／').at(-1).trim())+'</span><small class="badge">'+wsRows().filter(z=>z.sheet===k).length+'</small>',k===wsSheet?'on':'')).join('')||hint('沒有相符的主表。'))
}
function workList44(){
 let m=parent44()
 let data=m?(m.details44||[]).flatMap((r,i)=>r.tab===w44.tab?[{id:'d'+i,title:r.name,body:r.note,when:r.when||m.when,tags:[],media:[],status44:r.status44||'',src:r}]:[]):sheetRows()
 let q=wsQuery.trim().toLowerCase()
 return data.filter(r=>(!w44.status||(w44.status==='有附件'?r.media?.length:w44.status==='未標記'?!r.tags?.length:recordState44(r)===w44.status))&&[r.title,r.body,...(r.tags||[]),...Object.values(r.values||{})].join(' ').toLowerCase().includes(q)).sort((a,b)=>(a.when-b.when)*(wsSort?1:-1))
}
function wsCards(){
 let host=$('cards43');if(!host||!$('wSub44'))return
 let list=workList44(),n=w44.sel.size,card=p.display44==='cards'
 if($('clearW44'))hide('clearW44',!wsQuery)
 html('wSub44','<label class="check"><input type="checkbox" data-a="workAll44" '+(list.length&&n===list.length?'checked':'')+' '+(!list.length?'disabled':'')+' aria-label="全選目前結果">'+(n?'已選 '+n+' 筆':'全選')+'</label>'+(n?B('workNone44','X','','tiny','取消選取')+B('cpWork44','Copy','複製名稱','sm accent'):'')+'<span class="grow"></span><div class="modes44">'+Object.entries(densities).map(([k,v])=>B('dense44:'+k,'',v,'sm '+(p.density44===k?'on':''),'','aria-pressed="'+(p.density44===k)+'"')).join('')+'</div>'+(card?B('col44','Grid2x2','<span id="nCols44"></span>'+I('ChevronDown',12),'sm muted','卡片排列方式'):''))
 q('[data-a=workAll44]').indeterminate=!!n&&n<list.length
 host.className='scroll workList44 '+p.display44+' density-'+p.density44
 let h=list.map(r=>{
 let on=wsDetails&&!parent44()&&r.id===wsItem,s=recordState44(r),sel=w44.sel.has(r.id),media=r.media||[]
 let details=(r.details44||[]).length,lead=parent44()?'editChild44:'+r.id:'showRec44:'+r.id
 return '<article class="rowCard44 '+(on?'current44 ':'')+(sel?'picked44':'')+'" data-a="'+lead+'"><input data-a="wsPick44:'+r.id+'" type="checkbox" aria-label="選取 '+E(r.title)+'" '+(sel?'checked':'')+'>'+B(lead,'',E(r.title),'recordName44 ellipsis',r.title)+'<span class="wState44">'+(s?tag(s,s.includes('待')?3:s==='進行中'?2:1):'')+'</span><div class="wBody44">'+E(r.body||Object.values(r.values||{})[0]||'尚無紀錄筆記')+'</div>'+
 '<div class="wTags44">'+(r.tags||[]).map(t=>tag(t,tagFor(t,'workspace',r)?.color||0)).join('')+'</div>'+
 '<small class="wDate44">'+dateInput(r.when).slice(0,10)+'</small><div class="wTail44">'+(media.length?B('openFiles44:'+r.id,'Paperclip',String(media.length),'tiny','查看附件'):'')+(!parent44()?B('child44:'+r.id,'Rows3',details?details+' 筆明細':'明細','tiny accent','查看 '+r.title+' 的明細'):B('editChild44:'+r.id,'Pencil','','tiny','編輯明細'))+'</div></article>'
 }).join('')
 host.innerHTML=(list.length&&p.display44==='grid'?'<div class="wGrid44"><span>名稱</span><span>摘要</span><span>修改日期</span><span>操作</span></div>':'')+(h||empty('Folder',wsQuery||w44.status?'找不到相符的'+currentName44():'尚未建立任何'+currentName44(),'',wsQuery||w44.status?B('clearWS43','RotateCcw','清除搜尋與篩選','on'):primary('newRec44','新增第一筆'+currentName44(),'Plus')))
 measure44()
}
function measure44(){
 let host=$('cards43');if(!host||surface!=='ws')return
 let usable=host.clientWidth-38,count=Math.max(1,host.querySelectorAll('.rowCard44').length),target=({auto:304,fixed:342,uniform:252,title:370})[p.cols44]||304
 let cols=Math.max(1,Math.min(count,Math.floor((usable+12)/(target+12))))
 if($('nCols44'))html('nCols44',colOpts44[p.cols44]+' · '+cols+' 欄')
 host.style.setProperty('--c44',cols);host.style.setProperty('--max44',p.cols44==='fixed'?'342px':cols===1?'560px':p.cols44==='title'?'462px':'1fr')
}
function wsSettings44(){
 dialog('表格設定','<div class="stack">'+F('檢視模式',S('wShow44',viewOpts44,p.display44))+F('資訊密度',S('wD44',densities,p.density44))+F('卡片排列',S('wC44',colOpts44,p.cols44))+C('wf44','顯示搜尋與排序工具列',!isFold44())+C('wrail44','顯示資料表側欄',!p.hideWork44)+C('read44','點擊遮罩關閉唯讀預覽',p.readClose)+B('tool43','SlidersHorizontal','共用預覽偏好','sm accent')+'</div>',cancel()+primary('applyWork44','套用','Check'),450,'SlidersHorizontal')
}
function record44(item=null,isChild=false){
 let title=item?.title||item?.name||'',body=item?.body||item?.note||'',name=isChild?currentName44():tableName44()
 dialog((item?'編輯':'新增')+E(name),'<div class="stack">'+F('名稱',T('recordTitle44',title,'輸入名稱','maxlength="100"'))+F('筆記','<textarea id="recordBody44" rows="5" maxlength="3000">'+E(body)+'</textarea>')+F('狀態',S('recordState44',{'':'未指定',待跟進:'待跟進',進行中:'進行中',已確認:'已確認'},item?recordState44(item):''))+'<div class="err" id="wErr44"></div></div>',cancel()+primary('saveWork44','儲存','Check'),500,'Pencil')
 $('recordTitle44').focus();w44.form={item,isChild}
}
function work44(k,v,a){
 let m=parent44()
 switch(k){
 case 'sync44':dialog('共享與同步',hint('此為離線原型。範例資料保存在這個瀏覽器中，不會發佈至其他裝置。'),primary('close','完成'),410,'RefreshCw');break
 case 'editMaster44':record44(m||wsCurrent());break
 case 'newRec44':record44(null,!!m);break
 case 'editChild44':record44(m.details44[+v.slice(1)],true);break
 case 'saveWork44':{
 let {item,isChild}=w44.form,title=val('recordTitle44').trim(),body=val('recordBody44'),status44=val('recordState44'),when=Date.now()
 if(!title){html('wErr44','請輸入名稱。');$('recordTitle44').focus();break}
 if(isChild){let ob={name:title,note:body,status44,tab:w44.tab,when};if(item)Object.assign(item,ob);else(m.details44??=[]).push(ob)}
 else if(item)Object.assign(item,{title,body,when,status44})
 else {let r={title,body,status44,when,values:{},media:[],sheet:wsSheet,table:tables[wsSheet].name,tags:[],id:uid()};state.library43.unshift(r);wsItem=r.id}
 closeDialog();wsQuery=w44.status='';wsDraw();save();toast('已儲存至原型工作區');break}
 case 'pinMaster44':p.fixed44=(p.fixed44||[]).includes(m.id)?p.fixed44.filter(i=>i!==m.id):[...(p.fixed44||[]),m.id];save();wsDraw();toast(p.fixed44.includes(m.id)?'已釘選至浮動工具 · 模擬':'已取消釘選');break
 case 'viewMaster44':wsDetails=!wsDetails;wsDraw();break
 case 'railWork44':p.hideWork44=true;wsDraw();save();break
 case 'wSettings44':wsSettings44();break
 case 'applyWork44':p.display44=val('wShow44');p.density44=val('wD44');p.cols44=val('wC44');p.hideWork44=!checked('wrail44');p.readClose=checked('read44');(p.fold44??={})[foldId44()]=!checked('wf44');closeDialog();wsDraw();save();break
 case 'wsDisplay43':p.card43=v==='cards';p.display44=v;wsDraw();save();break
 case 'dense44':p.density44=v;wsCards();save();break
 case 'col44':menuFor(a,colOpts44,p.cols44,'placeCols44','卡片排列');break
 case 'placeCols44':p.cols44=v;wsCards();save();break
 case 'sort43':wsSort=!wsSort;wsDraw();break
 case 'workMore44':menu(a,'表格操作',[['wSettings44','Settings2','表格設定'],['sort43','ArrowDownWideNarrow','修改日期 '+(wsSort?'↑':'↓')],['clearWS43','RotateCcw','清除搜尋與篩選'],['wsSheets43','Table2','切換資料表'],['workCopy44','Copy','複製目前清單'],['library43','Tags','標籤管理'],['tool43','SlidersHorizontal','共用預覽偏好']]);break
 case 'fold44':case 'wsOpen44':(p.fold44??={})[foldId44()]=k==='fold44'&&!isFold44();wsDraw();save();if(k==='wsOpen44')$('wsSearch').focus();break
 case 'wFilter44':menuFor(a,{'':'全部',待跟進:'待跟進',進行中:'進行中',已確認:'已確認',待處理:'待處理',有附件:'有附件',未標記:'未標記'},w44.status,'wSetFilter44','篩選紀錄');break
 case 'wSetFilter44':w44.status=v;w44.sel.clear();wsDraw();break
 case 'clearWS43':wsQuery='';w44.status='';w44.sel.clear();wsDraw();break
 case 'workAll44':case 'workNone44':w44.sel=k==='workNone44'||w44.sel.size===workList44().length?new Set():new Set(workList44().map(r=>r.id));wsCards();break
 case 'wsPick44':w44.sel.has(v)?w44.sel.delete(v):w44.sel.add(v);wsCards();break
 case 'workCopy44':case 'cpWork44':clipboard(workList44().filter(r=>k==='workCopy44'||w44.sel.has(r.id)).map(r=>r.title).join('\n'));break
 case 'showRec44':case 'openFiles44':if(mod44&&k==='showRec44')return work44('wsPick44',v,a);w44.sel.clear();wsDetails=true;wsItem=v;wsTab='all';wsDraw();if(k==='openFiles44')q('#overview43 .wfiles')?.scrollIntoView({block:'nearest'});break
 case 'sheet43':w44.parent=w44.status=wsQuery='';w44.sel.clear();wsItem=0;wsSheet=v;wsTab='all';wsDetails=false;wsDraw();break
 case 'child44':wsItem=w44.parent=v;w44.tab=0;w44.masterQ=wsQuery;w44.prevStatus=w44.status;w44.status=wsQuery='';wsDetails=false;w44.sel.clear();wsDraw();break
 case 'childTab44':w44.tab=+v;wsQuery=w44.status='';w44.sel.clear();wsDraw();break
 case 'upMaster44':w44.parent='';wsDetails=false;w44.sel.clear();wsQuery=w44.masterQ||'';w44.status=w44.prevStatus||'';wsDraw();break
 default:return false
 }return true
}
window.addEventListener('keydown',e=>{
 if(!p||surface!=='ws'||!$('veil').hidden||!$('menu').hidden||e.isComposing)return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();e.stopImmediatePropagation();act('wsOpen44')}
},true)
const observer44=new ResizeObserver(()=>requestAnimationFrame(()=>{if(surface==='ws')measure44();fit44()}))
observer44.observe($('ws43'));observer44.observe($('top'))
