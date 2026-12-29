
'use strict';
// Native menu and searchable directory share one allowlist. Never accept a
// renderer-supplied command, sheet, script or path as an action definition.
const tools=[
 ['snippets','文字片段','open-floating-tool','▤'],
 ['notebook','草稿筆記','open-drafts','✎'],
 ['planning','日曆','open-floating-tool','▦'],
 ['prompt','提示詞','open-prompt-builder','✎'],
 ['add','快捷新增','quick-capture','＋'],
 ['files','收藏檔案','open-floating-tool'],
 ['drafts','快速選擇草稿','open-floating-tool'],
 ['clipboard','暫存剪貼簿','open-floating-tool'],
 ['logs','查看紀錄','view-logs'],
 ['import','匯入收藏','import-paths'],
 ['stickers','桌面便條','sticker-controls']
];
function initial(){
 return tools.slice(0,4).map(([tool,label,type,icon],index)=>({
  id:`90a62fc0-e6ad-4353-a800-3633ce53000${index}`,type,label,enabled:true,buttonDisplay:'text',icon,
  ...(type==='open-floating-tool'?{tool}:{})
 }));
}
function directory(settings){
 const custom=settings.floatingShowQuickActions?settings.floatingQuickActions.filter(a=>a.enabled):[];
 const listed=tools.filter(([key,,type])=>!custom.some(action=>action.type===type&&
  (type==='open-floating-tool'?action.tool===key:!['view-logs','import-paths'].includes(type))));
 return [
  {id:'focus',label:'專注模式',checked:settings.focusMode},
  ...custom.map(item=>({id:item.id,label:item.label,custom:true})),
  ...listed.map(([id,label])=>({id,label}))
 ];
}
// Keep independently scoped commands (including log filters and tagged imports).
// User-defined shortcuts remain ordered and individually available in All Tools.
const icons={snippets:'file',notebook:'draft',planning:'calendar',prompt:'edit',add:'plus',
 files:'folder',drafts:'book',clipboard:'copy',logs:'sheet',import:'list',stickers:'layout'};
function sections(settings,visible){
 const groups=[[],[],[]],actions=new Map(settings.floatingQuickActions.map(item=>[item.id,item]));
 const genericImport=settings.floatingShowQuickActions&&settings.floatingQuickActions.some(item=>
  item.enabled&&item.type==='import-paths'&&!item.useClipboard&&!item.tags?.length&&settings.floatingQuickMode==='popup');
 for(const row of directory(settings)){
  if(visible.has(row.id)||row.id==='import'&&genericImport)continue;
  const item=actions.get(row.id);
  const key=item?tools.find(([key,,type])=>type===item.type&&(type!=='open-floating-tool'||key===item.tool))?.[0]:row.id;
  const group=row.custom||row.id==='focus'?0:['snippets','notebook','prompt','drafts','clipboard','stickers'].includes(key)?1:2;
  groups[group].push({...row,icon:icons[key]||'float'});
 }
 return groups.filter(group=>group.length);
}
// Resolve both ends against the live settings. No command definitions come from drag data.
function reorder(settings,from,to){
 const list=settings.floatingQuickActions.slice();
 const at=id=>list.findIndex(a=>a.enabled&&a.id===id);
 const i=at(from),j=at(to);
 if(!settings.floatingShowQuickActions||settings.toolDesign!=='improved'||i<0||j<0||i===j)
  throw Error('快捷動作已變更，請重新排序');
 list.splice(j,0,...list.splice(i,1));
 return list;
}
module.exports={initial,directory,sections,reorder};
