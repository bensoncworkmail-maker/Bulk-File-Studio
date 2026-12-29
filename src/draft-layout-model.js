'use strict';

// Pure validation at the main-process boundary. Layer snapshots contain no file
// system locations. Only an image already owned by this draft may back a canvas.
const MAX_DRAFT_IMAGES=24;
const languages=new Set('auto sql plsql pgsql mysql js ts html css json xml yaml py csharp dart java kotlin c cpp go rs rb ps1 sh txt'.split(' '));
function requireValue(ok){if(!ok)throw Error('草稿排版或圖層資料無效');}
function whole(x,min,max){requireValue(Number.isSafeInteger(x)&&x>=min&&x<=max);return x;}
function colour(s){requireValue(typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s));return s;}
function text(v,n){requireValue(typeof v==='string'&&!v.includes('\0')&&v.length<=n);return v;}
function drawing(value,budget){
 const {bg,items,snap,grid}=value;
 requireValue(Array.isArray(items)&&items.length>=1&&items.length<=32&&typeof snap==='boolean'&&typeof grid==='boolean');
 const output={};
 if(value.output45!==undefined){
  const o=value.output45;
  requireValue(o&&typeof o==='object'&&!Array.isArray(o)&&['smart','trim','full'].includes(o.mode)&&['board','white','clear'].includes(o.bg));
  output.output45={mode:o.mode,pad:whole(o.pad,0,160),bg:o.bg};
 }
 return {bg:colour(bg),grid,snap,...output,items:items.map(o=>{
  const {kind}=o;
  requireValue(['image','text','note','arrow','box','ring'].includes(kind));
  const w=whole(o.w,44,1000),h=whole(o.h,32,560);
  const layer={kind,x:whole(o.x,0,1000-w),y:whole(o.y,0,560-h),w,h,rot:whole(o.rot,-180,180),color:colour(o.color)};
  if(o.group43)layer.group43=key(o.group43);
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
function key(value){
 requireValue(typeof value==='string'&&/^[a-z0-9_-]{1,48}$/i.test(value));
 return value;
}
function formatting(input){
 const {rich=false,tagRefs=[],marks=[]}=input||{};
 requireValue(typeof rich==='boolean'&&!(rich&&(input.md||input.code)));
 requireValue(Array.isArray(tagRefs)&&tagRefs.length<=64&&Array.isArray(marks)&&marks.length<=10000);
 let total=0,count=0;
 function spans(a,depth=0){
  requireValue(Array.isArray(a)&&depth<=48);
  return a.map(part=>{
   requireValue(++count<=40000);
   if(typeof part==='string')return text(part,200000);
   const {tag,title,style,children}=part;
   requireValue(['span','b','i','em','strong','u','s','strike','mark','code','br'].includes(tag));
   const properties={};
   for(const [prop,value] of Object.entries(style)){
    requireValue(['fontFamily','fontSize','fontStyle','fontWeight','textDecorationLine','textDecoration','color','backgroundColor'].includes(prop));
    requireValue(/^[a-z0-9 ,."'%#()-]+$/i.test(text(value,190))&&!/url\s*\(/i.test(value));
    properties[prop]=value;
   }
   return {tag,title:text(title,2048),style:properties,children:spans(children,depth+1)};
  });
 }
 const clean=marks.map(m=>{
  total+=text(m.s,200000).length;requireValue(total<=500000);
  const out={s:m.s,from:whole(m.from,0,2000000)};
  if(m.spans)out.spans=spans(m.spans);
  if(m.block){requireValue(['p','h1','h2','h3','quote','li','num','task','pre'].includes(m.block));out.block=m.block;}
  if(m.align){requireValue(['left','right','center','justify'].includes(m.align));out.align=m.align;}
  if(m.line){requireValue(Number.isFinite(m.line)&&m.line>=1&&m.line<=3);out.line=m.line;}
  if(m.indent)out.indent=whole(m.indent,0,6);
  if(m.done!==undefined){requireValue(typeof m.done==='boolean');out.done=m.done;}
  if(m.widths){requireValue(Array.isArray(m.widths)&&m.widths.length<=1000);out.widths=m.widths.map(w=>whole(Math.round(w),0,4096));}
  return out;
 });
 requireValue(JSON.stringify(clean).length<=3000000);
 return {...(rich?{rich}:{}),...(clean.length?{marks:clean}:{}),...(tagRefs.length?{tagRefs:tagRefs.map(key)}:{})};
}
function editor(input,attachments){
 const {code=false,lang='auto',picMode='auto',packing='auto',gap=14,boards=[]}=input||{};
 requireValue(typeof code==='boolean'&&languages.has(lang)&&(!code||!input.md));
 requireValue(['auto','fold','expand','thumb'].includes(picMode)&&['auto','single'].includes(packing));
 whole(gap,6,32);
 requireValue(Array.isArray(boards)&&boards.length<=MAX_DRAFT_IMAGES);
 const seen=new Set(),budget={left:12*1024*1024};
 const layers=boards.map(({index,board})=>{
  whole(index,0,attachments.length-1);
  requireValue(attachments[index].image===true&&!seen.has(index));
  seen.add(index);
  return {index,board:drawing(board,budget)};
 });
 return {...formatting(input),...(code?{code}:{}),...(lang!=='auto'?{lang}:{}),...(gap!==14?{gap}:{}),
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
module.exports={editor,placement,MAX_DRAFT_IMAGES};
