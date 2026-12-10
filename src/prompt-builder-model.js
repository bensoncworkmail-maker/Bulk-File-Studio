'use strict';
(() => {
 const webLinks=typeof module!=='undefined'&&module.exports?require('./web-link-model'):window.webLinkModel;
 const fields={objective:200000,context:200000,req:200000,constraints:200000,acceptance:200000,gitUrl:2000,gitBase:255,extra:200000};
 const setupFields=Object.freeze(['preset','presetChoice','language','format']);
 const templateLimit=200,backupLimit=10*1024*1024;
 const options={
  principles:[
   ['source','使用最新原始碼','先閱讀實際程式碼與相關流程。','Before making any changes, review the latest source code and understand the existing implementation.','修改前先閱讀最新原始碼並理解現有實作。'],
   ['architecture','遵循既有架構','維持命名、架構與程式規範。','Follow the existing architecture, coding conventions, and naming standards.','遵循現有架構、程式規範及命名標準。'],
   ['preserve','保留其他功能','避免無關修改及過度設計。','Preserve unrelated functionality and avoid unnecessary changes or over-engineering.','保留無關功能，避免不必要的修改及過度設計。'],
   ['compat','維持向下相容','API、資料結構及版本。','Preserve backward compatibility of API contracts, data structures, and existing workflows unless explicitly required.','除非明確要求，否則維持 API 合約、資料結構及現有流程的向下相容性。'],
   ['priority','平衡安全與效能','兼顧正確性、可維護性。','Prioritize security, performance, reliability, maintainability, and user experience.','優先考量安全性、效能、可靠性、可維護性及使用者體驗。'],
   ['minimal','只分析，不修改','僅提出建議，暫不實作。','Do not modify source files. Provide findings and recommendations only.','暫不修改原始碼，只提供分析結果及改善建議。']
  ],
  validation:[
   ['root','找出根本原因','避免只修正表面問題。','Identify the root cause and affected components.','找出根本原因及受影響的元件。'],
   ['impact','影響範圍分析','檢查相依性與相容性。','Analyze the impact on related modules, dependencies, and existing workflows.','分析對相關模組、相依性及既有流程的影響。'],
   ['test','測試及回歸驗證','執行可用 Build、Test、Lint。','Verify the implementation against all requirements and perform available regression tests.','逐項驗證實作是否符合需求，並執行可用的回歸測試。'],
   ['honesty','交代驗證限制','區分已驗證、未驗證及失敗。','Clearly disclose assumptions, limitations, incomplete implementations, and any tests that could not be executed.','清楚說明假設、限制、未完成的實作，以及無法執行的測試。'],
   ['research','搜尋官方技術資料','引用來源，核對現行版本。','Research relevant official documentation, cross-check its applicability to the current versions, and cite sources.','搜尋相關官方文件，核對是否適用目前版本，並提供來源引用。'],
   ['security','安全性審查','認證、授權及敏感資料。','Review security risks, input validation, access controls, and sensitive data handling where applicable.','在適用範圍內檢查安全風險、輸入驗證、存取控制及敏感資料處理。'],
   ['performance','效能檢查','避免不必要的 DB/API 呼叫。','Evaluate performance bottlenecks and resource usage; distinguish measurements from estimates.','評估效能瓶頸與資源用量，區分實測結果及推估。'],
   ['edge','邊界及異常情境','包括錯誤、空值、並行。','Check relevant edge cases, error handling, null values, and concurrent execution.','檢查相關邊界條件、錯誤處理、空值及並行執行。']
  ],
  deliverables:[
   ['zip','只包含修改檔案的 ZIP','保留目錄；另列刪除檔案。','Provide a downloadable ZIP containing only new and modified files, preserving their original directory structure. Include a summary of changes and list any files that must be deleted separately.','提供只包含新增及修改檔案的可下載 ZIP，保留原有目錄結構。附上變更摘要，並另外列出需要刪除的檔案。'],
   ['git','Git 分支與草稿 PR','推送新分支，並回傳分支及草稿 PR 連結。','Push the changes to a new branch, open a draft pull request, and provide links to the branch and pull request.','將變更推送到新分支，建立草稿 PR，並提供分支及 PR 連結。'],
   ['summary','修改與測試摘要','列出受影響檔案及結果。','Provide a summary of changes, affected files, and actual verification results.','提供修改摘要、受影響的檔案及實際驗證結果。'],
   ['html','HTML 說明文件','單一檔案、方便日後閱讀。','Provide a standalone, offline-friendly HTML document explaining the design, implementation, and usage.','提供單一、可離線閱讀的 HTML 文件，說明設計、實作及使用方式。'],
   ['diagram','簡明流程或架構圖','用 Mermaid 呈現步驟、分支或資料流。','Create a compact Mermaid diagram of the key steps, branches, or data flow. Keep node labels short and include a text summary.','提供簡明 Mermaid 流程圖或架構圖，呈現主要步驟、分支或資料流，使用短標籤並附文字摘要。'],
   ['illustration','可分享的說明圖','提供 SVG 或 PNG，附替代文字。','Provide a simple, legible explanatory illustration as a standalone SVG or PNG with alt text. Use accurate labels and omit decorative details.','提供可分享的簡明 SVG 或 PNG 說明圖，附替代文字，使用準確標籤並省略裝飾。'],
   ['visual-html','單檔 HTML 圖文說明','將圖及文字說明放入可離線開啟的 HTML。','Provide a single offline HTML guide with the explanatory diagram or illustration embedded as inline SVG or a data image. Include a text equivalent and avoid external scripts, fonts, or images.','提供單一可離線閱讀的 HTML 圖文說明，將說明圖以內嵌 SVG 或資料圖片放入文件，附文字說明，避免依賴外部指令碼、字型或圖片。'],
   ['version','更新 Version / History','依既有版本規則。','Update the application version and change history using the existing versioning convention.','依現有版本規則更新應用程式版本及變更歷史。'],
   ['sql','Oracle SQL 及測試資料','表名為檔名，索引放同檔。','Provide Oracle SQL scripts named after their tables, with indexes in the respective table scripts and sample test records.','提供以資料表名稱命名的 Oracle SQL 檔案，索引放在各自建表檔案內，並提供測試資料。'],
   ['plan','分階段升級計劃','目標、依賴、驗收與回滾。','Provide a phased implementation plan with objectives, affected components, dependencies, risks, acceptance criteria, tests, and rollback steps.','提供分階段實作計劃，包含目標、影響元件、依賴、風險、驗收標準、測試及回滾步驟。'],
   ['diff','差異及遷移說明','清楚列出必要操作。','Explain important code differences, configuration changes, and required migration or deployment steps.','說明重要程式差異、設定變動及必要的遷移或部署步驟。'],
   ['examples','實際例子','提供使用或測試情境。','Provide practical usage examples or representative test scenarios.','提供實際使用例子或具代表性的測試情境。']
  ]
 };
 const common=['source','architecture','preserve'];
 const basic=['impact','test','honesty'];
 const developmentChecklist={
  principles:['source','architecture','priority','preserve'],
  validation:['root','test','honesty'],
  deliverables:['zip']
 };
 const presets=[
   ['custom','自訂任務','', '',common,basic,['zip','summary']
  ],
   ['development','標準開發與 ZIP 交付','Implement the changes described below.','實作以下指定的變更。',
   developmentChecklist.principles,developmentChecklist.validation,developmentChecklist.deliverables],
  ['bug','Bug Fix · 問題修正','Investigate the reported issue, identify its root cause, and implement a permanent fix.','調查已回報的問題，找出根本原因並實作長期修正。',common,['root',...basic,'edge'],['zip','summary']
  ],
   ['review','Code Review · 程式碼審查','Thoroughly review the current implementation and provide prioritized findings and actionable recommendations.','深入審查現有實作，提出依優先級排列的問題及可執行建議。',['source','minimal'],['impact','honesty','security','performance','edge'],['summary']
  ],
   ['implement','Implementation · 功能實作','Implement the requested functionality based on the latest source code.','根據最新原始碼實作指定功能。',[...common,'compat'],basic,['zip','summary']
  ],
   ['upgrade','Upgrade Plan · 系統升級計劃','Evaluate the current architecture and create a practical phased upgrade plan. Compare alternatives and explain their trade-offs.','評估目前架構並制定可行的分階段升級計劃，比較替代方案及其取捨。',['source','minimal','priority'],['impact','honesty','research','security','performance'],['plan','html','summary']
  ],
   ['phase','Next Phase · 繼續下一階段','Verify the previous phase against the latest source code and implement the next planned phase. Resolve blockers and avoid unrelated later-phase changes.','對照最新原始碼驗證上一階段，再實作下一階段，處理阻礙並避免加入無關的後續變更。',[...common,'compat'],basic,['zip','summary','diff']
  ],
   ['ui','UI/UX · 介面與操作體驗','Improve the existing UI/UX, information hierarchy, component layout, readability, accessibility, responsive behavior, and common workflows.','改善現有 UI/UX、資訊層級、元件版面、可讀性、無障礙、響應式行為及常用操作流程。',common,[...basic,'edge'],['zip','summary']
  ],
   ['security','Security · 安全審查','Perform a security review of authentication, authorization, session management, token handling, input validation, and sensitive data protection as applicable.','依適用範圍審查認證、授權、Session 管理、Token 處理、輸入驗證及敏感資料保護。',['source','minimal'],['impact','honesty','security','research'],['summary','examples']
  ],
   ['performance','Performance · 效能優化','Identify performance bottlenecks and recommend measurable optimizations without compromising security or correctness.','找出效能瓶頸並建議可衡量的優化方式，不犧牲安全性或正確性。',['source','minimal','priority'],['impact','honesty','performance','research'],['summary']
  ],
   ['sql','Oracle SQL · 資料庫設計','Design Oracle-compatible SQL scripts based on the supplied data model and requirements, including constraints and relevant indexes.','根據提供的資料模型及需求設計 Oracle 相容 SQL，包含約束及適當索引。',['compat','priority'],['impact','honesty','edge'],['sql','summary','examples']
  ],
   ['docs','Documentation · 技術文件','Consolidate the relevant information into a clear technical reference with architecture, execution flows, configuration, practical examples, and limitations.','整合相關資訊為清楚的技術參考文件，包含架構、執行流程、設定、實例及限制。',[],['honesty'],['html','examples']
  ],
   ['research','Web Research · 網上研究','Research the specified topic using authoritative sources, compare alternatives, and provide practical recommendations with citations.','使用可靠來源研究指定主題，比較不同方案並提供具來源引用的實用建議。',[],['research','honesty'],['summary']
  ],
   ['verify','Verification · 完成度驗證','Verify the actual implementation against all original requirements and identify missing work, regressions, and unverified behavior.','對照所有原始需求驗證實際實作，找出遺漏、回歸問題及未驗證行為。',['source','minimal'],[...basic,'edge'],['summary']
  ],
  ['release','Release · 版本及歷史','Update the application version and change history to reflect the actual implemented changes. Verify version references remain consistent.','根據實際修改更新應用程式版本及變更歷史，驗證所有版本資訊一致。',common,basic,['version','zip','summary']]
 ];
 const chips=Object.freeze({
  stack:[['Bulk File Studio','Bulk File Studio (Electron desktop app)','Bulk File Studio（Electron 桌面應用程式）'],
   ['Flutter Web','Flutter Web','Flutter Web'],['.NET 8 API','ASP.NET Core Web API (.NET 8)','ASP.NET Core Web API (.NET 8)'],
   ['Oracle 19c','Oracle Database 19c','Oracle Database 19c'],['Electron','Electron desktop application','Electron 桌面應用程式'],
   ['Web＋API＋DB','Flutter Web, ASP.NET Core Web API (.NET 8), Oracle Database 19c','Flutter Web、ASP.NET Core Web API（.NET 8）、Oracle Database 19c']],
  deployment:[['AWS Lambda','AWS Lambda + API Gateway','AWS Lambda + API Gateway'],['S3＋CloudFront','Static frontend deployment on Amazon S3 and CloudFront','靜態前端部署於 Amazon S3 與 CloudFront'],
   ['Windows 桌面','Windows desktop deployment','Windows 桌面部署'],['離線執行','The application runs locally without a network connection.','應用程式在本機離線執行。']],
  source:[['最新 ZIP','Use the latest uploaded ZIP as the source of truth.','以上傳的最新 ZIP 為準。'],
   ['指定分支','Use the branch and commit provided for this task as the source baseline.','以本次提供的分支與提交作為原始碼基準。'],
   ['現行 API／資料契約','Use the current API contracts and database schema as references.','以現行 API 契約及資料庫結構為參考。']],
  issue:[['重現條件','Check the reported reproduction steps, environment and sample inputs.','核對回報中的重現步驟、環境與樣本輸入。'],
   ['先讀日誌','Review the supplied logs and correlate events by request identifier where available.','先閱讀提供的日誌，有請求識別碼時用它核對相關事件。']]
 });
 const ruleScopes=Object.freeze({common:['共用','Shared'],frontend:['前端','Frontend'],api:['後端 API','Backend API'],database:['資料庫','Database']});
 const ruleLimit=6,ruleBytes=64*1024;

 function defaultState(){
  return {...Object.fromEntries(Object.keys(fields).map(key=>[key,''])),
   gitBase:'main',gitMerge:false,language:'en',format:'structured',preset:'custom',presetChoice:null,principles:[...common],validation:[...basic],deliverables:['zip','summary']};
 }
 function normalize(raw){
  const state=defaultState();
  for(const [key,limit] of Object.entries(fields))if(typeof raw?.[key]==='string')state[key]=raw[key].slice(0,limit);
  state.gitMerge=raw?.gitMerge===true;
  if(raw?.language==='zh')state.language='zh';
  if(raw?.format==='compact')state.format='compact';
  if(presets.some(preset=>preset[0]===raw?.preset))state.preset=raw.preset;
  if(raw?.presetChoice!==state.preset&&presets.some(preset=>preset[0]===raw?.presetChoice))state.presetChoice=raw.presetChoice;
  for(const [key,choices] of Object.entries(options)){
   if(Array.isArray(raw?.[key]))state[key]=choices.map(choice=>choice[0]).filter(id=>raw[key].includes(id));
  }
  return state;
 }
 function setupOnly(state){
  return {...defaultState(),...Object.fromEntries(setupFields.map(key=>[key,state[key]]))};
 }
 function templateState(raw,includeTask){
  const state=normalize(raw);
  return includeTask?state:{...state,objective:'',req:''};
 }
 function applyTemplate(state,item){
  return item.includeTask?item.state:{...item.state,objective:state.objective,req:state.req};
 }
 function normalizeLibrary(raw){
  if(!Array.isArray(raw))return [];
  const seen=new Set(),library=[];
  for(const [index,item] of raw.slice(0,templateLimit).entries()){
   if(typeof item?.name!=='string'||!item.name.trim()||!item.state||typeof item.state!=='object')continue;
   const id=typeof item.id==='string'&&item.id.trim()?item.id.slice(0,100):'import-'+index;
   if(seen.has(id))continue;
   seen.add(id);
   const includeTask=item.includeTask!==false;
   library.push({id,name:item.name.trim().slice(0,80),date:typeof item.date==='string'?item.date.slice(0,40):'',
    includeTask,state:templateState(item.state,includeTask)});
  }
  return library;
 }
 function applyPreset(state,id){
  const preset=presets.find(item=>item[0]===id);
  if(!preset)return state;
  const [,,english,chinese,principles,validation,deliverables]=preset;
  return {...state,preset:id,presetChoice:null,objective:(state.language==='zh'?chinese:english)||state.objective,
   principles:[...principles],validation:[...validation],deliverables:[...deliverables]};
 }
 function addDevelopmentChecklist(state){
  const updated={...state};
  for(const [group,items] of Object.entries(developmentChecklist)){
   updated[group]=[...new Set([...state[group],...items])];
  }
  return updated;
 }
 function changeLanguage(state,language){
  const preset=presets.find(item=>item[0]===state.preset);
  const objective=preset&&state.objective===preset[state.language==='zh'?3:2]?preset[language==='zh'?3:2]:state.objective;
  return {...state,language,objective};
 }
 function normalizeGitUrl(input){
  const value=typeof input==='string'?input.trim():'';
  return /^https?:\/\//i.test(value)&&webLinks.valid(value)?value:null;
 }
 function gitUrl(state){
  if(!state.deliverables.includes('git')||!state.gitUrl.trim())return '';
  return normalizeGitUrl(state.gitUrl);
 }
 function rememberableGitUrl(input){
  const url=normalizeGitUrl(input);
  return url&&!/[?#]/.test(url)?url:null;
 }
 function gitBase(state){
  if(!state.deliverables.includes('git'))return '';
  const name=(state.gitBase||'').trim()||'main';
  if(name==='@'||name==='HEAD'||name.startsWith('-')||name.endsWith('.')||
     /[\x00-\x20\x7F~^:?*\[\\]|\.\.|@\{/.test(name)||
     name.split('/').some(part=>!part||part.startsWith('.')||part.endsWith('.lock')))
   return null;
  return name;
 }
 function generate(state,rules=[]){
  const en=state.language==='en',index=en?3:4;
  const headings=en?['Objective','Context','Requirements','Constraints','Validation','Acceptance Criteria','Deliverables','Additional Instructions']:
   ['任務目標','系統背景','具體需求','限制與開發原則','分析與驗證','驗收標準','交付內容','其他指令'];
  const selected=key=>options[key].filter(option=>state[key].includes(option[0])).map(option=>option[index]);
  const bullets=items=>items.filter(Boolean).map(item=>'- '+item.replaceAll('\n','\n  ')).join('\n');
  const url=gitUrl(state),deliverables=selected('deliverables');
  if(url)deliverables.push((en?'Git repository: ':'Git 儲存庫：')+url);
  const base=gitBase(state);
  if(base){
   deliverables.push((en?'Pull request base branch: ':'PR 目標分支：')+base);
   if(state.gitMerge)deliverables.push(en?
    'When the pull request is ready, mark it as ready for review. After required reviews and checks pass, merge it into the specified base branch. Follow repository protections, report any blockers, and include the merge commit on success.':
    '確認 PR 準備就緒後轉為可審查，待必要審查與檢查通過，再合併到指定目標分支。遵守分支保護規則，有阻礙時說明原因，合併成功後附上合併提交。');
  }
  const sections=[state.objective.trim(),state.context.trim(),state.req.trim(),bullets([state.constraints.trim(),...selected('principles')]),
   bullets(selected('validation')),state.acceptance.trim(),bullets(deliverables),state.extra.trim()];
  const output=sections.flatMap((body,index)=>body?[state.format==='structured'?'## '+headings[index]+'\n'+body:headings[index]+':\n'+body]:[]);
  if(rules.length){
   const instruction=en?'Read the rules below before making changes. Apply each file within its stated scope. Report conflicting rules and verify the implementation against the applicable requirements.':'修改前請閱讀下列規範，依各檔案的適用範圍執行。指出有衝突的條文，並依適用規範驗證實作結果。';
   const documents=rules.map(({name,scope,text})=>{
    const longest=(text.match(/`+/g)||[]).reduce((max,run)=>Math.max(max,run.length),2);
    const fence='`'.repeat(longest+1);
    return '### '+ruleScopes[scope][en?1:0]+' · '+name+'\n'+fence+'markdown\n'+text+'\n'+fence;
   });
   output.push((en?'## Development Rules':'## 開發規範')+'\n'+instruction+'\n\n'+documents.join('\n\n'));
  }
  return output.join(state.format==='structured'?'\n\n':'\n');
 }
 const viewGroupDefaults=Object.freeze({
  full:Object.freeze({setup:true,delivery:false,context:false,validation:false,templates:true}),
  quick:Object.freeze({setup:false,delivery:false,context:false,validation:false,templates:true})
 });
 function normalizeViewGroups(raw){
  return Object.fromEntries(Object.entries(viewGroupDefaults).map(([mode,defaults])=>[
   mode,Object.fromEntries(Object.keys(defaults).filter(key=>typeof raw?.[mode]?.[key]==='boolean').map(key=>[key,raw[mode][key]]))
  ]));
 }
 function isGroupOpen(saved,mode,key){
  return saved?.[mode]?.[key]??viewGroupDefaults[mode][key];
 }
 const viewSizes=Object.freeze({
  split:{min:36,max:66,initial:54},setup:{min:64,max:420,initial:90},
  task:{min:120,max:850,initial:310},delivery:{min:90,max:750,initial:220},
  contextGroup:{min:100,max:850,initial:320},validation:{min:100,max:750,initial:245},
  preview:{min:160,max:1000,initial:290},templates:{min:68,max:600,initial:180},
  objective:{min:48,max:500,initial:55},req:{min:48,max:650,initial:95},
  context:{min:48,max:500,initial:55},constraints:{min:48,max:500,initial:55},
  acceptance:{min:48,max:500,initial:55},extra:{min:48,max:500,initial:55}
 });
 function viewSize(key,value){
  const {min,max}=viewSizes[key];
  return Math.round(Math.max(min,Math.min(max,value)));
 }
 function validBackground(value){
  return typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
 }
 function normalizeAppearance(raw){
  return Object.fromEntries(Object.keys(viewGroupDefaults).map(mode=>{
   const saved=raw?.[mode];
   const sizes=Object.fromEntries(Object.keys(viewSizes).filter(key=>Number.isFinite(saved?.sizes?.[key])).map(key=>[key,viewSize(key,saved.sizes[key])]));
   return [mode,{sizes,background:validBackground(saved?.background)?saved.background.toLowerCase():null}];
  }));
 }
 function backup(state,library,preferences){
  return {schema:'development-prompt-builder',version:1,state,library,preferences};
 }
 function readBackup(data){
  if(data?.schema!=='development-prompt-builder'||data.version!==1||!data.state||typeof data.state!=='object'||Array.isArray(data.state)||!Array.isArray(data.library))
   throw new Error('不支援此提示詞產生器備份格式');
  const theme=['light','dark','graphite'].includes(data.preferences?.theme)?data.preferences.theme:null;
  return {state:normalize(data.state),library:normalizeLibrary(data.library),preferences:{theme,autosave:data.preferences?.autosave===true}};
 }
 const api={fields,setupFields,options,presets,chips,ruleScopes,ruleLimit,ruleBytes,templateLimit,backupLimit,defaultState,normalize,setupOnly,templateState,applyTemplate,normalizeLibrary,applyPreset,addDevelopmentChecklist,changeLanguage,gitUrl,rememberableGitUrl,gitBase,generate,viewGroupDefaults,normalizeViewGroups,isGroupOpen,viewSizes,viewSize,validBackground,normalizeAppearance,backup,readBackup};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.promptBuilderModel=Object.freeze(api);
})();
