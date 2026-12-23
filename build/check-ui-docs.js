'use strict';
// Run from the repository root. No production dependencies or credentials required.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']}).trimEnd();
const prefix='docs/ui/UI_',doc=n=>prefix+n+'.md';
const design=doc('DESIGN_SYSTEM'),check=doc('ACCEPTANCE_CHECKLIST'),log=doc('CHANGELOG'),status=doc('IMPLEMENTATION_STATUS'),plan=doc('MIGRATION_PLAN');
const gap=prefix+'GAP_ANALYSIS.html',catalog=prefix+'COMPONENT_CATALOG.html',template='.github/pull_request_template.md';
const required=['AGENTS.md',design,check,log,status,plan,gap,catalog,template,'.github/workflows/ui-docs.yml','docs/ui/favorites-2083-evidence.json'];
const fields=['UI 範圍','文件更新','驗收結果','差異與例外','回退方式'];
const read=f=>fs.existsSync(f)?fs.readFileSync(f,'utf8'):'';
const rows=s=>s.split(/\r?\n/).filter(l=>l.startsWith('|')&&l.endsWith('|')).map(l=>l.slice(1,-1).split('|').map(v=>v.trim()));
const pages=s=>rows(s).filter(r=>/^[a-z]/.test(r[0]));
const snapshot=s=>JSON.stringify(Object.fromEntries(pages(s).map(r=>[r[0],[r[4],r[3],r[7]]]))).replaceAll('<','\\u003c');
const embedded=/<script id="dg-state" type="application\/json">([^<]*)<\/script>/;
const seq=Array.from({length:240},(_,i)=>'DS'+String(i+1).padStart(2,'0'));
function validate({files,exists,version,changed=[],before={},body}){
 const issues=Array.from({length:10},()=>[]);
 const expect=(n,value,msg)=>{if(!value)issues[n-1].push(msg)};
 const get=k=>files[k]||'';
 for(const f of required)expect(1,get(f).trim(),f);
 for(const f of required.filter(f=>/\.(md|html)$/.test(f))){
  for(const m of get(f).matchAll(/\[[^\]\n]*\]\(([^)\n]+)\)|(?:href|src)=["']([^"']+)["']/g)){
   const link=m[1]||m[2];if(/^(?:[a-z]+:|\/\/|\+|#)/i.test(link))continue;
   let dest;try{dest=decodeURIComponent(link.split(/[?#]/)[0])}catch{}
   const target=dest&&path.posix.normalize(path.posix.join(path.posix.dirname(f),dest));
   expect(2,target&&!target.startsWith('../')&&exists(target),f+' → '+link.slice(0,100));
  }
 }
 const unpack=(f,n)=>{
  try{return JSON.parse(get(f).split(',data=')[1].split(',pad=i=>')[0])[0]}
  catch{expect(n,false,f+' 資料無法解析');return []}
 };
 const rules=unpack(catalog,3),audit=unpack(gap,9);
 const titles=[...get(design).matchAll(/^### (DS\d+)　(.+)$/gm)].map(m=>m[1]+' '+m[2]);
 const checklist=[...get(check).matchAll(/^- \[.\] \*\*(DS\d+ [^*]+)\*\*/gm)].map(m=>m[1]);
 const matrix=rows(get(check)).filter(r=>/^DS\d/.test(r[0]));
 expect(3,[titles,checklist,matrix,rules].every(a=>a.length===240),'DS 數量');
 seq.forEach((id,i)=>{
  const row=matrix[i],title=id+' '+rules[i]?.[0];
  expect(3,titles[i]===title&&checklist[i]===title&&row?.[0]===id&&row[1]===rules[i]?.[0]&&
   /^(通過|部分|未測|失敗|阻塞|不適用)$/.test(row[2])&&row[3]?.length>2,id+' 名稱或驗收資料');
 });
 const ui=changed.filter(f=>/^src\/(components|shared)\/.*\.js$/.test(f)||/^src\/.*\.(?:html|css|svg)$/.test(f)||/^src\/.*\.js$/.test(f)&&
  (/(?:common|shared|ui|view|layout|renderer|navigation|dialog|workspace|favorites|tracking|settings|notes|floating|toolbar|components?)(?:[.-]|\/)/.test(f)||
   /\b(?:document|customElements|classList|innerHTML|createElement)\b/.test((files[f]||'')+(before[f]||''))));
 const shared=ui.filter(f=>/^src\/(?:(?:components|shared)\/|(?:shared-|common-|studio-layout|app-layout|app-navigation|themes?\.|style\.|dialog-sizes|ui-components))/.test(f));
 const touched=f=>changed.includes(f)&&get(f)!==before[f];
 const altered=(f,parser)=>{
  const prior=new Set(parser(before[f]||'').map(r=>JSON.stringify(r)));
  return parser(get(f)).filter(r=>!prior.has(JSON.stringify(r)));
 };
 if(ui.length){
  const edits=altered(log,rows).filter(r=>r.length===6&&r.every(Boolean)&&/^\d{4}-\d\d-\d\d$/.test(r[0])&&/^v\d+\.\d+\.\d+$/.test(r[1])&&/DS\d{2}/.test(r[3]));
  const updatedPages=altered(status,pages);
  expect(4,touched(log)&&edits.length,'缺少 UI 沿革 '+ui.slice(0,3));
  // A PR may include several releases of one page. The status table has one
  // row per page. Require the newest changed release and reject reversed history.
  const latest=new Map();
  for(const h of edits)for(const id of h[2].split('、')){
   const newer=latest.get(id);
   if(!newer)latest.set(id,h[1]);
   else expect(5,newer.localeCompare(h[1],'en',{numeric:true})>=0,id+' 沿革版本順序錯誤');
  }
  expect(5,touched(status)&&updatedPages.length&&[...latest].every(([id,v])=>
   updatedPages.some(r=>r[0]===id&&r[3]===v)),'缺少對應頁面進度');
 }
 const table=pages(get(status)),states=new Map(table.map(r=>[r[0],r]));
 expect(6,get(status).split(/\r?\n/).includes('應用版本 v'+version),'應用版本不符');
 const history=rows(get(log)).filter(r=>r[1]?.startsWith('v'));
 for(const [id,r] of states){
  const last=history.find(h=>h[2].split('、').includes(id));
  expect(6,r.length===8&&r.every(Boolean)&&/^(凍結|規劃|待驗收|已驗收|待遷移|進行中|阻塞)$/.test(r[4])&&
   (r[3]==='—'?!last&&!['待驗收','已驗收','凍結'].includes(r[4]):/^v\d+\.\d+\.\d+$/.test(r[3])&&last?.[1]===r[3]),id+' 版本或進度');
 }
 if(shared.length)expect(7,touched(catalog)&&get(catalog).trim()!==(before[catalog]||'').trim(),'共用元件需更新目錄 '+shared);
 const exceptions=rows(get(design)).filter(r=>/^EX\d+/.test(r[0]));
 const ids=new Set(exceptions.map(r=>r[0]));
 expect(8,ids.size===exceptions.length,'例外 ID 重複');
 for(const r of exceptions)expect(8,r.length===6&&r.every(Boolean)&&states.has(r[1])&&seq.includes(r[2])&&r.slice(3).every(v=>v.length>3),r[0]+' 例外欄位');
 for(const f of [get(design),get(log),get(check),get(catalog),body||''])
  for(const id of new Set(f.match(/\bEX\d+\b/g)))expect(8,ids.has(id),'未登記 '+id);
 expect(9,audit.length>=52&&table.length===audit.length&&states.size===table.length,'畫面數目或重複 ID');
 for(const [id,name,batch] of audit){
  const r=states.get(id);
  expect(9,r&&r[1]===name&&r[2]===batch&&get(plan).includes('`'+id+'`')&&
   !(r[4]==='已驗收'&&/待驗|未測|阻塞/.test(r[6]+r[7])),id+' 遷移資料不一致');
 }
 expect(9,get(gap).match(embedded)?.[1]===snapshot(get(status)),'請執行 node build/check-ui-docs.js --sync');
 for(const field of fields){
  expect(10,get(template).includes('- '+field+'：'),'PR 範本 '+field);
  if(body!==undefined){
   const line=body.split(/\r?\n/).find(l=>l.startsWith('- '+field+'：'));
   const v=line?.slice(field.length+3).trim();
   expect(10,v&&v.length>=3&&!/〈|待填|^TBD$/i.test(v),'PR '+field);
  }
 }
 return issues;
}

function context(){
 const event=process.env.GITHUB_EVENT_PATH?JSON.parse(read(process.env.GITHUB_EVENT_PATH)):{};
 const pr=event.pull_request;
 const arg=process.argv.indexOf('--base');
 let base=arg>0?process.argv[arg+1]:pr?git('merge-base',pr.base.sha,'HEAD'):event.before||'HEAD';
 if(!base||!/^([a-f\d]{40}|HEAD(?:~\d+)?)$/i.test(base))throw Error('請指定有效基準 SHA 或 HEAD~N');
 if(/^0+$/.test(base))base=git('hash-object','-t','tree','/dev/null');
 // PR 201 already contained the previous app releases when the policy was introduced.
 const start='1a6d27228961732b63df15ad2d0c152a7e3d5cc6';
 if(pr?.number===201&&git('merge-base',start,'HEAD')===start&&git('merge-base',base,start)===base)base=start;
 const changed=git('diff','--no-renames','--name-only','-z',base,'--').split('\0').filter(Boolean);
 if(!process.env.GITHUB_ACTIONS)changed.push(...git('ls-files','-oz','--exclude-standard','--','src','docs/ui').split('\0').filter(Boolean));
 const files=Object.fromEntries(required.map(f=>[f,read(f)])),before={};
 for(const f of changed.filter(f=>required.includes(f)||/^src\/.*\.js$/.test(f))){
  if(!(f in files))files[f]=read(f);
  try{before[f]=git('show',base+':'+f)+'\n'}catch{before[f]=''}
 }
 return {files,exists:f=>fs.existsSync(f),version:JSON.parse(read('package.json')).version,changed,before,body:pr?pr.body||'':undefined};
}
if(require.main===module){
 if(process.argv.includes('--sync')){
  const s=read(gap);
  if(!embedded.test(s))throw Error('找不到差距報告狀態區');
  fs.writeFileSync(gap,s.replace(embedded,(_,old)=>_.replace(old,()=>snapshot(read(status)))));
 }
 const ctx=context(),issues=validate(ctx);
 console.log('UI documents · '+ctx.version+' · '+ctx.changed.length+' paths · '+(ctx.body===undefined?'template only':'PR body'));
 issues.forEach((a,i)=>console.log('DV'+String(i+1).padStart(2,'0'),a.length?'FAIL '+a.join(' / '):'PASS'));
 if(issues.some(a=>a.length))process.exitCode=1;
}
module.exports={validate,required,fields,context};
