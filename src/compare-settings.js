'use strict';
const {randomUUID,createHash}=require('node:crypto');
const {readStableBytesAsync}=require('./bounded-file-read');
const {assertLocalPath}=require('./offline-policy');
const {normalize}=require('./settings-model');

// Validate before settings normalization can discard malformed ZIP roots.
function validateMappings(view){
 if(!Array.isArray(view?.profiles))return;
 if(view.profiles.length>50)throw Error('比較範本超過上限');
 for(const profile of view.profiles){
  if(profile?.mode==='archive')require('./compare-archive').mappings(profile.mode,profile.prefixes);
 }
}

// Only the comparison category may cross this boundary. Never import a full UI or a journal.
function category(data){
 if(data?.schemaVersion!==1||!['BulkFileStudio.Settings','BulkFileStudio.Profile'].includes(data.format))throw Error('不支援的備份格式');
 const input=(data.format==='BulkFileStudio.Profile'?data.ui:data)?.settings?.compareWorkspace;
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('此版本的備份沒有比較設定，現有設定不變');
 validateMappings(input);
 const result=normalize({compareWorkspace:input}).compareWorkspace;
 if(!Number.isInteger(input.width)||result.width!==input.width||typeof input.tree!=='boolean'||
  !Array.isArray(input.profiles)||result.profiles.length!==input.profiles.length)throw Error('比較設定不完整，請重新匯出');
 for(const profile of result.profiles){
  if(!profile.name.trim()||profile.paths.some(p=>!p.trim()))throw Error('範本名稱或路徑不完整');
  require('./zip-create').rules(profile.exclude);
 }
 return result;
}
async function read(file){
 assertLocalPath(file);
 const bytes=await readStableBytesAsync(file,{maxBytes:48*1024*1024,label:'比較設定備份'});
 assertLocalPath(file);
 return {digest:createHash('sha256').update(bytes).digest('hex'),bytes};
}
function importer(){
 let pending;
 return {
  async preview(file){
   pending=null;
   const {digest,bytes}=await read(file);
   const view=category(JSON.parse(bytes.toString('utf8')));
   const token=randomUUID();
   pending={file,digest,token,expires:Date.now()+600000};
   return {view,token};
  },
  async confirm(token){
   const item=pending;pending=null;
   if(!item||item.token!==token||Date.now()>item.expires)throw Error('設定預覽已失效');
   const {digest}=await read(item.file);
   if(digest!==item.digest)throw Error('備份已變更，請重新預覽');
   return true;
  }
 };
}
module.exports={category,importer,validateMappings};
