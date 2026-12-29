'use strict';

function asPipe(rows,align=[]){
 let line=a=>'| '+a.map(t=>String(t).replace(/\r?\n/g,' ').replace(/\|/g,'\\|')).join(' | ')+' |'
 return [line(rows[0]),line(rows[0].map((_,i)=>({center:':---:',right:'---:',left:':---'})[align[i]]||'---')),...rows.slice(1).map(line)].join('\n')
}
function unpackGrid(z){
 let a=z.s.trim().split('\n').map(s=>s.trim().slice(1,-1).split(/(?<!\\)\|/).map(v=>v.trim().replace(/\\\|/g,'|'))),line=a.splice(1,1)[0]
 let count=Math.max(...a.map(r=>r.length));for(let r of a)while(r.length<count)r.push('')
 return {rows:a,align:line.map(s=>s.endsWith(':')?(s.startsWith(':')?'center':'right'):'left'),widths:z.mark.widths||[]}
}
function tablePicker(){
 dialog('插入表格','<div class="stack"><div class="between"><strong id="dims43"></strong><small>第一列為標題</small></div><div class="picker43">'+Array.from({length:80},(_,n)=>B('dims43:'+n,'','','',''+(n%10+1)+' 欄 × '+(Math.floor(n/10)+1)+' 列')).join('')+'</div><div class="pair">'+F('欄數','<input type="number" id="gridCols" min="1" max="30" value="3">')+F('列數','<input type="number" id="gridRows" min="2" max="100" value="4">')+'</div>'+hint('可直接從 Excel 貼上多格資料。'+(!doc.rich&&!doc.md?'插入後，這份草稿會切換為 Markdown。':''))+'</div>',B('trip43','Table2','載入範例','sm accent')+'<span class="grow"></span>'+cancel()+primary('build43','插入表格','Plus'),420,'Table2')
 function draw(x,y){
 if(x){$('gridCols').value=x;$('gridRows').value=Math.max(2,y)}
 let c=+val('gridCols'),r=+val('gridRows');html('dims43',c+' 欄 × '+r+' 列');qa('.picker43 button').forEach((el,i)=>el.classList.toggle('lit',i%10<c&&Math.floor(i/10)<r));q('[data-a=build43]').disabled=!$('gridCols').checkValidity()||!$('gridRows').checkValidity()||!c||!r
 }
 qa('.picker43 button').forEach((el,i)=>el.onpointerenter=el.onfocus=()=>draw(i%10+1,1+Math.floor(i/10)))
 $('gridRows').oninput=$('gridCols').oninput=()=>draw();draw()
}
function addGrid(rows){
 let pos=clamp(cursor,0,doc.body.length),src=doc.body,at=readParts().find(z=>z.from<=pos&&z.end>=pos&&['table','pre','img'].includes(z.kind))
 if(at)pos=at.end
 let prefix=pos&&!src.slice(0,pos).endsWith('\n')?'\n':'',txt=asPipe(rows)
 let body=src.slice(0,pos)+prefix+txt+'\n'+src.slice(pos)
 if(lim(body))return toast('超過正文上限。','Info')
 closeDialog();isMDPreview=false;selectMode=false;edit(d=>{d.body=body;d.raw43=false;d.code=false;if(!d.rich)d.md=true})
 let index=parts43.findIndex(z=>z.from===pos+prefix.length&&z.kind==='table')
 focusCell(index,0,0);toast('已插入 '+rows[0].length+' 欄 × '+rows.length+' 列表格','Table2',B('undo','Undo2','復原','tiny'))
}
function tableHTML(z,i,attrs){
 let{rows,align,widths}=unpackGrid(z),cols=rows[0].length
 return '<section class="grid43"'+attrs+'><div class="scrollGrid"><table><colgroup>'+rows[0].map((_,c)=>'<col>').join('')+'</colgroup><tbody>'+rows.map((r,j)=>'<tr>'+r.map((s,c)=>{let k=j?'td':'th';return '<'+k+' tabindex="0" role="cell" data-rc="'+j+'-'+c+'" aria-label="第 '+(j+1)+' 列第 '+(c+1)+' 欄" contenteditable="'+(selectMode?'false':'plaintext-only')+'">'+E(s)+'</'+k+'>'}).join('')+'</tr>').join('')+'</tbody></table></div><div class="gridTools">'+B('grid43:row','Plus','列','tiny','在下方新增列')+B('grid43:col','Plus','欄','tiny','在右側新增欄')+B('grid43:sort','ArrowDownWideNarrow','','tiny','依目前欄排序')+B('gridMenu43:'+i,'Ellipsis','','tiny','表格操作')+'</div></section>'
}
function focusCell(i,r,c){
 let b=q('.grid43[data-unit="'+i+'"]');if(!b)return
 let cell=q('[data-rc="'+r+'-'+c+'"]',b)||q('th',b);cell.focus({preventScroll:true});cell.scrollIntoView({block:'nearest',inline:'nearest'})
}
function bindTables(){
 for(let section of qa('.grid43')){
 let i=+section.dataset.unit,z=parts43[i],data=unpackGrid(z)
 for(let cell of qa('[data-rc]',section)){
 let [r,c]=cell.dataset.rc.split('-').map(Number)
 cell.onfocus=()=>{gridCell={i,r,c};cursor=z.end}
 cell.oninput=()=>{data.rows[r][c]=cell.textContent.replace(/\r?\n/g,' ');z.s=asPipe(data.rows,data.align);applyParts(parts43,false,'cell'+[i,r,c].join('.'));qa('#body>[data-unit]').forEach(el=>el.dataset.off=parts43[+el.dataset.unit].from)}
 cell.onkeydown=e=>{
 if(e.isComposing||!['Tab','Enter'].includes(e.key))return
 e.preventDefault();let n=data.rows[0].length,step=e.shiftKey?-1:1,at=r*n+c+(e.key==='Tab'?step:step*n)
 if(at>=n*data.rows.length)gridOp('row',e.key==='Tab'?0:c)
 else if(at<0)q('[data-a=multi43]')?.focus();else focusCell(i,Math.floor(at/n),at%n)
 }
 cell.onpaste=e=>{
 let str=e.clipboardData.getData('text/plain')
 if(!/[\t\r\n]/.test(str))return
 e.preventDefault();e.stopPropagation();let cells=str.replace(/\r/g,'').replace(/\n$/,'').split('\n').map(a=>a.split('\t')),nr=Math.max(r+cells.length,data.rows.length),nc=Math.max(c+Math.max(...cells.map(x=>x.length)),data.rows[0].length)
 if(nr>100||nc>30)return toast('單次貼上最多支援 100 列、30 欄。','Info')
 while(data.rows.length<nr)data.rows.push([])
 for(let row of data.rows)while(row.length<nc)row.push('')
 cells.forEach((a,j)=>a.forEach((v,k)=>data.rows[r+j][k+c]=v))
 z.s=asPipe(data.rows,data.align);if(applyParts(parts43)){focusCell(i,r,c);toast('已貼上 '+cells.length+' 列資料','Table2',B('undo','Undo2','復原','tiny'))}
 }
 cell.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();cell.focus();gridMenu(i,{x:e.clientX,y:e.clientY})}
 if(!r)cell.onpointerdown=e=>{
 if(e.button||e.clientX<cell.getBoundingClientRect().right-9)return
 e.preventDefault();cell.setPointerCapture(e.pointerId);let w=cell.clientWidth,cols=qa('col',section)
 let width=()=>qa('th',section).map(el=>el.offsetWidth)
 data.widths=width()
 cell.onpointermove=ev=>{data.widths[c]=clamp(w+ev.clientX-e.clientX,64,800);cols[c].style.width=data.widths[c]+'px';q('table',section).style.minWidth=data.widths.reduce((a,b)=>a+b)+'px'}
 cell.onlostpointercapture=()=>{cell.onpointermove=null;z.mark.widths=data.widths;applyParts(parts43);focusCell(i,0,c)}
 }
 }
 }
}
function gridMenu(i,a){
 if(gridCell?.i!==i)gridCell={i,r:1,c:0}
 menu(a,'表格 · 第 '+(gridCell.c+1)+' 欄',[['grid43:row','Rows3','在下方插入列'],['grid43:col','Columns3','在右方插入欄'],['grid43:delrow','Minus','刪除目前列'],['grid43:delcol','Minus','刪除目前欄'],'-',['grid43:sort','ArrowDownWideNarrow','升冪排序'],['grid43:reverse','ArrowUp','降冪排序'],['grid43:left','AlignLeft','靠左'],['grid43:center','AlignCenter','置中'],['grid43:right','AlignRight','靠右'],['grid43:width','Scaling','欄寬…'],'-',['grid43:copy','Copy','複製到 Excel'],['grid43:pipe','Code','查看 Markdown 原始語法'],['grid43:delete','Trash2','刪除表格','','danger']])
}
function gridOp(k,which){
 let {i,r,c}=gridCell||{};if(!parts43[i])return
 let z=parts43[i],{rows,align,widths}=unpackGrid(z),n=rows[0].length
 while(align.length<n)align.push('left')
 switch(k){
 case 'row':if(rows.length>=100)return toast('最多 100 列','Info');rows.splice(++r,0,Array(n).fill(''));c=which??c;break
 case 'col':if(n>=30)return toast('最多 30 欄','Info');c++;for(let a of rows)a.splice(c,0,'');align.splice(c,0,'left');widths.splice(c,0,110);break
 case 'delrow':if(!r||rows.length<3)return toast('保留標題與至少一列資料。','Info');rows.splice(r,1);r=Math.min(r,rows.length-1);break
 case 'delcol':if(n<2)return toast('至少保留一欄。','Info');for(let a of rows)a.splice(c,1);align.splice(c,1);widths.splice(c,1);c=Math.min(c,n-2);break
 case 'sort':case 'reverse':rows=[rows[0],...rows.slice(1).sort((a,b)=>a[c].localeCompare(b[c],'zh-Hant',{numeric:true})*(k==='sort'?1:-1))];break
 case 'copy':return clipboard(rows.map(a=>a.join('\t')).join('\n'))
 case 'width':return dialog('第 '+(c+1)+' 欄寬度',F('欄寬（px）','<input type="number" id="wid43" min="64" max="800" value="'+(widths[c]||q('.grid43[data-unit="'+i+'"] th:nth-child('+(c+1)+')').offsetWidth)+'">','也可拖曳標題儲存格右側邊線。'),cancel()+primary('width43','套用','Check'),390,'Scaling')
 case 'resize':widths[c]=which;break
 case 'pipe':dialog('表格原始語法',F('Markdown','<textarea id="pipe43" class="mono" rows="9">'+E(z.s)+'</textarea>','保留標題列與分隔列。'),cancel()+primary('pipe43','更新表格','Check'),590,'Code');return
 case 'delete':parts43.splice(i,1);applyParts(parts43);toast('已刪除表格','Check',B('undo','Undo2','復原','tiny'));return
 default:align[c]=k
 }
 z.mark.widths=widths;z.s=asPipe(rows,align);applyParts(parts43);focusCell(i,r,c)
}
function tableAction(k,v,a){
 switch(k){
 case 'mdFormat':if(v!=='table')return false
 case 'insertGrid43':tablePicker();break
 case 'dims43':addGrid(Array.from({length:Math.max(2,Math.floor(+v/10)+1)},()=>Array(+v%10+1).fill('')));break
 case 'build43':addGrid(Array.from({length:+val('gridRows')},()=>Array(+val('gridCols')).fill('')));break
 case 'trip43':addGrid(tripRows);break
 case 'gridMenu43':gridMenu(+v,a);break
 case 'grid43':{let el=a?.closest('.grid43');if(el&&gridCell?.i!==+el.dataset.unit)gridCell={i:+el.dataset.unit,c:0,r:1};gridOp(v);break}
 case 'width43':if($('wid43').checkValidity()&&val('wid43')){let n=+val('wid43');closeDialog();gridOp('resize',n)}break
 case 'pipe43':{let t=val('pipe43').trim(),test=readParts({files:[],body:t});if(test.length!==1||test[0].kind!=='table'||t.split('\n').length<3)return toast('請檢查表格語法，至少保留一列資料。','Info')||true;let i=gridCell.i;parts43[i].s=t;closeDialog();applyParts(parts43);focusCell(i,0,0);break}
 default:return false
 }return true
}
