'use strict';

// Presentation belongs to this pin. Never save a second copy of a URL, query
// string or UNC location in workspace-tools, and never address a saved style
// by row number (a draft may have been reordered in another window).
const {createHash}=require('node:crypto');
const web=require('./web-link-model');
const content=require('./sticker-content');
const key=text=>createHash('sha256').update(text).digest('hex');

function label(value){
 if(typeof value!=='string'||value.length>80||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(value))
  throw Error('顯示名稱限 80 字元，請使用單行文字');
 return value.trim();
}
function normalize(value){
 const rules=[];
 if(Array.isArray(value?.rules)){
  const seen=new Set();
  for(const item of value.rules.slice(0,400)){
   if(typeof item?.id!=='string'||!/^[a-f0-9]{64}$/.test(item.id)||seen.has(item.id))continue;
   let name='';
   try{name=label(item.label??'');}catch{continue;}
   if(!name&&item.plain!==true)continue;
   seen.add(item.id);
   rules.push({id:item.id,label:name,plain:item.plain===true});
  }
 }
 if(value?.compact===true||rules.length)return {compact:value?.compact===true,rules};
}

function targets(body){
 return [...web.links(body).slice(0,200),...content.paths(body)];
}
function view(display,body){
 if(!display)return;
 const rules=new Map((display.rules||[]).map(r=>[r.id,r])),styles=[];
 if(rules.size){
  for(const text of new Set(targets(body).map(t=>t.text))){
   const rule=rules.get(key(text));
   if(rule)styles.push({text,plain:rule.plain,label:rule.label});
  }
 }
 return {compact:display.compact,styles};
}
function change(display,body,text,patch){
 const id=key(text),present=new Set(targets(body).map(t=>key(t.text)));
 if(!present.has(id))throw Error('草稿已變更，請重新選取連結');
 const rules=(display?.rules||[]).filter(r=>present.has(r.id));
 const previous=rules.find(r=>r.id===id);
 const next={id,label:previous?.label||'',plain:previous?.plain||false};
 if(Object.hasOwn(patch,'label'))next.label=label(patch.label);
 if(typeof patch.plain==='boolean')next.plain=patch.plain;
 return normalize({compact:display?.compact,rules:[next,...rules.filter(r=>r.id!==id)]});
}
module.exports={normalize,view,change};
