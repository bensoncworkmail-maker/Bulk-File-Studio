'use strict';
(()=>{
 // Small word-level LCS. The existing prefix/suffix renderer handles
 // long or fragmented lines without allocating a quadratic matrix.
 function ranges(left,right,unit){
  if(left.length+right.length>4096)return null;
  const tokens=s=>unit==="char"?Array.from(s):s.match(/[\p{L}\p{M}\p{N}]+|[ \t]+|./gu)||[];
  const a=tokens(left),b=tokens(right);
  if(a.length*b.length>16384)return null;
  const width=b.length+1,grid=new Uint16Array((a.length+1)*width);
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--){
   const k=i*width+j;
   grid[k]=a[i]===b[j]?grid[k+width+1]+1:Math.max(grid[k+width],grid[k+1]);
  }
  const out=[[],[]];
  function add(side,value,changed){
   const last=out[side].at(-1);
   if(last&&last.changed===changed)last.value+=value;
   else out[side].push({value,changed});
  }
  let i=0,j=0;
  while(i<a.length||j<b.length){
   if(a[i]===b[j]){add(0,a[i++],false);add(1,b[j++],false);}
   else if(j===b.length||i<a.length&&grid[(i+1)*width+j]>=grid[i*width+j+1])add(0,a[i++],true);
   else add(1,b[j++],true);
  }
  return out;
 }
 function pattern(query,options){
  if(!query)return null;
  // Limit regex to a bounded subset in the renderer.
  if(options.regex&&(query.length>120||/[(){}]|\\[1-9]|[+*?].*[+*?]/.test(query)))throw Error('請簡化表示式，僅支援單一量詞、不含群組。');
  const src=options.regex?query:RegExp.escape(query);
  return new RegExp(options.word?'(?<![\\p{L}\\p{N}_])(?:'+src+')(?![\\p{L}\\p{N}_])':src,options.sensitive?'gu':'giu');
 }
 function scan(rows,side,expression,onlyChanges,selection){
  const hits=[],offsets=[];
  if(expression)for(let i=0;i<rows.length;i++){
   const row=rows[i];
   if(!row[2*side]||onlyChanges&&!row[4]||selection&&(i<selection[0]||i>selection[1]))continue;
   const content=row[side*2+1].replace(/[\r\n]+$/,'');
   for(const m of content.matchAll(expression)){
    if(!m[0])continue;
    hits.push(i);offsets.push({index:m.index,0:m[0]});
    if(hits.length>=100000)return {hits,offsets};
   }
  }
  return {hits,offsets};
 }
 function moved(rows){
  const seen=new Map(),found=new Set();
  rows.forEach(([l,a,r,b],i)=>{
   if(!l===!r||!(a||b).trim())return;
   const key=a||b,prev=seen.get(key);
   if(prev!==undefined&&Boolean(l)!==Boolean(rows[prev][0])){found.add(prev);found.add(i);}
   else seen.set(key,i);
  });
  return found;
 }
 function replaceBlock(rows,block,to){
  return rows.map(row=>row[(row[4]===block?1-to:to)*2+1]).join('');
 }
 // File/standalone use left=slot 0. ZIP slots are incoming, current.
 function displaySlot(zip,side){return zip?1-side:side;}
 const languages=['自動','純文字','Dart','C#','SQL','JSON','XML','JavaScript','TypeScript','HTML','CSS','YAML','INI','Log'];
 function detect(name,text){
  const ext=name.toLowerCase().split('.').pop();
  const lang=({dart:'Dart',cs:'C#',js:'JavaScript',ts:'TypeScript',tsx:'TypeScript',jsx:'JavaScript',sql:'SQL',pks:'SQL',pkb:'SQL',pls:'SQL',json:'JSON',xml:'XML',html:'HTML',css:'CSS',yaml:'YAML',yml:'YAML',ini:'INI',config:'INI',log:'Log'})[ext];
  if(typeof lang==='string')return lang;
  const sample=text.slice(0,4096);
  if(/package:|\b(?:Widget|BuildContext|Future|final|late)\b|\.dart['"]/.test(sample))return 'Dart';
  if(/\b(?:namespace|using System|public (?:class|static|async))\b/.test(sample))return 'C#';
  if(/\b(?:SELECT|UPDATE|INSERT|DECLARE|CREATE OR REPLACE|DELETE FROM)\b/i.test(sample))return 'SQL';
  if(/^\s*[[{]/.test(sample)&&/":/.test(sample))return 'JSON';
  if(/^\s*</.test(sample))return /html|div|body/i.test(sample)?'HTML':'XML';
  if(/\b(interface|type) \w+/.test(sample))return 'TypeScript';
  if(/\b(function|const|let|var|export)\s/.test(sample))return 'JavaScript';
  if(/^\s*\[.+\]/m.test(sample))return 'INI';
  if(/\b(INFO|ERROR|WARN|DEBUG)\b/.test(sample))return 'Log';
  if(/^[\w.-]+:\s/m.test(sample))return 'YAML';
  if(/\{[^{}]*:[^{}]*;/.test(sample))return 'CSS';
  return '純文字';
 }
 // Token positions stay in UTF-16 units so search and diff ranges coincide.
 const sql=new Set('select as from where and or not in inner left right join by order sum count group with having between on is null set update insert into values delete create replace table declare begin end loop if then else function procedure package when case return distinct union all number varchar2'.split(' '));
 const code=new Set('import export final class static new required late const this return if else try catch throw async await void public private protected internal namespace using string var let int double bool false true null switch case break default final for of in implements abstract extends override get set interface type function enum readonly sealed Future Widget BuildContext Task INFO WARN ERROR DEBUG'.split(' '));
 function tokens(line,language){
  if(language==='純文字'||line.length>4096)return [];
  const matches=[];
  for(const m of line.matchAll(/"[^"]*"|'[^']*'|\/\/.*|--.*|#.*|\b\d+(?:\.\d+)?\b|[A-Za-z_$][\w$]*/g)){
   const t=m[0];
   const kind=/^['"]/.test(t)?'string':/^\d/.test(t)?'number':/^(?:--|\/\/|#)/.test(t)?'comment':
    (language==='SQL'?sql.has(t.toLowerCase()):code.has(t))?'keyword':
    /^(?:XML|HTML|INI|CSS|YAML)$/.test(language)&&(/[</]/.test(line[m.index-1]||'')||/^\s*[:=]/.test(line.slice(m.index+t.length)))?'keyword':'';
   if(kind)matches.push([m.index,m.index+t.length,kind]);
  }
  return matches;
 }
 function metrics(text){
  return {lines:text?1+(text.match(/\r\n?|\n/g)||[]).length:0,chars:text.length,empty:!text.trim()};
 }
 function describe(rows,i){
  let lines=0,chars=0,sample='',eol='';
  for(const r of rows){
   if(!r[2*i])continue;
   const line=r[2*i+1];lines++;chars+=line.length;
   if(sample.length<4096)sample+=line.slice(0,4096-sample.length);
   const end=line.endsWith('\r\n')?'CRLF':line.endsWith('\n')?'LF':line.endsWith('\r')?'CR':'';
   if(end)eol=eol&&eol!==end?'混合':end;
  }
  return {lines,chars,sample,eol:eol||'—'};
 }
 // Only move gaps inside one block. The shorter side is a monotone
 // subsequence, so source order, decision indices and block length survive.
 function align(result){
  if(!result?.rows||result.threeWay||result.readOnly||result.issues?.some(x=>x.length))return result;
  let budget=48000,chars=400000,rows=result.rows;
  for(const start of result.differences){
   const id=rows[start][4];
   let end=start;
   while(end<rows.length&&rows[end][4]===id)end++;
   const n=end-start;
   if(n<2||n>96)continue;
   const group=rows.slice(start,end);
   const sides=[0,2].map(k=>group.filter(r=>r[k]).map(r=>[r[k],r[k+1]]));
   const side=+(sides[1].length<sides[0].length);
   const a=sides[side],b=sides[1-side],m=a.length;
   if(!m||m===n||b.length!==n)continue;
   if((budget-=m*n)<0)break;
   if(group.some(r=>r[1].length+r[3].length>1024))continue;
   for(const r of group)chars-=r[1].length+r[3].length;
   if(chars<0)break;
   const features=([,line])=>{
    const text=line.trim().replace(/[ \t]+/g,' ');
    const words=new Set(text.match(/[\p{L}\p{N}_$]+/gu)||[]);
    return {text,words};
   };
   const small=a.map(features),large=b.map(features);
   const score=(x,y)=>{
    if(x.text===y.text)return x.text?4:1;
    if(!x.text||!y.text)return -.6;
    let common=0;
    for(const word of x.words)if(y.words.has(word))common++;
    const overlap=2*common/(x.words.size+y.words.size||1);
    const contains=Math.min(x.text.length,y.text.length)>=5&&(x.text.includes(y.text)||y.text.includes(x.text));
    return (contains?1:0)+overlap;
   };
   const dp=Array.from({length:m+1},()=>new Float64Array(n+1));
   const take=Array.from({length:m},()=>new Uint8Array(n));
   for(let i=1;i<=m;i++)for(let j=i;j<=n;j++){
    const match=dp[i-1][j-1]+score(small[i-1],large[j-1]);
    if(i===j||match>dp[i][j-1]){dp[i][j]=match;take[i-1][j-1]=1;}
    else dp[i][j]=dp[i][j-1];
   }
   if(rows===result.rows)rows=rows.slice();
   for(let j=n-1,i=m-1;j>=0;j--){
    const entry=i>=0&&take[i][j]?a[i--]:[0,''];
    rows[start+j]=side?[...b[j],...entry,id]:[...entry,...b[j],id];
   }
  }
  return rows===result.rows?result:{...result,rows};
 }
 const api={align,detect,languages,tokens,describe,metrics,displaySlot,ranges,pattern,scan,moved,replaceBlock};
 if(typeof module!=='undefined')module.exports=api;
 else window.textWorkspace=api;
})();
