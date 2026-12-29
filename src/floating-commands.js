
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
 return tools.slice(0,5).map(([tool,label,type,icon],index)=>({
  id:`90a62fc0-e6ad-4353-a800-3633ce53000${index}`,type,label,enabled:true,buttonDisplay:'both',icon,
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
module.exports={initial,directory};
