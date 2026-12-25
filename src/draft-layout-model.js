'use strict';

// Pure validation at the main-process boundary. Layer snapshots contain no file
// system locations. Only an image already owned by this draft may back a canvas.
const languages=new Set('auto sql plsql pgsql mysql js ts html css json xml yaml py csharp dart java kotlin c cpp go rs rb ps1 sh txt'.split(' '));
function requireValue(ok){if(!ok)throw Error('草稿排版或圖層資料無效');}
function whole(x,min,max){requireValue(Number.isSafeInteger(x)&&x>=min&&x<=max);return x;}
function colour(s){requireValue(typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s));return s;}
function text(v,n){requireValue(typeof v==='string'&&!v.includes('\0')&&v.length<=n);return v;}
function drawing(value,budget){
 const {bg,items,snap,grid}=value;
 requireValue(Array.isArray(items)&&items.length>=1&&items.length<=32&&typeof snap==='boolean'&&typeof grid==='boolean');
 return {bg:colour(bg),grid,snap,items:items.map(o=>{
  const {kind}=o;
  requireValue(['image','text','note','arrow','box','ring'].includes(kind));
  const w=whole(o.w,44,1000),h=whole(o.h,32,560);
  const layer={kind,x:whole(o.x,0,1000-w),y:whole(o.y,0,560-h),w,h,rot:whole(o.rot,-180,180),color:colour(o.color)};
  if(kind==='text'||kind==='note'){
   layer.text=text(o.text,10000);
   layer.size=whole(o.size,12,84);
  }
  if(kind==='image'){
   const src=o.src;
   requireValue(typeof src==='string');
   // The three built-in illustrations are resolved from the local package.
   if(!['light','rail','time'].includes(src)){
    budget.left-=src.length;
    requireValue(budget.left>=0&&src.length<=4*1024*1024&&/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(src));
   }
   layer.name=text(o.name,255);layer.src=src;
  }
  return layer;
 })};
}
function editor(input,attachments){
 const {code=false,lang='auto',picMode='auto',packing='auto',gap=14,boards=[]}=input||{};
 requireValue(typeof code==='boolean'&&languages.has(lang)&&(!code||!input.md));
 requireValue(['auto','fold','expand','thumb'].includes(picMode)&&['auto','single'].includes(packing));
 whole(gap,6,32);
 requireValue(Array.isArray(boards)&&boards.length<=8);
 const seen=new Set(),budget={left:12*1024*1024};
 const layers=boards.map(({index,board})=>{
  whole(index,0,attachments.length-1);
  requireValue(attachments[index].image===true&&!seen.has(index));
  seen.add(index);
  return {index,board:drawing(board,budget)};
 });
 return {...(code?{code}:{}),...(lang!=='auto'?{lang}:{}),...(gap!==14?{gap}:{}),
  ...(picMode!=='auto'?{picMode}:{}),...(packing!=='auto'?{packing}:{}),...(layers.length?{boards:layers}:{})};
}
function placement(ref,width){
 const out={};
 if(ref.x!=null){
  requireValue(width>0);
  out.x=whole(ref.x,0,100-width);
 }
 for(const key of ['fold','solo','priorFold']){
  if(ref[key]!==undefined){requireValue(typeof ref[key]==='boolean');out[key]=ref[key];}
 }
 if(ref.group!=null){
  requireValue(typeof ref.group==='string'&&/^[a-z0-9_-]{1,48}$/i.test(ref.group));
  out.group=ref.group;out.even=whole(ref.even,2,3);
 }else requireValue(ref.even===undefined||ref.even===0);
 return out;
}
module.exports={editor,placement};
