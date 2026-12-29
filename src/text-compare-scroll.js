'use strict';

(()=>{
 function create({viewport,body,createRow,createFold,onRange}) {
  const view=window.textCompareView;
  const frame=window.requestAnimationFrame?.bind(window)||(callback=>callback());
  let rows=[],indices=[],prefs=view.normalize(),width=0,geometry='',pending=null;
  let offsets=new Float64Array(1),measured=new Map(),first=-1,last=-1;
  const headerHeight=()=>body.previousElementSibling?.getBoundingClientRect?.().height||44;
  const height=()=>Math.max(1,(viewport.clientHeight||prefs.layout.resultHeight)-headerHeight());
  const scroll=()=>viewport.scrollTop||0;

  function estimate(index) {
   if(typeof index!=='number')return 36;
   const {fontSize,resultSplit}=prefs.layout;
   if(prefs.logSummary)return 58;
   const base=4+fontSize*1.5;
   if(!prefs.wrap)return base;
   const available=Math.max(90,width-128);
   const padding=16+fontSize*1.5;
   const left=Math.max(12,available*resultSplit/100-padding),right=Math.max(12,available*(100-resultSplit)/100-padding);
   const row=rows[index];
   const lines=Math.max(1,Math.ceil(row[1].length*fontSize*.7/left),Math.ceil(row[3].length*fontSize*.7/right));
   return 4+Math.min(6,lines)*fontSize*1.5;
  }

  function updateOffsets() {
   offsets=view.offsetsFor(indices,index=>measured.get(index)??estimate(index));
  }

  function spacer() {
   const row=document.createElement('div'),cell=document.createElement('div');
   row.className='text-compare-spacer';
   row.setAttribute('aria-hidden','true');

   row.append(cell);
   return row;
  }

  function refresh(){
   if(!indices.length||viewport.hidden)return;
   if(viewport.clientWidth&&width!==viewport.clientWidth)configure(prefs);
   else render(scroll(),false,viewport.scrollHeight>viewport.clientHeight&&viewport.scrollHeight-viewport.clientHeight-scroll()<=2);
  }

  function cancelPending(){
   const job=pending;
   if(!job)return;
   pending=null;
   window.clearTimeout?.(job.timer);
   window.cancelAnimationFrame?.(job.frame);
  }

  // Keep a single pending frame. If both scroll events and frames stall
  // after a jump, reconcile the current offset without polling during idle.
  function schedule() {
   if(pending||!indices.length)return;
   const job=pending={};
   job.frame=frame(()=>{
    if(pending!==job)return;
    pending=null;
    window.clearTimeout?.(job.timer);
    refresh();
   });
   if(pending!==job||!window.setTimeout)return;
   let remaining=20,lastTop=scroll();
   function fallback(){
    if(pending!==job)return;
    if(viewport.hidden||document.hidden){cancelPending();return;}
    if(lastTop!==scroll()){lastTop=scroll();remaining=20;}
    refresh();
    if(pending!==job)return;
    if(--remaining>0)job.timer=window.setTimeout(fallback,250);
    else cancelPending();
   }
   job.timer=window.setTimeout(fallback,100);
  }

  function render(top,move=false,atEnd=false) {
   if(!indices.length){body.replaceChildren();return;}
   const limit=Math.max(0,offsets.at(-1)-height());
   top=atEnd?limit:Math.max(0,Math.min(top,limit));
   const [start,end]=view.visibleRange(offsets,top,height());
   const rowIndex=(position,endOfEntry)=>typeof indices[position]==='number'?indices[position]:
    endOfEntry?indices[position].end-1:indices[position].start;
   onRange?.(rowIndex(view.rowAt(offsets,top),false),rowIndex(view.rowAt(offsets,top+height()),true));
   if(start===first&&end===last){
    if(move||atEnd)viewport.scrollTop=atEnd&&Number.isFinite(viewport.scrollHeight)?viewport.scrollHeight:top;
    return;
   }
   first=start;last=end;
   const anchor=view.rowAt(offsets,top),inset=top-offsets[anchor];
   const above=spacer(),below=spacer(),nodes=[];
   for(let position=start;position<end;position++){
    const entry=indices[position];
    const row=typeof entry==='number'?createRow(rows[entry],entry):createFold(entry);
    row.setAttribute('aria-rowindex',String(position+2));
    nodes.push(row);
   }
   function setSpacers(){
    above.children[0].style.setProperty('height',offsets[start]+'px');
    below.children[0].style.setProperty('height',(offsets.at(-1)-offsets[end])+'px');
   }
   setSpacers();
   const focused=document.activeElement;
   const focusedId=focused?.id&&body.contains(focused)?focused.id:null;
   body.replaceChildren(above,...nodes,below);
   if(focusedId)(document.getElementById(focusedId)||viewport).focus({preventScroll:true});
   let changed=false;
   nodes.forEach((node,local)=>{
    for(const code of node.querySelectorAll?.('[data-line-preview]')||[]){
     const action=code.nextElementSibling;
     if(action)action.hidden=code.dataset.linePreview!=='truncated'&&code.scrollHeight<=code.clientHeight+1&&code.scrollWidth<=code.clientWidth+1;
    }
    node.measureReading?.();
    const position=start+local,actual=node.getBoundingClientRect?.().height;
    if(actual>0&&Math.abs(actual-(offsets[position+1]-offsets[position]))>.25){
     measured.set(indices[position],actual);
     changed=true;
    }
   });
   if(changed){
    updateOffsets();
    setSpacers();
    top=offsets[anchor]+Math.min(inset,Math.max(0,offsets[anchor+1]-offsets[anchor]-1));
   }
   if(move||changed||atEnd)viewport.scrollTop=atEnd&&Number.isFinite(viewport.scrollHeight)?viewport.scrollHeight:top;
   if(changed&&(atEnd||end<indices.length&&offsets[end]<scroll()+height()))schedule();
  }

  function configure(next,position) {
   prefs=next;
   width=viewport.clientWidth||width||1000;
   const key=[width,prefs.layout.fontSize,prefs.layout.resultSplit,prefs.wrap,prefs.logSummary].join(':');
   if(key===geometry){render(scroll());return;}
   const anchor=position??view.rowAt(offsets,scroll());
   geometry=key;
   measured.clear();
   first=-1;
   updateOffsets();
   render(offsets[anchor]||0,true);
  }

  // A jump can leave only a spacer in view. Mount the boundary rows in
  // the scroll event itself. Queued frames still read the latest position.
  viewport.addEventListener('scroll',()=>{
   const top=scroll(),remaining=viewport.scrollHeight-viewport.clientHeight-top;
   if(indices.length&&top<=0&&first>0)render(0);
   else if(top>0&&remaining<=2&&last<indices.length)render(top,false,true);
   else schedule();
  },{passive:true});
  document.addEventListener?.('visibilitychange',()=>{
   if(document.hidden)cancelPending();else schedule();
  });
  window.addEventListener?.('focus',schedule);
  if(typeof window.ResizeObserver==='function')new window.ResizeObserver(schedule).observe(viewport);
  return {
   configure,
   remeasure(){first=-1;render(scroll(),true);},
   set(source,visible,next,anchor){
    cancelPending();
    rows=source;indices=visible;geometry='';
    const position=anchor===undefined?-1:indices.findIndex(entry=>
     typeof anchor==='number'?entry===anchor:entry?.start===anchor.start);
    if(position<0)viewport.scrollTop=0;
    offsets=new Float64Array(1);
    configure(next,Math.max(0,position));
    if(position>=0)schedule();
   },
   jump(index,nearest=false,context=false){
    const locate=position=>{
     const margin=context?Math.min(height()*.3,8*(4+prefs.layout.fontSize*1.5)):0;
     render(Math.max(0,offsets[position]-margin),true,position===indices.length-1);
    };
    if(!nearest){
     const position=indices.indexOf(index);
     if(position>=0)locate(position);
     return;
    }
    if(!indices.length)return;
    let low=0,high=indices.length;
    while(low<high){
     const mid=Math.floor((low+high)/2),entry=indices[mid];
     if((typeof entry==='number'?entry:entry.start)<index)low=mid+1;else high=mid;
    }
    const preceding=indices[low-1];
    const position=preceding?.end>index?low-1:Math.min(low,indices.length-1);
    locate(position);
   }
  };
 }
 window.textCompareScroll=Object.freeze({create});
})();
