'use strict';
window.compareRulesUI=function({$,api,panel,box,act,node,button,field,option,size,prior,rules,back,prefs,remember,getModel,changedPaths,guardChange,apply}){
 const builtins=[
['Git','**/.git/**'],['Node.js','**/node_modules/**\n**/.npm/**'],['Electron','dist/**\nout/**'],['Flutter','**/.dart_tool/**\n**/.fvm/**\n**/build/**'],['.NET','**/bin/**\n**/obj/**\n**/.vs/**'],['Visual Studio','**/.vs/**\n**/*.suo'],['VS Code','**/.vscode/**'],['Python','**/__pycache__/**\n**/.venv/**\n**/*.pyc'],['Java','**/target/**\n**/.gradle/**\n**/build/**'],['Windows','**/Thumbs.db\n**/desktop.ini'],['macOS','**/.DS_Store\n**/__MACOSX/**'],['暫存日誌','**/*.log\n**/*.tmp\n**/~$*'],['測試覆蓋率','**/coverage/**\n**/.nyc_output/**']];
 const lines=text=>[...new Set(text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean))];
 function validate(text){
  if(typeof text!=='string'||text.length>12000)return '規則最多 12,000 字元';
  const all=text.split(/\r?\n/);
  if(all.filter(x=>x.trim()).length>100)return '每份範本最多 100 條規則';
  for(const [i,row] of all.entries()){
   const s=row.trim().replaceAll('\\','/').replace(/^\.\//,'').replace(/\/$/,'');
   if(!row.trim())continue;
   if(!s||s.length>1000||/[:<>"|\x00-\x1f\x7f]/.test(s)||s.split('/').some(v=>!v||v==='.'||v==='..'))
    return '第 '+(i+1)+' 行請使用相對路徑，不可使用磁碟代號或 ..';
   if(s.split('/').some(v=>v.includes('**')&&v!=='**'))return '第 '+(i+1)+' 行的 ** 請獨立放在一層路徑內';
  }
  return '';
 }
 const store=$('exclude'),method=$('method'),edit=node('textarea'),mode=node('select');
 const safeName=n=>typeof n==='string'&&n.trim()&&n.length<=80&&!/[\x00-\x1f]/.test(n);
 const valid=p=>Array.isArray(p)&&safeName(p[0])&&!validate(p[1]);
 let custom=Array.isArray(prefs.ruleTemplates)?prefs.ruleTemplates.filter(valid).slice(0,50):[];
 let pins=new Set(Array.isArray(prefs.rulePins)?prefs.rulePins:[]),undo=[],compareMethod='full',version=0,waiting=false;
 const saved=()=>remember({ruleTemplates:custom,rulePins:[...pins]});
 const all=()=>[...builtins,...custom];
 const bar=(...children)=>box('rule-line',...children);
 const primary=b=>{b.className='btn btn-primary';return b;};
 const run=()=>primary(act('套用並比較','check',()=>{
  if(waiting||validate(edit.value)||!guardChange())return;
  store.value=lines(edit.value).join('\n');method.value=compareMethod;
  if(previewDialog.open)previewDialog.close();dialog.close();apply();
 }));
 const execute=run(),inspect=act('預覽排除結果','eye',preview);
 const quick=box('rule-list'),stats=node('small'),message=node('div'),counter=node('strong','排除規則');
 const undoBtn=act('復原','undo',()=>{if(undo.length){edit.value=undo.pop();update();}});
 const methods=box('method-cards');
 const libraryBtn=act('範本庫','book',()=>library(all()[0]));
 const clear=button('清空',()=>replace('')),saveAs=act('另存範本','save',()=>library(['',edit.value]));
 mode.append(option('追加並去重','add'),option('取代目前規則','replace'));
 mode.setAttribute('aria-label','套入方式');
 edit.spellcheck=false;edit.placeholder='每行一條相對路徑，例如 **/build/** 或 **/*.tmp';
 edit.setAttribute('aria-label','排除規則');edit.rows=6;
 edit.onbeforeinput=()=>snapshot();edit.oninput=update;
 // Keep the original values in the job controller until the user explicitly applies.
 prior.append(...rules.children);
 rules.replaceChildren(methods,bar(node('strong','快速加入'),node('small','選用範本'),box('push'),mode,libraryBtn),quick,
  bar(counter,box('push'),undoBtn,clear,saveAs),edit,bar(node('small','* 單層任意字元　? 單一字元　** 跨層路徑'),box('push'),stats),message);
 const open=panel('比較方法與排除規則',rules,[inspect,box('push'),back('取消'),execute]);
 const dialog=rules.closest('dialog');dialog.classList.add('fc-rule-dialog');
 dialog.addEventListener('close',()=>{version++;});
 function snapshot(){if(undo.at(-1)!==edit.value)undo.push(edit.value);if(undo.length>30)undo.shift();}
 function replace(text){snapshot();edit.value=text;update();}
 function add(text,force=false){
  if(!force&&mode.value==='replace'&&edit.value.trim()&&!window.confirm('取代目前排除規則？可在套用前復原。'))return false;
  replace(lines((force||mode.value==='add'?edit.value+'\n':'')+text).join('\n'));return true;
 }
 function update(){
  version++;
  const error=validate(edit.value),count=lines(edit.value).length;
  const archive=getModel().mode==='archive',single=getModel().mode==='file';
  stats.textContent=edit.value.length.toLocaleString()+' / 12,000 字元';
  counter.textContent='排除規則　'+count+' / 100 條';
  const missing=changedPaths()||getModel().sources.some(x=>!x);
  message.className='fc-rule-message'+(error?' invalid':'');
  message.textContent=error||(single?'單檔直接比較。排除規則只適用於資料夾與 ZIP。':missing?'請先在來源面板套用兩側路徑。':
   /(^|\/)(dist|.*\.asar)(\/|$)/mi.test(edit.value)?'比對封裝成果時，請確認未排除所需的 dist 與 ASAR 檔案。':
   '兩側共用規則。套用後重新比較，ZIP 一律完整比較，密碼不會存入範本。');
  inspect.disabled=!!error||!count||single||missing||waiting;
  execute.disabled=!!error||missing||waiting;undoBtn.disabled=!undo.length;saveAs.disabled=!!error||!count;
  clear.disabled=!edit.value;
  methods.replaceChildren(...['full','quick','basic'].map((id,i)=>{
   const b=button(['完整比較','快速比較','基本比較'][i],()=>{compareMethod=id;update();methods.children[i].focus();});
   b.append(node('small',['驗證檔案內容，可預覽寫入','逐段比對，僅供檢視','大小及時間，未驗證內容'][i]));
   b.setAttribute('aria-pressed',String(compareMethod===id));b.disabled=archive&&i>0;return b;
  }));
 }
 function drawQuick(){
  quick.replaceChildren(...all().filter(([name],i)=>i<builtins.length||pins.has(name)).sort(([a],[b])=>Number(pins.has(b))-Number(pins.has(a))).map(([name,text])=>{
   const b=button(name,()=>add(text));b.title=text;
   if(pins.has(name))b.setAttribute('data-pinned','true');
   return b;
  }));
 }
 const previewBody=box('rule-view'),openPreview=panel('預覽排除結果',previewBody,[back('返回編輯'),run()]),previewDialog=previewBody.closest('dialog');
 previewDialog.classList.add('fc-rule-dialog');
 function table(head,rows){
  const t=node('table'),tr=node('tr');
  tr.append(...head.map(v=>node('th',v)));t.append(tr);
  for(const row of rows){const tr=node('tr');tr.append(...row.map(v=>node('td',v)));t.append(tr);}
  return t;
 }
 async function preview(){
  if(inspect.disabled||waiting)return;
  waiting=true;update();const seq=version;
  message.textContent='正在核對兩側來源…';
  const archives=['left','right'].map(s=>({prefix:$('prefix-'+s).value,password:$('secret-'+s).value}));
  const cancel=button('取消預覽',()=>api.command('cancel'));message.append(cancel);

  for(const el of rules.querySelectorAll('button,input,select,textarea'))if(el!==cancel)el.disabled=true;
  try{
   const p=await api.command('exclude-preview',{exclude:edit.value,archives});
   if(!dialog.open||seq!==version)return;
   const summary=box('rule-summary',...['命中檔案','命中資料夾','兩側合計','其餘檔案'].map((name,i)=>{
    const el=node('div',name);el.append(node('strong',[p.hits+' / '+p.files,p.folders,size(p.left+p.right),p.files-p.hits][i]));return el;
   }));
   const list=node('details');list.open=true;
   list.append(node('summary',p.hits?'命中清單 · '+p.hits+' 個檔案'+(p.rows.length<p.hits?'（顯示前 500）':''):'沒有命中檔案'),
    table(['相對路徑','左側','右側','符合規則'],p.rows.map(r=>[r.name,r.left==null?'—':size(r.left),r.right==null?'—':size(r.right),r.matched.map(i=>p.stats[i].line).join('、')])));
   previewBody.replaceChildren(summary,node('p',p.incomplete?'來源有無法讀取的項目。以下僅估算已確認的檔案。':'同一路徑只計算一次，容量合計包含兩側。套用時會重新掃描。'),
    table(['規則','命中檔案','範例路徑'],p.stats.map(s=>[s.line,s.count,s.sample||'—'])),list);
   openPreview();
  }catch(e){if(dialog.open)dialog.querySelector('.fc-notice').textContent=String(e.message).split('Error: ').pop();}
  finally{
   waiting=false;for(const el of rules.querySelectorAll('button,input,select,textarea'))el.disabled=false;
   update();
  }
 }
 dialog.addEventListener('close',()=>{if(waiting)void api.command('cancel');});
 const catalog=box('rule-library'),list=box('rule-index'),name=field('範本名稱','text'),content=node('textarea'),feedback=node('p');
 name.maxLength=80;content.rows=7;content.setAttribute('aria-label','範本規則');
 const libOpen=panel('排除範本庫',catalog,[back('返回規則'),button('匯入 JSON',()=>exchange(true)),box('push'),
  primary(act('加入目前規則','plus',()=>{if(check()&&add(content.value))catalog.closest('dialog').close();}))]);
 catalog.closest('dialog').classList.add('fc-rule-dialog');
 const form=box('rule-edit');catalog.append(list,form);
 let current;
 function check(){
  feedback.textContent=validate(content.value)||(!content.value.trim()?'請輸入規則':'');
  return !feedback.textContent;
 }
 function library(entry){
  current=entry;
  const original=builtins.includes(entry),existing=custom.includes(entry);
  const select=([n,t])=>{
   const b=button((pins.has(n)?'★　':'')+n,()=>library(all().find(p=>p[0]===n)));
   b.title=t;b.setAttribute('aria-pressed',String(n===current[0]));return b;
  };
  list.replaceChildren(act('新增自訂範本','plus',()=>library(['',''])),node('small','自訂範本'),...custom.map(select),node('small','內建範本'),...builtins.map(select));
  name.value=entry[0];content.value=entry[1];feedback.textContent='';
  name.readOnly=content.readOnly=original;
  const actions=bar(button('匯出 JSON',()=>exchange(false)));
  if(existing){
   const remove=button('刪除',()=>{
    if(!window.confirm('刪除範本「'+entry[0]+'」？已套用的規則仍會保留。'))return;
    custom=custom.filter(p=>p!==entry);pins.delete(entry[0]);saved();drawQuick();library(builtins[0]);
   });remove.classList.add('fc-danger');actions.append(remove,button('更新範本',()=>save(true)));
  }
  actions.append(button('另存自訂範本',()=>original?library(['',entry[1]]):save(false)));
  const pin=act(pins.has(entry[0])?'取消釘選':'釘選','pin',()=>{
   pins.has(entry[0])?pins.delete(entry[0]):pins.add(entry[0]);saved();drawQuick();library(entry);
  },true);pin.hidden=!original&&!existing;
  form.replaceChildren(bar(node('strong',original?'內建範本':'自訂範本'),box('push'),pin,act('複製','copy',()=>library(['',content.value]))),
   node('label','範本名稱'),name,node('label','每行一條規則'),content,actions,feedback);
  libOpen();if(!entry[0])name.focus();
 }
 function save(update){
  if(!check())return;
  const n=name.value.trim();
  if(!safeName(n)||all().some(p=>p[0]===n&&(!update||p!==current))){feedback.textContent='請輸入未使用的範本名稱。';return;}
  if(!update&&custom.length>=50){feedback.textContent='最多 50 個自訂範本。';return;}
  const entry=[n,lines(content.value).join('\n')];
  if(update){
   if(pins.delete(current[0]))pins.add(n);
   custom[custom.indexOf(current)]=entry;
  }else custom.unshift(entry);
  saved();drawQuick();library(entry);feedback.textContent='已儲存範本。';
 }
 const json=node('textarea'),exchangeBody=box('rule-edit'),transfer=button('匯入',()=>{
  try{
   if(json.value.length>90000)throw Error();
   const data=JSON.parse(json.value);
   if(!safeName(data.name)||Object.keys(data).sort().join()!=='name,rules'||!Array.isArray(data.rules)||!data.rules.length||
    data.rules.some(t=>typeof t!=='string'||/[\r\n]/.test(t))||validate(data.rules.join('\n')))throw Error();
   exchangeBody.closest('dialog').close();
   library([data.name,data.rules.join('\n')]);
   feedback.textContent=all().some(p=>p[0]===data.name)?'已有同名範本，請修改名稱後另存。':'請核對內容後儲存。';
  }catch{exchangeBody.querySelector('p').textContent='格式無效，只接受 name 與 rules 字串陣列，請勿夾帶其他欄位或密碼。';}
 });
 const openJson=panel('範本 JSON',exchangeBody,[back('返回'),transfer]);
 function exchange(input){
  if(!input&&!check())return;
  json.readOnly=!input;json.rows=10;json.setAttribute('aria-label','範本 JSON');
  json.value=input?'':JSON.stringify({name:name.value.trim(),rules:lines(content.value)},null,2);
  transfer.hidden=!input;
  exchangeBody.replaceChildren(node('p',input?'貼上 JSON 後核對範本內容。':'已選取範本名稱和規則，可按 Ctrl+C 複製。'),json);
  openJson();json.focus();json.select();
 }
 return seed=>{
  if(waiting)return;
  edit.value=store.value;mode.value='add';compareMethod=getModel().mode==='archive'?'full':method.value;
  undo=[];drawQuick();if(typeof seed==='string')add(seed,true);else update();
  open();
 };
};
