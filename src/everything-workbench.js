'use strict';
(() => {
 const $=id=>document.getElementById(id),M=window.everythingQuery;
 const PRESETS=Object.freeze([
  ['recent','最近 7 天修改','dm:7days','all'],['today','今天修改','dm:today','all'],['month','本月修改','dm:thismonth','all'],
  ['video','最近 7 天大型影片','dm:7days size:>200mb','video'],['large','大於 1 GB 的檔案','size:>1gb','file'],
  ['docs','最近 30 天文件','dm:30days','document'],['pdf','所有 PDF','*','pdf'],['images','最近 7 天圖片','dm:7days','picture'],
  ['archives','大型壓縮檔','size:>100mb','compressed'],['code','最近 7 天程式碼','dm:7days','code'],['empty','空檔案（檢視用）','size:0','file'],['folders','最近修改的資料夾','dm:7days','folder']
 ]);
 const CONDITIONS=Object.freeze([['今天修改','dm:today'],['昨天修改','dm:yesterday'],['最近 7 天','dm:7days'],['最近 30 天','dm:30days'],['本月','dm:thismonth'],['大於 200 MB','size:>200mb'],['大於 1 GB','size:>1gb'],['小於 10 MB','size:<10mb'],['PDF / Word','ext:pdf;doc;docx'],['不含隱藏檔','!attrib:h'],['只有檔案','file:'],['只有資料夾','folder:'],['唯讀項目','attrib:r'],['隱藏項目','attrib:h'],['不含系統檔','!attrib:s'],['壓縮屬性','attrib:c'],['加密屬性','attrib:e'],['排除暫存副檔名','!ext:tmp;temp;bak;part;crdownload'],['排除程式相依資料夾','!path:"\\node_modules\\" !path:"\\.git\\"']]);
 const instances=new Map();let profiles=[];
 const recentKey='bfs-everything-folders-v1';
 function recentFolders(){try{
  const saved=JSON.parse(window.localStorage?.getItem(recentKey)||'[]');
  return Array.isArray(saved)?saved.filter(value=>{try{M.folderToken(value);return typeof value==='string';}catch{return false;}}).slice(0,10):[];
 }catch{return [];}}
 function rememberFolders(folders){const next=[...new Set([...folders,...recentFolders()])].slice(0,10);try{window.localStorage?.setItem(recentKey,JSON.stringify(next));}catch{}return next;}
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 function setup({key,text,mode,type,blocked=()=>false,changed=()=>{}}){
  if(instances.has(key))return instances.get(key);
  const input=$(text),modeInput=$(mode),typeInput=$(type);if(!input||!typeInput||!M)return;
  const root=el('details');root.className='everything-workbench';root.open=key==='everything-rule';root.append(el('summary','搜尋預設、快速條件與自訂檔案類型'));
  const tools=el('div');tools.className='everything-preset-tools';const presets=el('select');presets.setAttribute('aria-label','搜尋預設');
  for(const [id,label] of PRESETS){const option=el('option',label);option.value=id;presets.append(option);}
  const status=el('p');status.className='rule-hint';status.setAttribute('role','status');
  const button=(label,run)=>{const node=el('button',label);node.type='button';node.className='btn btn-ghost';node.addEventListener('click',()=>{if(blocked())return;status.textContent='';try{Promise.resolve(run()).catch(error=>{status.textContent=String(error.message||error);});}catch(error){status.textContent=String(error.message||error);}});return node;};
  const append=fragment=>{
   let original=input.value.trim();if(modeInput.value==='simple'&&original){M.normalizeQuery({text:original,type:'all',mode:'simple'});original=original.split(/\s+/).map(word=>'"'+word+'"').join(' ');}
   const next=original?'<'+original+'> '+fragment:fragment;if(next.length>4096)throw Error('搜尋條件超過 4096 字，請先縮短條件');input.value=next;modeInput.value='syntax';changed();input.focus();
  };
  tools.append(presets,button('套用預設（取代條件）',()=>{const preset=PRESETS.find(item=>item[0]===presets.value);if(!preset)return;input.value=preset[2];modeInput.value='syntax';typeInput.value=preset[3];syncCustom();changed();status.textContent='已套用「'+preset[1]+'」，儲存或搜尋後生效。';}));root.append(tools);
  const group=(label,open=false)=>{const details=el('details');details.className='everything-condition-group';details.open=open;details.append(el('summary',label));root.append(details);return details;};
  const pathGroup=group('搜尋位置',true),dates=group('日期與大小',true),attributes=group('檔案類型與屬性'),nameGroup=group('檔名與進階比對'),customGroup=group('自訂副檔名類型');
  const dateChips=el('div'),attributeChips=el('div');dateChips.className=attributeChips.className='everything-condition-chips';
  for(const [label,fragment] of CONDITIONS)(/^(dm:|size:)/.test(fragment)?dateChips:attributeChips).append(button('＋ '+label,()=>append(fragment)));
  dates.append(dateChips);attributes.append(attributeChips);
  const option=(label,value)=>{const item=el('option',label);item.value=value;return item;};
  const dateKind=el('select'),dateRange=el('select'),dateFrom=el('input'),dateTo=el('input');
  dateKind.setAttribute('aria-label','日期類型');dateRange.setAttribute('aria-label','時間範圍');
  dateKind.append(option('修改日期','dm'),option('建立日期','dc'),option('存取日期','da'));
  for(const [value,label] of [['today','今天'],['yesterday','昨天'],['7days','最近 7 天'],['30days','最近 30 天'],['thismonth','本月'],['custom','指定日期範圍']])dateRange.append(option(label,value));
  dateFrom.type=dateTo.type='date';dateFrom.setAttribute('aria-label','開始日期');dateTo.setAttribute('aria-label','結束日期');
  const rangeRow=el('div');rangeRow.className='everything-preset-tools';rangeRow.append(dateKind,dateRange,dateFrom,dateTo,button('加入日期條件',()=>{
   const kind=dateKind.value,range=dateRange.value;if(!['dm','dc','da'].includes(kind))throw Error('日期類型無效');
   if(range==='custom'){if(!/^\d{4}-\d{2}-\d{2}$/.test(dateFrom.value)||!/^\d{4}-\d{2}-\d{2}$/.test(dateTo.value)||dateFrom.value>dateTo.value)throw Error('請選擇有效的開始及結束日期');append(kind+':'+dateFrom.value+'..'+dateTo.value);}
   else if(['today','yesterday','7days','30days','thismonth'].includes(range))append(kind+':'+range);
   else throw Error('時間範圍無效');
  }));dates.append(rangeRow);
  const syncDates=()=>dateFrom.hidden=dateTo.hidden=dateRange.value!=='custom';dateRange.addEventListener('change',syncDates);syncDates();
  const sizeMode=el('select'),sizeMin=el('input'),sizeMax=el('input'),sizeUnit=el('select');
  sizeMode.setAttribute('aria-label','檔案大小條件');for(const [label,value] of [['大於','>'],['小於','<'],['等於','='],['範圍','range']])sizeMode.append(option(label,value));
  sizeMin.type=sizeMax.type='number';sizeMin.min=sizeMax.min='0';sizeMin.placeholder='大小';sizeMax.placeholder='最大值';sizeMin.setAttribute('aria-label','檔案大小');sizeMax.setAttribute('aria-label','最大檔案大小');sizeUnit.setAttribute('aria-label','大小單位');
  for(const unit of ['KB','MB','GB','TB'])sizeUnit.append(option(unit,unit.toLowerCase()));sizeUnit.value='mb';
  const sizeRow=el('div');sizeRow.className='everything-preset-tools';sizeRow.append(sizeMode,sizeMin,sizeMax,sizeUnit,button('加入大小條件',()=>{
   const valid=value=>/^\d+(?:\.\d+)?$/.test(value)&&Number.isFinite(Number(value));
   if(!valid(sizeMin.value)||!['kb','mb','gb','tb'].includes(sizeUnit.value))throw Error('請輸入有效檔案大小');
   const first=sizeMin.value+sizeUnit.value;if(sizeMode.value==='range'){if(!valid(sizeMax.value)||Number(sizeMax.value)<Number(sizeMin.value))throw Error('最大值不能小於最小值');append('size:'+first+'..'+sizeMax.value+sizeUnit.value);}
   else if(['>','<','='].includes(sizeMode.value))append('size:'+(sizeMode.value==='='?'':sizeMode.value)+first);
  }));dates.append(sizeRow);const syncSizes=()=>sizeMax.hidden=sizeMode.value!=='range';sizeMode.addEventListener('change',syncSizes);syncSizes();
  const names=el('div');names.className='everything-preset-tools';const match=el('select');match.setAttribute('aria-label','檔名與路徑快速條件模式');
  const matches=[['contains','檔名包含'],['exclude','檔名不含'],['exact','完整檔名'],['prefix','檔名開頭'],['suffix','檔名結尾'],['case','檔名區分大小寫'],['whole','完整單字'],['wildcard','檔名萬用字元'],['regex','檔名正則表達式'],['path','路徑包含']];
  for(const [key,label] of matches){const option=el('option',label);option.value=key;match.append(option);}
  const term=el('input');term.maxLength=256;term.placeholder='輸入文字、*.pdf 或 regex，例如 ^Report_[0-9]+';term.setAttribute('aria-label','檔名或路徑條件內容');
  names.append(match,term,button('加入檔名／路徑條件',()=>{const value=term.value.trim();if(!value||value.length>256||/["\x00-\x1f\x7f]/.test(value))throw Error('請輸入 1–256 字的條件，不含雙引號或控制字元');
   const prefixes={contains:'nopath:',exclude:'!nopath:',exact:'nopath:exact:',prefix:'nopath:startwith:',suffix:'nopath:endwith:',case:'nopath:case:',whole:'nopath:ww:',wildcard:'nopath:',regex:'nopath:regex:',path:'path:'};append(prefixes[match.value]+'"'+value+'"');
  }));nameGroup.append(names);
  const nameHelp=el('p','檔名條件可包含空格；萬用字元使用 * 或 ?。正則表達式由 Everything 解讀。屬性條件須由索引提供，加入的條件仍可在搜尋文字中修改。');nameHelp.className='rule-hint';nameGroup.append(nameHelp);
  const pathTools=el('div');pathTools.className='everything-preset-tools';const path=el('input');path.placeholder='例如 C:\\Work Projects\\';path.setAttribute('aria-label','限定或排除的資料夾路徑');
  const pathFragment=exclude=>{const value=path.value.trim().replace(/^"|"$/g,'');if(!/^(?:[a-z]:\\|\\\\)/i.test(value)||/["\x00-\x1f<>|]/.test(value))throw Error('請輸入完整的 Windows 資料夾路徑');return (exclude?'!':'')+'"'+value.replace(/\\?$/,'\\')+'"';};
  pathTools.append(path,button('限定資料夾',()=>append(pathFragment(false))),button('排除此資料夾',()=>append(pathFragment(true))),button('只搜尋直接子項目',()=>append('parent:'+pathFragment(false))));pathGroup.append(pathTools);
  const pick=el('div');pick.className='everything-preset-tools';
  const pickedPaths=el('textarea');pickedPaths.rows=2;pickedPaths.placeholder='每行一個完整資料夾路徑';pickedPaths.setAttribute('aria-label','多個搜尋資料夾');
  let lastFolder=recentFolders()[0]||'';
  const paths=()=>[...new Set(pickedPaths.value.split(/\r?\n/).map(value=>value.trim()).filter(Boolean))];
  const pathToken=value=>M.folderToken(value);
  const recent=el('select');recent.setAttribute('aria-label','最近使用的搜尋資料夾');
  const syncRecent=()=>recent.replaceChildren(option('最近使用的資料夾',''),...recentFolders().map(folder=>option(folder,folder)));
  syncRecent();
  recent.addEventListener('change',()=>{if(recent.value){pickedPaths.value=[...new Set([...paths(),recent.value])].join('\n');recent.value='';}});

  const addPaths=kind=>{const list=paths();if(!list.length||list.length>50)throw Error('請選擇 1–50 個資料夾');const tokens=list.map(pathToken);rememberFolders(list);syncRecent();
   append(kind==='exclude'?tokens.map(item=>'!'+item).join(' '):'<'+tokens.map(item=>kind==='direct'?'parent:'+item:item).join(' | ')+'>');
  };
  pick.append(button('選擇資料夾…',async()=>{const result=await window.everythingAPI.chooseFolders(lastFolder);if(result.canceled)return;const folders=result.paths||[];folders.forEach(pathToken);lastFolder=folders[0]||lastFolder;rememberFolders(folders);syncRecent();pickedPaths.value=[...new Set([...paths(),...folders])].join('\n');}),
   button('包含位置（OR）',()=>addPaths('include')),button('排除位置（AND）',()=>addPaths('exclude')),button('直接子項目（OR）',()=>addPaths('direct')));
  pathGroup.append(recent,pickedPaths,pick);
  const custom=el('div');custom.className='everything-custom-types';const extensions=el('input');extensions.id=key+'-extensions';extensions.placeholder='例如 .pdf, docx, xlsx';extensions.maxLength=2048;extensions.setAttribute('aria-label','自訂副檔名');
  const extLabel=el('label','自訂副檔名（逗號、分號或空格分隔）');extLabel.className='field';extLabel.append(extensions);custom.append(extLabel);
  const saved=el('select');saved.setAttribute('aria-label','已儲存的自訂檔案類型');const name=el('input');name.maxLength=50;name.placeholder='類型名稱，例如工作文件';name.setAttribute('aria-label','儲存自訂檔案類型的名稱');
  const savedTools=el('div');savedTools.className='everything-preset-tools';savedTools.append(saved,button('使用此類型',()=>{const profile=profiles.find(item=>item.name===saved.value);if(!profile)throw Error('請先選擇已儲存的類型');typeInput.value='custom';extensions.value=profile.extensions;name.value=profile.name;syncCustom();changed();}),name,button('儲存／更新類型',async()=>{const value=await window.everythingAPI.saveFileType({name:name.value,extensions:extensions.value});syncProfiles(value.fileTypes);status.textContent='已儲存類型；原有追蹤搜尋保留各自的副檔名。';}),button('移除此類型',async()=>{if(!saved.value)throw Error('請先選擇類型');const value=await window.everythingAPI.removeFileType(saved.value);syncProfiles(value.fileTypes);status.textContent='已移除類型；原有追蹤搜尋保留各自的副檔名。';}));custom.append(savedTools,el('p','自訂類型依副檔名篩選。每個追蹤保留自己的清單；更新類型後可重新套用。'));customGroup.append(custom);root.append(status);
  const help=el('p','快速條件以 AND 加入並保留原有 OR 分組。日期及大小由本機 Everything 解讀；重複條件可直接在搜尋文字中修改。');help.className='rule-hint';root.append(help);
  const syncCustom=()=>{extLabel.hidden=typeInput.value!=='custom';if(typeInput.value==='custom'){root.open=true;customGroup.open=true;}};
  typeInput.addEventListener('change',syncCustom);extensions.addEventListener('input',changed);
  const target=key==='everything-rule'?typeInput.closest('.everything-rule-options'):input.closest('form');target.parentElement.insertBefore(root,target.nextSibling);
  const instance={busy:value=>{for(const control of root.querySelectorAll('input,select,button'))control.disabled=value;},get:()=>typeInput.value==='custom'?{extensions:M.normalizeExtensions(extensions.value)}:{},set:query=>{extensions.value=query?.extensions||'';pickedPaths.value='';path.value='';syncRecent();syncCustom();},profiles:()=>{const previous=saved.value;saved.replaceChildren();const empty=el('option','選擇已儲存的自訂類型');empty.value='';saved.append(empty);for(const profile of profiles){const option=el('option',profile.name+'（'+profile.extensions+'）');option.value=profile.name;saved.append(option);}saved.value=profiles.some(item=>item.name===previous)?previous:'';}};
  instances.set(key,instance);instance.profiles();syncCustom();return instance;
 }
 function syncProfiles(value){profiles=Array.isArray(value)?value:[];for(const instance of instances.values())instance.profiles();}
 window.everythingWorkbench=Object.freeze({setup,syncProfiles,busy:(key,value)=>instances.get(key)?.busy(value),get:key=>instances.get(key)?.get()||{},set:(key,query)=>instances.get(key)?.set(query),PRESETS,CONDITIONS});
})();
